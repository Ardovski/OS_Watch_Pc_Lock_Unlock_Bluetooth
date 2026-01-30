#!/usr/bin/env python3
"""
WatchLock Receiver - Modern BlueZ D-Bus API ile Bluetooth Sunucusu
Xiaomi Watch 2 Pro ile uyumlu çalışır.
"""

import dbus
import dbus.service
import dbus.mainloop.glib
from gi.repository import GLib
import socket
import subprocess
import threading
import time

# Standart SPP UUID
SPP_UUID = "00001101-0000-1000-8000-00805f9b34fb"

# KULLANICI ŞİFRESİ (Burası kullanıcı tarafından düzenlenmeli)
USER_PASSWORD = "sifre_buraya" 

class WatchLockProfile(dbus.service.Object):
    """BlueZ Profile1 arayüzünü uygulayan sınıf"""
    
    INTERFACE = "org.bluez.Profile1"
    
    def __init__(self, bus, path):
        super().__init__(bus, path)
    
    @dbus.service.method(INTERFACE, in_signature="oha{sv}", out_signature="")
    def NewConnection(self, path, fd, properties):
        """Yeni bağlantı geldiğinde çağrılır"""
        print(f"Yeni bağlantı: {path}")
        
        # File descriptor'dan socket oluştur
        sock = socket.fromfd(fd.take(), socket.AF_BLUETOOTH, socket.SOCK_STREAM)
        
        # Bağlantıyı ayrı thread'de işle
        thread = threading.Thread(target=self.handle_connection, args=(sock,))
        thread.daemon = True
        thread.start()
    
    @dbus.service.method(INTERFACE, in_signature="", out_signature="")
    def Release(self):
        print("Profil kaldırıldı")
    
    @dbus.service.method(INTERFACE, in_signature="o", out_signature="")
    def RequestDisconnection(self, path):
        print(f"Bağlantı kesme isteği: {path}")
    
    def handle_connection(self, sock):
        print("Bağlantı kabul edildi, komut bekleniyor...")
        sock.setblocking(True)
        sock.settimeout(None)
        
        try:
            while True:
                data = sock.recv(1024)
                if not data:
                    break
                
                command = data.decode("utf-8").strip()
                print(f"Gelen Komut: {command}")
                
                if command == "TOGGLE":
                    if is_screen_locked():
                        unlock_screen()
                    else:
                        lock_screen()
                elif command == "LOCK":
                    lock_screen()
                elif command == "UNLOCK":
                    unlock_screen()
        except Exception as err:
            print(f"Bağlantı hatası: {err}")
        finally:
            print("Bağlantı koptu/sonlandı. Güvenlik için EKRAN KİLİTLENİYOR...")
            lock_screen()
            sock.close()
            print("Bağlantı temizlendi")

def is_screen_locked():
    """hyprlock çalışıyor mu kontrol eder"""
    try:
        result = subprocess.run(["pgrep", "-x", "hyprlock"], capture_output=True)
        return result.returncode == 0
    except:
        return False

def lock_screen():
    if is_screen_locked():
        print("Ekran zaten kilitli.")
        return

    print("Ekran KİLİTLENİYOR...")
    try:
        subprocess.Popen(["hyprlock"])
    except Exception as err:
        print(f"Kilitleme hatası: {err}")

def unlock_screen():
    print("Ekran KİLİDİ AÇILIYOR... (wtype ile)")
    try:
        if USER_PASSWORD == "sifre_buraya":
            print("HATA: Lütfen USER_PASSWORD kısmına şifrenizi yazın!")
            return

        # 1. Ekranı uyandır
        subprocess.run(["wtype", "-k", "Escape"])
        time.sleep(0.5) 
        
        # 2. Şifreyi yaz
        subprocess.run(["wtype", USER_PASSWORD])
        time.sleep(0.2)
        
        # 3. Enter'a bas
        subprocess.run(["wtype", "-k", "Return"])
        
        print("Şifre yazıldı.")
        
    except Exception as err:
        print(f"Kilit açma hatası: {err}")

def main():
    dbus.mainloop.glib.DBusGMainLoop(set_as_default=True)
    bus = dbus.SystemBus()
    
    profile_path = "/watchlock/profile"
    profile = WatchLockProfile(bus, profile_path)
    
    manager = dbus.Interface(
        bus.get_object("org.bluez", "/org/bluez"),
        "org.bluez.ProfileManager1"
    )
    
    options = {
        "AutoConnect": dbus.Boolean(True),
        "Role": dbus.String("server"),
        "Channel": dbus.UInt16(0),
        "Name": dbus.String("WatchLock SPP"),
    }
    
    # Önceki kaydı temizlemeyi dene
    try:
        manager.UnregisterProfile(profile_path)
        print("Eski profil temizlendi.")
    except:
        pass
    
    try:
        manager.RegisterProfile(profile_path, SPP_UUID, options)
        print("=" * 50)
        print("WatchLock Bluetooth Sunucusu Hazır!")
        print("Versiyon: 4.0 (wtype)")
        print("Bağlantı bekleniyor...")
        print("=" * 50)
    except dbus.exceptions.DBusException as err:
        print(f"Profil kaydı başarısız: {err}")
        return
    
    try:
        mainloop = GLib.MainLoop()
        mainloop.run()
    except KeyboardInterrupt:
        print("\nSunucu kapatılıyor...")
    finally:
        try:
            manager.UnregisterProfile(profile_path)
        except:
            pass

if __name__ == "__main__":
    main()