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

function App(): JSX.Element {
    const [pairedDevices, setPairedDevices] = useState<BluetoothDevice[]>([]);
    const [connectedDevice, setConnectedDevice] = useState<BluetoothDevice | null>(null);
    const [status, setStatus] = useState<string>('Hazır');
    const [isScanning, setIsScanning] = useState(false);

    useEffect(() => {
        requestPermissions();
        checkBluetoothEnabled();
    }, []);

    const requestPermissions = async () => {
        if (Platform.OS === 'android') {
            try {
                const granted = await PermissionsAndroid.requestMultiple([
                    PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
                    PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
                    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
                ]);

                console.log('İzinler:', granted);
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
                getPairedDevices();
            }
        } catch (err) {
            setStatus('BT durumu alınamadı');
        }
    };

    const getPairedDevices = async () => {
        try {
            setStatus('Cihazlar aranıyor...');
            const devices = await RNBluetoothClassic.getBondedDevices();
            setPairedDevices(devices);
            setStatus(devices.length > 0 ? 'Cihaz seçin' : 'Eşleşmiş cihaz yok');
        } catch (err) {
            setStatus('Hata: Cihazlar alınamadı');
        }
    };

    const connectToDevice = async (device: BluetoothDevice) => {
        try {
            setStatus(`Bağlanıyor: ${device.name}...`);

            // Önceki bağlantı varsa kopar
            if (connectedDevice) {
                await connectedDevice.disconnect();
            }

            // Bağlantı kur (Standart RFCOMM UUID veya port otomatik denenir)
            // Receiver.py standart port 4 kullanıyor ama RN kütüphanesi genelde SPP UUID dener.
            // Eğer bağlanmazsa connectToDevice({ CONNECTOR_TYPE: "rfcomm", SECURE: false }) gibi opsiyonlar gerekebilir.
            const connected = await device.connect({
                connectorType: "rfcomm",
                secure: false
            });

            if (connected) {
                setConnectedDevice(device);
                setStatus(`Bağlandı: ${device.name}`);
                ToastAndroid.show("Bağlandı!", ToastAndroid.SHORT);
            } else {
                setStatus('Bağlantı Başarısız');
            }
        } catch (err) {
            setStatus(`Hata: ${err.message}`);
            // Receiver açık değilse veya socket hatası varsa buraya düşer
            console.log(err);
        }
    };

    const sendToggle = async () => {
        if (!connectedDevice) {
            setStatus('Önce bir cihaza bağlanın');
            ToastAndroid.show("Bağlı cihaz yok", ToastAndroid.SHORT);
            return;
        }

        try {
            // Bağlantı kopmuş olabilir, kontrol et
            const isConnected = await connectedDevice.isConnected();
            if (!isConnected) {
                setStatus('Yeniden bağlanılıyor...');
                await connectToDevice(connectedDevice);
            }

            await connectedDevice.write("TOGGLE");
            setStatus('Komut Gönderildi: TOGGLE');
            ToastAndroid.show("Toggle gönderildi", ToastAndroid.SHORT);

        } catch (err) {
            setStatus('Gönderme Hatası');
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.title}>WatchLock</Text>
                <Text style={styles.status}>{status}</Text>
            </View>

            <TouchableOpacity
                style={styles.bigButton}
                onPress={sendToggle}>
                <Text style={styles.bigButtonText}>KİLİTLE / AÇ</Text>
            </TouchableOpacity>

            <View style={styles.listContainer}>
                <Text style={styles.subtitle}>Eşleşmiş Cihazlar:</Text>
                <ScrollView>
                    {pairedDevices.map((device) => (
                        <TouchableOpacity
                            key={device.address}
                            style={[
                                styles.deviceItem,
                                connectedDevice?.address === device.address && styles.connectedItem
                            ]}
                            onPress={() => connectToDevice(device)}>
                            <Text style={styles.deviceName}>{device.name}</Text>
                            <Text style={styles.deviceAddress}>{device.address}</Text>
                        </TouchableOpacity>
                    ))}
                    {pairedDevices.length === 0 && (
                        <TouchableOpacity onPress={getPairedDevices} style={styles.refreshBtn}>
                            <Text style={styles.refreshText}>Listeyi Yenile</Text>
                        </TouchableOpacity>
                    )}
                </ScrollView>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000000',
        padding: 10,
    },
    header: {
        alignItems: 'center',
        marginBottom: 20,
        marginTop: 10,
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#FFFFFF',
    },
    status: {
        fontSize: 14,
        color: '#AAAAAA',
        marginTop: 5,
    },
    bigButton: {
        backgroundColor: '#1E88E5',
        height: 100,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 50, // Yuvarlak veya oval
        marginBottom: 30,
        marginHorizontal: 20,
        elevation: 5,
    },
    bigButtonText: {
        color: '#FFF',
        fontSize: 20,
        fontWeight: 'bold',
    },
    listContainer: {
        flex: 1,
    },
    subtitle: {
        color: '#FFF',
        marginBottom: 10,
        fontSize: 16,
    },
    deviceItem: {
        backgroundColor: '#222',
        padding: 15,
        borderRadius: 8,
        marginBottom: 8,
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
