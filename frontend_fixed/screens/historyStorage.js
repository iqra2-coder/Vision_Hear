import AsyncStorage from '@react-native-async-storage/async-storage';

const HISTORY_KEY = 'medvision_scan_history';

export const saveNewScan = async (scanData) => {
  try {
    const existing = await getScanHistory();
    const newRecord = {
      id: Date.now(),
      date: new Date().toISOString().split('T')[0],
      ...scanData,
      status: 'Pending',
      doctorComment: '',
    };
    const updated = [newRecord, ...existing];
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
    return newRecord;
  } catch (e) {
    console.error('Error saving scan:', e);
  }
};

export const getScanHistory = async () => {
  try {
    const data = await AsyncStorage.getItem(HISTORY_KEY);
    return data ? JSON.parse(data) : [];
  } catch (e) {
    console.error('Error loading history:', e);
    return [];
  }
};

export const clearHistory = async () => {
  try {
    await AsyncStorage.removeItem(HISTORY_KEY);
  } catch (e) {
    console.error('Error clearing history:', e);
  }
};
