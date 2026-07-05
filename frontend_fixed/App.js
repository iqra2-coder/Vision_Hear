import React, { useState, useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import SplashScreen from './screens/SplashScreen';
import AuthScreen from './screens/AuthScreen';
import EyeModuleScreenEnhanced from './screens/EyeModuleScreenEnhanced';
import EarModuleScreenEnhanced from './screens/EarModuleScreenEnhanced';
import PatientHistoryScreen from './screens/PatientHistoryScreen';
import TelemedicineScreen from './screens/TelemedicineScreen';
import DoctorReviewScreen from './screens/DoctorReviewScreen';
import EnhancedSettingsScreen from './screens/EnhancedSettingsScreen';

const Tab = createBottomTabNavigator();

const C = {
  bg: '#080C14',
  surface: '#0F1623',
  teal: '#00C4A0',
  subtext: '#8892A4',
  border: '#1A2540',
};

// ── Doctor Tabs (only for role='doctor') ─────────────────────────────────────
function DoctorTabs({ currentUser, handleLogout }) {
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: C.surface,
          borderTopColor: C.border,
          borderTopWidth: 1,
          height: 56 + insets.bottom,
          paddingBottom: insets.bottom + 6,
          paddingTop: 6,
        },
        tabBarActiveTintColor: C.teal,
        tabBarInactiveTintColor: C.subtext,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tab.Screen
        name="Reviews"
        component={DoctorReviewScreen}
        options={{
          tabBarLabel: 'Reviews',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="stethoscope" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Settings"
        options={{
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="cog" size={size} color={color} />
          ),
        }}
      >
        {() => <EnhancedSettingsScreen user={currentUser} onLogout={handleLogout} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

// ── Patient Tabs ──────────────────────────────────────────────────────────────
function MainTabs({ currentUser, handleLogout }) {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: C.surface,
          borderTopColor: C.border,
          borderTopWidth: 1,
          height: 56 + insets.bottom,
          paddingBottom: insets.bottom + 6,
          paddingTop: 6,
        },
        tabBarActiveTintColor: C.teal,
        tabBarInactiveTintColor: C.subtext,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tab.Screen
        name="Eye"
        component={EyeModuleScreenEnhanced}
        options={{
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="eye-circle" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Ear"
        component={EarModuleScreenEnhanced}
        options={{
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="ear-hearing" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="History"
        component={PatientHistoryScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="history" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Tele"
        component={TelemedicineScreen}
        options={{
          tabBarLabel: 'Tele',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="video" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Settings"
        options={{
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="cog" size={size} color={color} />
          ),
        }}
      >
        {() => <EnhancedSettingsScreen user={currentUser} onLogout={handleLogout} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

export default function App() {
  const [appState, setAppState] = useState('splash');
  const [currentUser, setCurrentUser] = useState(null);

  const checkAuth = async () => {
    try {
      const token = await AsyncStorage.getItem('auth_token');
      const userData = await AsyncStorage.getItem('user_data');
      if (token && userData) {
        setCurrentUser(JSON.parse(userData));
        setAppState('main');
      } else {
        setAppState('auth');
      }
    } catch (_) {
      setAppState('auth');
    }
  };

  const handleSplashDone = () => {
    setAppState('loading');
    checkAuth();
  };

  const handleAuthSuccess = (user) => {
    setCurrentUser(user);
    setAppState('main');
  };

  const handleLogout = async () => {
    try {
      await AsyncStorage.multiRemove(['auth_token', 'user_data']);
    } catch (_) {}
    setCurrentUser(null);
    setAppState('auth');
  };

  if (appState === 'splash') {
    return (
      <SafeAreaProvider>
        <SplashScreen onFinish={handleSplashDone} />
      </SafeAreaProvider>
    );
  }

  if (appState === 'loading') {
    return (
      <SafeAreaProvider>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={C.teal} />
        </View>
      </SafeAreaProvider>
    );
  }

  if (appState === 'auth') {
    return (
      <SafeAreaProvider>
        <AuthScreen onAuthSuccess={handleAuthSuccess} />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        {currentUser?.role === 'doctor'
          ? <DoctorTabs currentUser={currentUser} handleLogout={handleLogout} />
          : <MainTabs currentUser={currentUser} handleLogout={handleLogout} />
        }
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: '#080C14',
    alignItems: 'center',
    justifyContent: 'center',
  },
});