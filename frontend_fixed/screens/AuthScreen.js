import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  StatusBar, Animated, ScrollView, KeyboardAvoidingView,
  Platform, Alert, Dimensions, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authAPI } from '../services/api';

const { width } = Dimensions.get('window');

const C = {
  bg: '#080C14', surface: '#0F1623', card: '#131B2A', cardBorder: '#1A2540',
  teal: '#00C4A0', tealDim: '#00C4A020', tealBorder: '#00C4A040',
  red: '#EF4444', text: '#FFFFFF', subtext: '#8892A4',
  input: '#0D1520', inputBorder: '#1E2D45',
};

const validateEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

const InputField = ({ icon, placeholder, value, onChangeText, secureTextEntry, keyboardType, error }) => {
  const [focused, setFocused] = useState(false);
  const [showPw, setShowPw] = useState(false);
  return (
    <View style={{ marginBottom: 14 }}>
      <View style={[styles.inputWrap, focused && styles.inputWrapFocused, error && styles.inputWrapError]}>
        <MaterialCommunityIcons name={icon} size={20} color={focused ? C.teal : C.subtext} style={styles.inputIcon} />
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={C.subtext}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secureTextEntry && !showPw}
          keyboardType={keyboardType || 'default'}
          autoCapitalize="none"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {secureTextEntry && (
          <TouchableOpacity onPress={() => setShowPw(!showPw)} style={styles.eyeBtn}>
            <MaterialCommunityIcons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={20} color={C.subtext} />
          </TouchableOpacity>
        )}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
};

export default function AuthScreen({ onAuthSuccess }) {
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState('patient');
  const [errors, setErrors] = useState({});

  const tabAnim = useRef(new Animated.Value(0)).current;
  const formOpacity = useRef(new Animated.Value(1)).current;

  const switchMode = (toLogin) => {
    if (toLogin === isLogin) return;
    Animated.timing(formOpacity, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => {
      setIsLogin(toLogin);
      setErrors({});
      setName(''); setEmail(''); setPassword(''); setConfirmPassword('');
      Animated.timing(formOpacity, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    });
    Animated.timing(tabAnim, { toValue: toLogin ? 0 : 1, duration: 250, useNativeDriver: false }).start();
  };

  const validate = () => {
    const e = {};
    if (!isLogin && name.trim().length < 2) e.name = 'Name must be at least 2 characters';
    if (!validateEmail(email)) e.email = 'Enter a valid email address';
    if (password.length < 6) e.password = 'Password must be at least 6 characters';
    if (!isLogin && password !== confirmPassword) e.confirmPassword = 'Passwords do not match';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      let result;
      if (isLogin) {
        result = await authAPI.login({ email, password });
      } else {
        result = await authAPI.register({ name, email, password, role });
      }
      await AsyncStorage.setItem('auth_token', result.token);
      await AsyncStorage.setItem('user_data', JSON.stringify(result.user));
      onAuthSuccess && onAuthSuccess(result.user);
    } catch (err) {
      const response = err?.response;
      // Network error — no response at all
      if (!response) {
        Alert.alert(
          'Connection Error',
          'Cannot reach server. Make sure:\n\n1. Backend is running\n2. ADB reverse is set up\n3. API URL is correct in api.js'
        );
        return;
      }
      const detail = response?.data?.detail;
      const msg = typeof detail === 'string' ? detail : (err?.message || 'Something went wrong');
      Alert.alert('Error', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGuest = async () => {
    setLoading(true);
    try {
      const result = await authAPI.guestLogin();
      await AsyncStorage.setItem('auth_token', result.token);
      // Save user_data so App.js can detect logged-in state
      await AsyncStorage.setItem('user_data', JSON.stringify(result.user));
      onAuthSuccess && onAuthSuccess(result.user);
    } catch (err) {
      // Offline guest fallback — still allow entry without server
      const guestUser = { name: 'Guest', email: '', role: 'guest', id: null };
      await AsyncStorage.setItem('auth_token', 'guest_offline');
      await AsyncStorage.setItem('user_data', JSON.stringify(guestUser));
      onAuthSuccess && onAuthSuccess(guestUser);
    } finally {
      setLoading(false);
    }
  };

  const tabLeft = tabAnim.interpolate({ inputRange: [0, 1], outputRange: ['2%', '50%'] });

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <View style={styles.glowWrap}><View style={styles.glowTeal} /></View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

          <View style={styles.logoSection}>
            <View style={styles.logoRing}>
              <LinearGradient colors={['#00C4A0', '#009E80']} style={styles.logoBg}>
                <MaterialCommunityIcons name="medical-bag" size={36} color="#FFF" />
              </LinearGradient>
            </View>
            <Text style={styles.appName}>Vision <Text style={styles.appNameAccent}>Hear</Text></Text>
            <Text style={styles.tagline}>Eye & Ear Imaging Diagnostics</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.tabBar}>
              <Animated.View style={[styles.tabIndicator, { left: tabLeft }]} />
              <TouchableOpacity style={styles.tab} onPress={() => switchMode(true)}>
                <Text style={[styles.tabText, isLogin && styles.tabTextActive]}>Login</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.tab} onPress={() => switchMode(false)}>
                <Text style={[styles.tabText, !isLogin && styles.tabTextActive]}>Sign Up</Text>
              </TouchableOpacity>
            </View>

            <Animated.View style={{ opacity: formOpacity, marginTop: 24 }}>
              {!isLogin && (
                <View style={styles.roleRow}>
                  {['patient', 'doctor'].map((r) => (
                    <TouchableOpacity key={r} style={[styles.roleBtn, role === r && styles.roleBtnActive]} onPress={() => setRole(r)}>
                      <MaterialCommunityIcons name={r === 'patient' ? 'account-heart' : 'doctor'} size={18} color={role === r ? C.teal : C.subtext} />
                      <Text style={[styles.roleBtnText, role === r && styles.roleBtnTextActive]}>{r === 'patient' ? 'Patient' : 'Doctor'}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {!isLogin && <InputField icon="account-outline" placeholder="Full Name" value={name} onChangeText={setName} error={errors.name} />}
              <InputField icon="email-outline" placeholder="Email Address" value={email} onChangeText={setEmail} keyboardType="email-address" error={errors.email} />
              <InputField icon="lock-outline" placeholder="Password" value={password} onChangeText={setPassword} secureTextEntry error={errors.password} />
              {!isLogin && <InputField icon="lock-check-outline" placeholder="Confirm Password" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry error={errors.confirmPassword} />}

              <TouchableOpacity
                style={[styles.submitBtn, loading && { opacity: 0.8 }]}
                onPress={handleSubmit}
                disabled={loading}
                activeOpacity={0.85}
              >
                <LinearGradient colors={['#00C4A0', '#009E80']} style={styles.submitGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                  {loading ? (
                    <ActivityIndicator color="#FFF" size="small" />
                  ) : (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <MaterialCommunityIcons name={isLogin ? 'login' : 'account-plus'} size={20} color="#FFF" />
                      <Text style={styles.submitText}>{isLogin ? 'Sign In' : 'Create Account'}</Text>
                    </View>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or continue with</Text>
                <View style={styles.dividerLine} />
              </View>

              <TouchableOpacity style={styles.guestBtn} onPress={handleGuest} disabled={loading}>
                <MaterialCommunityIcons name="account-outline" size={18} color={C.subtext} />
                <Text style={styles.guestText}>Continue as Guest</Text>
              </TouchableOpacity>
            </Animated.View>
          </View>

          <View style={styles.badgeRow}>
            {[{ icon: 'shield-check', label: 'HIPAA' }, { icon: 'star-circle', label: 'FDA Cleared' }, { icon: 'lock', label: 'Encrypted' }].map(({ icon, label }) => (
              <View key={label} style={styles.badge}>
                <MaterialCommunityIcons name={icon} size={12} color={C.teal} />
                <Text style={styles.badgeText}>{label}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  glowWrap: { ...StyleSheet.absoluteFillObject, alignItems: 'center', paddingTop: 60 },
  glowTeal: { width: 280, height: 280, borderRadius: 140, backgroundColor: '#00C4A0', opacity: 0.05, transform: [{ scaleX: 1.6 }] },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 60, paddingBottom: 40 },
  logoSection: { alignItems: 'center', marginBottom: 32 },
  logoBg: { width: 80, height: 80, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  logoRing: { width: 96, height: 96, borderRadius: 28, borderWidth: 1.5, borderColor: '#00C4A030', justifyContent: 'center', alignItems: 'center' },
  appName: { fontSize: 32, fontWeight: '900', color: C.text, marginTop: 16, letterSpacing: 0.5 },
  appNameAccent: { color: C.teal },
  tagline: { fontSize: 12, color: C.subtext, letterSpacing: 2, textTransform: 'uppercase', marginTop: 4 },
  card: { backgroundColor: C.surface, borderRadius: 24, borderWidth: 1, borderColor: C.cardBorder, padding: 24 },
  tabBar: { flexDirection: 'row', backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.cardBorder, padding: 4, position: 'relative', height: 48 },
  tabIndicator: { position: 'absolute', top: 4, width: '48%', height: 40, backgroundColor: C.tealDim, borderRadius: 10, borderWidth: 1, borderColor: C.tealBorder },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontSize: 14, fontWeight: '600', color: C.subtext },
  tabTextActive: { color: C.teal },
  roleRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  roleBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder },
  roleBtnActive: { borderColor: C.teal, backgroundColor: C.tealDim },
  roleBtnText: { fontSize: 14, fontWeight: '600', color: C.subtext },
  roleBtnTextActive: { color: C.teal },
  inputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.input, borderRadius: 14, borderWidth: 1.5, borderColor: C.inputBorder, paddingHorizontal: 14, height: 54 },
  inputWrapFocused: { borderColor: C.teal, backgroundColor: '#0A1A28' },
  inputWrapError: { borderColor: C.red },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, color: C.text, fontSize: 15 },
  eyeBtn: { padding: 4 },
  errorText: { color: C.red, fontSize: 12, marginTop: 4, marginLeft: 4 },
  submitBtn: { borderRadius: 14, overflow: 'hidden', marginTop: 8 },
  submitGradient: { height: 54, alignItems: 'center', justifyContent: 'center' },
  submitText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 18 },
  dividerLine: { flex: 1, height: 1, backgroundColor: C.cardBorder },
  dividerText: { color: C.subtext, fontSize: 12 },
  guestBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14, borderWidth: 1.5, borderColor: C.inputBorder, backgroundColor: C.card },
  guestText: { color: C.subtext, fontSize: 15, fontWeight: '600' },
  badgeRow: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 28 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.tealDim, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderWidth: 1, borderColor: C.tealBorder },
  badgeText: { fontSize: 11, color: C.teal, fontWeight: '600' },
});
