import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions, StatusBar } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

const SplashScreen = ({ onFinish }) => {
  const logoScale   = useRef(new Animated.Value(0)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const textY       = useRef(new Animated.Value(30)).current;
  const tagOpacity  = useRef(new Animated.Value(0)).current;
  const barWidth    = useRef(new Animated.Value(0)).current;
  const barOpacity  = useRef(new Animated.Value(0)).current;
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.spring(logoScale, { toValue: 1, tension: 60, friction: 7, useNativeDriver: true }),
        Animated.timing(logoOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(textOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.timing(textY, { toValue: 0, duration: 400, useNativeDriver: true }),
      ]),
      Animated.timing(tagOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.timing(barOpacity, { toValue: 1, duration: 200, useNativeDriver: false }),
      Animated.timing(barWidth, { toValue: width * 0.55, duration: 1200, useNativeDriver: false }),
    ]).start(() => { setTimeout(onFinish, 300); });

    setTimeout(() => {
      const animateDots = () => {
        Animated.stagger(200, [dot1, dot2, dot3].map(d =>
          Animated.sequence([
            Animated.timing(d, { toValue: 1, duration: 300, useNativeDriver: true }),
            Animated.timing(d, { toValue: 0.2, duration: 300, useNativeDriver: true }),
          ])
        )).start(() => animateDots());
      };
      animateDots();
    }, 1200);
  }, []);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#080C14" />
      <LinearGradient colors={['#001A14', '#050D1A', '#080C14']} style={styles.gradient}>
        <View style={styles.glowWrap}>
          <View style={styles.glow} />
        </View>

        <View style={styles.center}>
          <Animated.View style={[styles.logoWrap, { opacity: logoOpacity, transform: [{ scale: logoScale }] }]}>
            <LinearGradient colors={['#00C4A0', '#009E80']} style={styles.logoBg}>
              <MaterialCommunityIcons name="medical-bag" size={52} color="#FFF" />
            </LinearGradient>
            <View style={styles.logoRing} />
          </Animated.View>

          <Animated.View style={{ opacity: textOpacity, transform: [{ translateY: textY }], alignItems: 'center' }}>
            <Text style={styles.appName}>Vision</Text>
            <Text style={styles.appNameAccent}>Hear</Text>
          </Animated.View>

          <Animated.Text style={[styles.tagline, { opacity: tagOpacity }]}>
            Eye & Ear Imaging Diagnostics
          </Animated.Text>

          <Animated.View style={[styles.divider, { opacity: tagOpacity }]} />

          <Animated.View style={[styles.barWrap, { opacity: barOpacity }]}>
            <Animated.View style={[styles.barFill, { width: barWidth }]} />
          </Animated.View>

          <View style={styles.dotsRow}>
            {[dot1, dot2, dot3].map((d, i) => (
              <Animated.View key={i} style={[styles.dot, { opacity: d }]} />
            ))}
          </View>
        </View>

        <Animated.View style={[styles.bottomRow, { opacity: tagOpacity }]}>
          {[
            { icon: 'shield-check', label: 'HIPAA' },
            { icon: 'star-circle', label: 'FDA Cleared' },
            { icon: 'lock', label: 'Encrypted' },
          ].map(({ icon, label }) => (
            <View key={label} style={styles.badge}>
              <MaterialCommunityIcons name={icon} size={13} color="#00C4A0" />
              <Text style={styles.badgeText}>{label}</Text>
            </View>
          ))}
        </Animated.View>
      </LinearGradient>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#080C14' },
  gradient: { flex: 1 },
  glowWrap: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  glow: { width: 300, height: 300, borderRadius: 150, backgroundColor: '#00C4A0', opacity: 0.06, transform: [{ scaleX: 1.8 }] },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  logoWrap: { alignItems: 'center', justifyContent: 'center', marginBottom: 28 },
  logoBg: { width: 110, height: 110, borderRadius: 32, alignItems: 'center', justifyContent: 'center', elevation: 20 },
  logoRing: { position: 'absolute', width: 130, height: 130, borderRadius: 38, borderWidth: 1.5, borderColor: '#00C4A030' },
  appName: { fontSize: 46, fontWeight: '900', color: '#FFFFFF', letterSpacing: 1, textAlign: 'center' },
  appNameAccent: { fontSize: 46, fontWeight: '900', color: '#00C4A0', letterSpacing: 3, textAlign: 'center', marginTop: -6 },
  tagline: { fontSize: 13, color: '#8892A4', letterSpacing: 2, fontWeight: '500', marginTop: 12, textTransform: 'uppercase' },
  divider: { width: 40, height: 2, backgroundColor: '#00C4A0', borderRadius: 1, marginTop: 20, opacity: 0.6 },
  barWrap: { marginTop: 36, width: width * 0.55, height: 3, backgroundColor: '#1A2540', borderRadius: 2, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: '#00C4A0', borderRadius: 2 },
  dotsRow: { flexDirection: 'row', gap: 6, marginTop: 14 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#00C4A0' },
  bottomRow: { flexDirection: 'row', justifyContent: 'center', gap: 16, paddingBottom: 48 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#00C4A010', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: '#00C4A025' },
  badgeText: { fontSize: 11, color: '#00C4A0', fontWeight: '600' },
});

export default SplashScreen;