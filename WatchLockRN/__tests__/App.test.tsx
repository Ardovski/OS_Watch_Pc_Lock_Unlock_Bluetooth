/**
 * @format
 */

import React from 'react';
import {PermissionsAndroid, Platform, ToastAndroid} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ReactTestRenderer from 'react-test-renderer';
import RNBluetoothClassic from 'react-native-bluetooth-classic';
import App from '../App';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// Gerçek kütüphane gibi: BluetoothDevice yalnız tip olarak dışa açılır.
jest.mock('react-native-bluetooth-classic', () => ({
  __esModule: true,
  default: {
    isBluetoothEnabled: jest.fn(async () => true),
    getBondedDevices: jest.fn(),
    onDeviceDisconnected: jest.fn(() => ({remove: jest.fn()})),
  },
}));

const bluetooth = RNBluetoothClassic as jest.Mocked<typeof RNBluetoothClassic>;
const ADDRESS = 'AA:BB:CC:DD:EE:FF';
let online = false;
const device = {
  name: 'PC',
  address: ADDRESS,
  connect: jest.fn(),
  isConnected: jest.fn(async () => online),
};
let app: ReactTestRenderer.ReactTestRenderer;

beforeEach(async () => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  online = false;
  device.connect.mockImplementation(async () => (online = true));
  Platform.OS = 'android';
  jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true);
  jest
    .spyOn(PermissionsAndroid, 'requestMultiple')
    .mockResolvedValue({} as any);
  jest.spyOn(ToastAndroid, 'show').mockImplementation(() => {});
  bluetooth.getBondedDevices.mockResolvedValue([device as any]);
  await AsyncStorage.setItem('last_device_address', ADDRESS);
  await ReactTestRenderer.act(async () => {
    app = ReactTestRenderer.create(<App />);
    await jest.advanceTimersByTimeAsync(0);
  });
});

afterEach(async () => {
  await ReactTestRenderer.act(async () => app.unmount());
  jest.useRealTimers();
});

const disconnect = async () => {
  online = false;
  const listener = bluetooth.onDeviceDisconnected.mock.calls.at(-1)![0];
  await ReactTestRenderer.act(async () => {
    listener({device: {address: ADDRESS}} as any);
    await jest.advanceTimersByTimeAsync(0);
  });
};
const wait3s = () =>
  ReactTestRenderer.act(async () => {
    await jest.advanceTimersByTimeAsync(3000);
  });
const screen = () => JSON.stringify(app.toJSON());

test('açılışta son cihaza bağlanır', () => {
  expect(device.connect).toHaveBeenCalledTimes(1);
  expect(screen()).toContain('Bağlandı: PC');
});

test('kopunca ilk deneme olmazsa 3 saniye sonra yeniden bağlanır', async () => {
  device.connect.mockRejectedValueOnce(new Error('kapsama dışı'));
  await disconnect();
  expect(online).toBe(false);
  await wait3s();
  expect(online).toBe(true);
  expect(screen()).toContain('Bağlandı: PC');
});

test('zaten bağlandıysa 3 saniye sonra ikinci kez bağlanmaz', async () => {
  await disconnect();
  expect(online).toBe(true);
  const calls = device.connect.mock.calls.length;
  await wait3s();
  expect(device.connect).toHaveBeenCalledTimes(calls);
});
