/**
 * WatchLock - React Native App
 * Xiaomi Watch 2 Pro için Bluetooth Kilit Kontrolü
 */

import React, { useState, useEffect } from 'react';
import {
    SafeAreaView,
    StyleSheet,
    ScrollView,
    View,
    Text,
    TouchableOpacity,
    ToastAndroid,
    PermissionsAndroid,
    Platform,
} from 'react-native';
import RNBluetoothClassic, {
    BluetoothDevice,
} from 'react-native-bluetooth-classic';
import AsyncStorage from '@react-native-async-storage/async-storage';

function App(): JSX.Element {
    const [pairedDevices, setPairedDevices] = useState<BluetoothDevice[]>([]);
    const [connectedDevice, setConnectedDevice] = useState<BluetoothDevice | null>(null);
    const [status, setStatus] = useState<string>('Hazır');
    const [isScanning, setIsScanning] = useState(false);

    useEffect(() => {
        init();

        // Bağlantı kopma dinleyicisi
        const disconnectSubscription = RNBluetoothClassic.onDeviceDisconnected((event) => {
            if (connectedDevice && event.device.address === connectedDevice.address) {
                setConnectedDevice(null);
                setStatus('Bağlantı koptu. Tekrar bağlanılıyor...');
                ToastAndroid.show("Bağlantı koptu", ToastAndroid.SHORT);

                // Otomatik tekrar bağlanmayı dene (3 saniye sonra)
                setTimeout(() => {
                    const device = new BluetoothDevice(event.device.address, new Map());
                    connectToDevice(device);
                }, 3000);
            }
        });

        return () => {
            disconnectSubscription.remove();
        };
    }, [connectedDevice]);

    const init = async () => {
        await requestPermissions();
        await checkBluetoothEnabled();
    };

    const requestPermissions = async () => {
        if (Platform.OS === 'android') {
            try {
                const granted = await PermissionsAndroid.requestMultiple([
                    PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
                    PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
                    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
                ]);
            } catch (err) {
                console.warn(err);
            }
        }
    };

    const checkBluetoothEnabled = async () => {
        try {
            const enabled = await RNBluetoothClassic.isBluetoothEnabled();
            if (!enabled) {
                setStatus('Bluetooth kapalı!');
            } else {
                await getPairedDevices();
            }
        } catch (err) {
            setStatus('BT durumu alınamadı');
        }
    };

    const getPairedDevices = async () => {
        try {
            setStatus('Cihazlar aranıyor...');

            const btConnect = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT);
            if (!btConnect) {
                setStatus('Bluetooth izni gerekli!');
                await requestPermissions();
                return;
            }

            const devices = await RNBluetoothClassic.getBondedDevices();
            setPairedDevices(devices);

            // Otomatik Bağlantı Kontrolü (Sadece bağlı değilsek)
            if (!connectedDevice) {
                checkAutoConnect(devices);
            }

        } catch (err: any) {
            setStatus(`Hata: ${err.message || 'Bilinmeyen'}`);
        }
    };

    const checkAutoConnect = async (devices: BluetoothDevice[]) => {
        try {
            const lastAddress = await AsyncStorage.getItem('last_device_address');
            if (lastAddress) {
                const targetDevice = devices.find(d => d.address === lastAddress);
                if (targetDevice) {
                    setStatus(`Otomatik bağlanılıyor: ${targetDevice.name}...`);
                    connectToDevice(targetDevice);
                }
            } else {
                setStatus(devices.length > 0 ? `${devices.length} cihaz bulundu` : 'Eşleşmiş cihaz yok');
            }
        } catch (e) {
            // Hata olursa önemseme
        }
    }

    const connectToDevice = async (device: BluetoothDevice) => {
        try {
            setStatus(`Bağlanıyor: ${device.name || device.address}...`);

            // Eğer zaten bağlıysak ve aynı cihaza bağlanmaya çalışıyorsak işlem yapma
            if (connectedDevice && connectedDevice.address === device.address) {
                try {
                    const isConnected = await device.isConnected();
                    if (isConnected) {
                        setStatus(`Zaten bağlı: ${device.name}`);
                        return;
                    }
                } catch (e) {
                    // isConnected hatası, devam et ve tekrar bağlan
                }
            }

            const connected = await device.connect({
                connectorType: "rfcomm",
                secure: false
            });

            if (connected) {
                setConnectedDevice(device);
                setStatus(`Bağlandı: ${device.name || 'Cihaz'}`);
                ToastAndroid.show("Bağlandı!", ToastAndroid.SHORT);
                await AsyncStorage.setItem('last_device_address', device.address);
            } else {
                setStatus('Bağlantı Başarısız. Tekrar deneyin.');
                setConnectedDevice(null);
            }
        } catch (err: any) {
            setStatus(`Hata: ${err.message}`);
            setConnectedDevice(null);
        }
    };

    const sendToggle = async () => {
        try {
            let targetDevice = connectedDevice;

            if (!targetDevice) {
                // Son cihazı bulmaya çalış
                const lastAddress = await AsyncStorage.getItem('last_device_address');
                if (lastAddress && pairedDevices.length > 0) {
                    targetDevice = pairedDevices.find(d => d.address === lastAddress) || null;
                }
            }

            if (!targetDevice) {
                setStatus('Önce bir cihaza bağlanın');
                ToastAndroid.show("Bağlı cihaz yok", ToastAndroid.SHORT);
                return;
            }

            // Bağlantı kontrolü
            try {
                const isConnected = await targetDevice.isConnected();
                if (!isConnected) {
                    setStatus('Yeniden bağlanılıyor...');
                    await connectToDevice(targetDevice);
                    // connectToDevice içinde setConnectedDevice yapılıyor ama state hemen güncellenmeyebilir
                    // bu yüzden kısa bir bekleme gerekebilir veya direkt yazmayı denemeli
                }
            } catch (e) {
                // isConnected başarısızsa tekrar bağlanmayı dene
                setStatus('Tekrar bağlanılıyor...');
                await connectToDevice(targetDevice);
            }

            // Yeniden bağlantı sağlandıysa veya zaten bağlıysa
            await targetDevice.write("TOGGLE");
            setStatus('Komut Gönderildi: TOGGLE');
            ToastAndroid.show("Toggle gönderildi", ToastAndroid.SHORT);

        } catch (err) {
            setStatus('Hata - Tekrar dene');
            setConnectedDevice(null);
            // Son bir şans otomatik tekrar bağlanmayı dene
            if (connectedDevice) {
                connectToDevice(connectedDevice);
            }
        }
    };

    return (
        <ScrollView style={styles.container}>
            <Text style={styles.title}>WatchLock</Text>
            <Text style={styles.status}>{status}</Text>

            <TouchableOpacity
                style={styles.bigButton}
                onPress={sendToggle}>
                <Text style={styles.bigButtonText}>KİLİTLE / AÇ</Text>
            </TouchableOpacity>

            <Text style={styles.subtitle}>Cihazlar:</Text>
            {pairedDevices.map((device) => (
                <TouchableOpacity
                    key={device.address}
                    style={[
                        styles.deviceItem,
                        connectedDevice?.address === device.address && styles.connectedItem
                    ]}
                    onPress={() => connectToDevice(device)}>
                    <Text style={styles.deviceName}>{device.name || 'Bilinmeyen'}</Text>
                    <Text style={styles.deviceAddress}>{device.address}</Text>
                </TouchableOpacity>
            ))}
            {pairedDevices.length === 0 && (
                <TouchableOpacity onPress={getPairedDevices} style={styles.refreshBtn}>
                    <Text style={styles.refreshText}>Listeyi Yenile</Text>
                </TouchableOpacity>
            )}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000000',
        padding: 8,
    },
    title: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#FFFFFF',
        textAlign: 'center',
    },
    status: {
        fontSize: 12,
        color: '#AAAAAA',
        textAlign: 'center',
        marginBottom: 8,
    },
    bigButton: {
        backgroundColor: '#1E88E5',
        paddingVertical: 15,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 25,
        marginBottom: 10,
    },
    bigButtonText: {
        color: '#FFF',
        fontSize: 16,
        fontWeight: 'bold',
    },
    subtitle: {
        color: '#FFF',
        marginBottom: 5,
        fontSize: 14,
    },
    deviceItem: {
        backgroundColor: '#222',
        padding: 10,
        borderRadius: 8,
        marginBottom: 5,
    },
    connectedItem: {
        borderColor: '#4CAF50',
        borderWidth: 2,
    },
    deviceName: {
        color: '#FFF',
        fontSize: 16,
        fontWeight: 'bold',
    },
    deviceAddress: {
        color: '#888',
        fontSize: 12,
    },
    refreshBtn: {
        padding: 10,
        alignItems: 'center',
    },
    refreshText: {
        color: '#4CAF50'
    }
});

export default App;
