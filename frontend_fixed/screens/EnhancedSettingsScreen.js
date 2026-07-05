import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Switch, Alert, StatusBar, TextInput,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';

const C = {
  bg: '#080C14', surface: '#0F1623', card: '#131B2A', cardBorder: '#1A2540',
  teal: '#00C4A0', amber: '#FFB547', green: '#10B981', red: '#EF4444',
  text: '#FFFFFF', subtext: '#8892A4', inputBorder: '#1E2D45',
};

const SettingRow = ({ icon, label, sub, right, onPress, danger }) => (
  <TouchableOpacity
    style={styles.settingRow}
    onPress={onPress}
    disabled={!onPress}
    activeOpacity={onPress ? 0.7 : 1}
  >
    <View style={[styles.settingIcon, { backgroundColor: danger ? '#EF444420' : '#00C4A015' }]}>
      <MaterialCommunityIcons name={icon} size={18} color={danger ? C.red : C.teal} />
    </View>
    <View style={styles.settingBody}>
      <Text style={[styles.settingLabel, danger && { color: C.red }]}>{label}</Text>
      {sub ? <Text style={styles.settingSub}>{sub}</Text> : null}
    </View>
    {right}
  </TouchableOpacity>
);

export default function EnhancedSettingsScreen({ user, onLogout }) {
  const [apiUrl, setApiUrl] = useState('');
  const [editingUrl, setEditingUrl] = useState(false);
  const [notifications, setNotifications] = useState(true);
  const [highQuality, setHighQuality] = useState(true);

  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem('api_base_url');
      if (saved) setApiUrl(saved);
    })();
  }, []);

  const saveApiUrl = async () => {
    await AsyncStorage.setItem('api_base_url', apiUrl.trim());
    setEditingUrl(false);
    Alert.alert('Saved', 'API URL updated. Restart the app for changes to take effect.');
  };

  const handleClearHistory = () => {
    Alert.alert(
      'Clear History',
      'This removes history from your device cache. Server records are unaffected.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear', style: 'destructive', onPress: async () => {
          await AsyncStorage.removeItem('medvision_scan_history');
          Alert.alert('Done', 'Local history cleared.');
        }},
      ]
    );
  };

  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: async () => {
        await AsyncStorage.multiRemove(['auth_token', 'user_data']);
        onLogout && onLogout();
      }},
    ]);
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <LinearGradient colors={['#0F1623', '#080C14']} style={styles.header}>
        <MaterialCommunityIcons name="cog" size={24} color={C.teal} />
        <Text style={styles.headerTitle}>Settings</Text>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* Profile */}
        <View style={styles.profileCard}>
          <View style={styles.profileAvatar}>
            <MaterialCommunityIcons
              name={user?.role === 'doctor' ? 'doctor' : user?.role === 'guest' ? 'account-outline' : 'account-heart'}
              size={28}
              color={C.teal}
            />
          </View>
          <View>
            <Text style={styles.profileName}>{user?.name || 'Guest'}</Text>
            <Text style={styles.profileRole}>{user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : 'Guest'}</Text>
            {user?.email ? <Text style={styles.profileEmail}>{user.email}</Text> : null}
          </View>
        </View>

        {/* API Configuration */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>API Configuration</Text>
          <View style={styles.card}>
            {editingUrl ? (
              <View style={styles.urlEditWrap}>
                <TextInput
                  style={styles.urlInput}
                  value={apiUrl}
                  onChangeText={setApiUrl}
                  placeholder="https://your-ngrok-url.ngrok-free.app"
                  placeholderTextColor={C.subtext}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <View style={styles.urlBtnRow}>
                  <TouchableOpacity style={styles.urlSaveBtn} onPress={saveApiUrl}>
                    <Text style={styles.urlSaveBtnText}>Save</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.urlCancelBtn} onPress={() => setEditingUrl(false)}>
                    <Text style={styles.urlCancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <SettingRow
                icon="link-variant"
                label="Server URL"
                sub={apiUrl || 'Not configured'}
                onPress={() => setEditingUrl(true)}
                right={<MaterialCommunityIcons name="pencil" size={16} color={C.subtext} />}
              />
            )}
          </View>
        </View>

        {/* App Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>App Settings</Text>
          <View style={styles.card}>
            <SettingRow
              icon="bell-outline"
              label="Notifications"
              sub="Analysis complete alerts"
              right={<Switch value={notifications} onValueChange={setNotifications} trackColor={{ true: C.teal }} thumbColor="#FFF" />}
            />
            <View style={styles.divider} />
            <SettingRow
              icon="image-size-select-large"
              label="High Quality Upload"
              sub="Larger files, better accuracy"
              right={<Switch value={highQuality} onValueChange={setHighQuality} trackColor={{ true: C.teal }} thumbColor="#FFF" />}
            />
          </View>
        </View>

        {/* Data */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Data</Text>
          <View style={styles.card}>
            <SettingRow icon="delete-sweep" label="Clear Local History" sub="Remove cached scan data" onPress={handleClearHistory} />
          </View>
        </View>

        {/* About */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About</Text>
          <View style={styles.card}>
            <SettingRow icon="information-outline" label="App Version" sub="VisionHear v2.0.0" />
            <View style={styles.divider} />
            <SettingRow icon="shield-check-outline" label="HIPAA Compliant" sub="All data encrypted in transit" />
            <View style={styles.divider} />
            <SettingRow icon="brain" label="AI Models" sub="Eye (4-class) · Ear (4-class) · Glaucoma Severity" />
          </View>
        </View>

        {/* Logout */}
        {user?.role !== 'guest' && (
          <View style={styles.section}>
            <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
              <MaterialCommunityIcons name="logout" size={18} color={C.red} />
              <Text style={styles.logoutText}>Log Out</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 20, paddingTop: 24 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: C.text },
  scroll: { padding: 16, paddingBottom: 40 },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: C.surface, borderRadius: 18, padding: 18, marginBottom: 20, borderWidth: 1, borderColor: C.cardBorder },
  profileAvatar: { width: 56, height: 56, borderRadius: 16, backgroundColor: '#00C4A015', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#00C4A030' },
  profileName: { fontSize: 18, fontWeight: '800', color: C.text },
  profileRole: { fontSize: 12, color: C.teal, fontWeight: '600', textTransform: 'capitalize', marginTop: 2 },
  profileEmail: { fontSize: 12, color: C.subtext, marginTop: 2 },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 11, color: C.subtext, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 8 },
  card: { backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.cardBorder, overflow: 'hidden' },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  settingIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  settingBody: { flex: 1 },
  settingLabel: { fontSize: 14, fontWeight: '600', color: C.text },
  settingSub: { fontSize: 11, color: C.subtext, marginTop: 2 },
  divider: { height: 1, backgroundColor: C.cardBorder, marginHorizontal: 14 },
  urlEditWrap: { padding: 14, gap: 10 },
  urlInput: { backgroundColor: '#0D1520', borderRadius: 12, borderWidth: 1.5, borderColor: C.inputBorder, color: C.text, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14 },
  urlBtnRow: { flexDirection: 'row', gap: 10 },
  urlSaveBtn: { flex: 1, backgroundColor: C.teal, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  urlSaveBtnText: { color: '#000', fontWeight: '700', fontSize: 14 },
  urlCancelBtn: { flex: 1, backgroundColor: C.card, borderRadius: 10, paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: C.cardBorder },
  urlCancelBtnText: { color: C.subtext, fontWeight: '600', fontSize: 14 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 16, backgroundColor: '#EF444415', borderRadius: 14, borderWidth: 1.5, borderColor: '#EF444440' },
  logoutText: { fontSize: 15, fontWeight: '700', color: C.red },
});
