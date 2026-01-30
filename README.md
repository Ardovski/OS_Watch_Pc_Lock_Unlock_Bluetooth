# WatchLock 🔐

**WatchLock**, akıllı saatinizi kullanarak Linux bilgisayarınızı uzaktan kilitleyip açmanızı sağlayan bir Bluetooth güvenlik sistemidir. Özellikle **Arch Linux**, **Hyprland** ve **Hyprlock** kullanan sistemler için optimize edilmiştir.

Bu proje iki ana bileşenden oluşur:
1. **Linux Alıcısı (Receiver):** Bilgisayarınızda çalışan ve Bluetooth üzerinden gelen komutları dinleyen Python servisidir.
2. **Mobil Uygulama (React Native):** Akıllı saatinizde (örneğin Xiaomi Watch 2 Pro) çalışan ve kilit komutlarını gönderen uygulamadır.

## 🚀 Özellikler

- **Bluetooth Low Latency:** BlueZ D-Bus API kullanarak hızlı ve güvenli iletişim.
- **Otomatik Kilit Açma:** Saatinizden tek tuşla bilgisayarınızın kilidini (Hyprlock) açar.
- **Kilitleme:** Bilgisayar başından kalktığınızda saatinizden sistemi kilitleyebilirsiniz.
- **Toggle Modu:** Tek tuşla kilit durumu değiştirme.
- **Systemd Entegrasyonu:** Bilgisayar açıldığında veya oturum açtığınızda otomatik başlar.
- **Wayland Desteği:** `wtype` kullanarak Wayland üzerinde güvenli şifre girişi simülasyonu.

## 🛠 Gereksinimler

### Linux Tarafı
- **OS:** Arch Linux (önerilen)
- **Wayland Compositor:** Hyprland
- **Ekran Kilitleyici:** Hyprlock
- **Bluetooth:** BlueZ
- **Bağımlılıklar:**
  - `python`
  - `python-dbus`
  - `python-gobject`
  - `wtype` (Tuş vuruşu simülasyonu için)
  - `bluez`, `bluez-utils`

### Saat Tarafı
- **OS:** Wear OS / Android tabanlı akıllı saat
- **Uygulama:** WatchLockRN (React Native projesi)

## 📦 Kurulum

### 1. Linux Alıcısını Kurma

Repoyu klonlayın ve script'i çalışma dizinine taşıyın:

```bash
git clone https://github.com/Ardovski/watchLock.git
cd watchLock
mkdir -p ~/.local/bin
cp watchlock-receiver.py ~/.local/bin/
chmod +x ~/.local/bin/watchlock-receiver.py
```

### 2. Şifre Ayarı

Script dosyasını açın ve bilgisayar kilit şifrenizi tanımlayın:

```bash
nano ~/.local/bin/watchlock-receiver.py
```

`USER_PASSWORD` değişkenini kendi şifrenizle değiştirin:

```python
USER_PASSWORD = "SizinSifrenizBuraya"
```

### 3. Servisi Aktifleştirme (Systemd)

Servis dosyasını oluşturun: `~/.config/systemd/user/watchlock.service`

```ini
[Unit]
Description=WatchLock Bluetooth Receiver Service
After=network.target bluetooth.target

[Service]
ExecStart=/usr/bin/python3 /home/SİZİN_KULLANICI_ADINIZ/.local/bin/watchlock-receiver.py
Restart=always
RestartSec=5
Environment=PYTHONUNBUFFERED=1
Environment=DISPLAY=:0
Environment=XDG_RUNTIME_DIR=/run/user/1000
Environment=WAYLAND_DISPLAY=wayland-1
Environment=HYPRLAND_INSTANCE_SIGNATURE=%H

[Install]
WantedBy=default.target
```

Servisi başlatın ve otomatik açılmasını sağlayın:

```bash
systemctl --user daemon-reload
systemctl --user enable --now watchlock.service
```

Bilgisayar açıldığında (login olmadan) çalışması için Linger'ı açın:

```bash
sudo loginctl enable-linger $USER
```

### 4. Mobil Uygulama

`WatchLockRN` klasörü içerisindeki React Native projesini derleyip saatinize yükleyin:

```bash
cd WatchLockRN
npm install
npx react-native run-android
```

## 🎮 Kullanım

1. Bilgisayarınızda Bluetooth'u açın.
2. Saatinizdeki WatchLock uygulamasını açın.
3. Uygulama otomatik olarak bilgisayara bağlanacaktır.
4. **Kilit Aç/Kapat** butonuna basarak sistemi kontrol edin.

## 🐛 Sorun Giderme

Eğer servis çalışmazsa logları kontrol edin:

```bash
systemctl --user status watchlock.service
journalctl --user -u watchlock.service -f
```

Hyprlock çöküyorsa konfigürasyonunuzu kontrol edin ve `hyprlock` paketini güncelleyin.

## 📝 Lisans

Bu proje MIT lisansı ile lisanslanmıştır.
