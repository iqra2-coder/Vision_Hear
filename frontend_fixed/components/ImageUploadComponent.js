/**
 * ImageUploadComponent
 * - Gallery & camera picker (NO cropping)
 * - Calls parent onImageProcessed(imageUri) immediately after pick
 */
import React, { useState } from 'react';
import {
  View, TouchableOpacity, Image, Text, StyleSheet,
  ActivityIndicator, Alert, Dimensions,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

const C = {
  bg: '#080C14', card: '#131B2A', cardBorder: '#1A2540',
  teal: '#00C4A0', tealDim: '#00C4A015', tealBorder: '#00C4A030',
  amber: '#FFB547', amberDim: '#FFB54715', amberBorder: '#FFB54730',
  text: '#FFFFFF', subtext: '#8892A4', muted: '#2A3548',
};

const ImageUploadComponent = ({ moduleType = 'eye', onImageProcessed, disabled = false }) => {
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(false);

  const accent     = moduleType === 'eye' ? C.teal  : C.amber;
  const accentDim  = moduleType === 'eye' ? C.tealDim  : C.amberDim;
  const accentBorder = moduleType === 'eye' ? C.tealBorder : C.amberBorder;

  const handlePick = async (fromCamera) => {
    try {
      let result;
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) { Alert.alert('Permission Denied', 'Camera access is required'); return; }
        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: false,   // NO cropping
          quality: 0.92,
        });
      } else {
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: false,   // NO cropping
          quality: 0.92,
        });
      }

      if (!result.canceled && result.assets?.length > 0) {
        const uri = result.assets[0].uri;
        setImage(uri);
        setLoading(true);
        try {
          onImageProcessed && await onImageProcessed(uri);
        } finally {
          setLoading(false);
        }
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to pick image. Please try again.');
    }
  };

  const reset = () => setImage(null);

  if (!image) {
    return (
      <View style={styles.uploadBox}>
        <View style={[styles.dropZone, { borderColor: accentBorder }]}>
          <View style={[styles.dropIconWrap, { backgroundColor: accentDim }]}>
            <MaterialCommunityIcons name="image-plus" size={36} color={accent} />
          </View>
          <Text style={styles.dropTitle}>Upload {moduleType === 'eye' ? 'Retina' : 'Ear'} Image</Text>
          <Text style={styles.dropSub}>JPEG, PNG — Max 10MB</Text>

          <View style={styles.dropDivider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>SELECT SOURCE</Text>
            <View style={styles.dividerLine} />
          </View>

          <View style={styles.btnRow}>
            <TouchableOpacity
              style={[styles.sourceBtn, { backgroundColor: accent }]}
              onPress={() => handlePick(false)}
              disabled={disabled}
            >
              <MaterialCommunityIcons name="image" size={20} color="#000" />
              <Text style={styles.sourceBtnText}>Gallery</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.sourceBtn, styles.sourceBtnOutline, { borderColor: accentBorder }]}
              onPress={() => handlePick(true)}
              disabled={disabled}
            >
              <MaterialCommunityIcons name="camera" size={20} color={accent} />
              <Text style={[styles.sourceBtnText, { color: accent }]}>Camera</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.infoRow}>
          {[{ icon: 'lock', label: 'HIPAA Secure' }, { icon: 'flash', label: 'AI Powered' }, { icon: 'shield-check', label: 'Validated' }].map(({ icon, label }) => (
            <View key={label} style={styles.infoItem}>
              <MaterialCommunityIcons name={icon} size={14} color={C.subtext} />
              <Text style={styles.infoLabel}>{label}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.uploadBox}>
      <View style={[styles.previewWrap, { borderColor: accentBorder }]}>
        <Image source={{ uri: image }} style={styles.previewImage} resizeMode="cover" />
        <View style={styles.previewOverlay}>
          <View style={[styles.previewBadge, { backgroundColor: accent }]}>
            <MaterialCommunityIcons name="image-check" size={12} color="#000" />
            <Text style={styles.previewBadgeText}>SELECTED</Text>
          </View>
        </View>
      </View>

      {loading && (
        <View style={styles.loadingCard}>
          <ActivityIndicator size="small" color={accent} />
          <Text style={[styles.loadingText, { color: accent }]}>Uploading & Analyzing…</Text>
        </View>
      )}

      {!loading && (
        <TouchableOpacity style={styles.changeBtn} onPress={reset}>
          <MaterialCommunityIcons name="swap-horizontal" size={16} color={C.subtext} />
          <Text style={styles.changeBtnText}>Choose Different Image</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  uploadBox: { width: '100%' },
  dropZone: { backgroundColor: '#0D1520', borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 18, padding: 28, alignItems: 'center' },
  dropIconWrap: { width: 72, height: 72, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  dropTitle: { fontSize: 17, fontWeight: '700', color: C.text, marginBottom: 4 },
  dropSub: { fontSize: 12, color: C.subtext },
  dropDivider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 20, width: '100%' },
  dividerLine: { flex: 1, height: 1, backgroundColor: C.muted },
  dividerText: { fontSize: 10, color: C.subtext, fontWeight: '700', letterSpacing: 1.5 },
  btnRow: { flexDirection: 'row', gap: 12, width: '100%' },
  sourceBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 12 },
  sourceBtnOutline: { backgroundColor: 'transparent', borderWidth: 1.5 },
  sourceBtnText: { fontSize: 14, fontWeight: '700', color: '#000' },
  infoRow: { flexDirection: 'row', justifyContent: 'center', gap: 20, marginTop: 14 },
  infoItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  infoLabel: { fontSize: 11, color: C.subtext, fontWeight: '500' },
  previewWrap: { borderRadius: 16, overflow: 'hidden', borderWidth: 1.5, marginBottom: 14, position: 'relative' },
  previewImage: { width: '100%', height: 220 },
  previewOverlay: { position: 'absolute', top: 10, right: 10 },
  previewBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  previewBadgeText: { fontSize: 10, fontWeight: '800', color: '#000', letterSpacing: 0.8 },
  loadingCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: C.card, borderRadius: 12, paddingVertical: 16, marginBottom: 14, borderWidth: 1, borderColor: C.cardBorder },
  loadingText: { fontSize: 14, fontWeight: '600' },
  changeBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.cardBorder },
  changeBtnText: { fontSize: 13, color: C.subtext, fontWeight: '500' },
});

export default ImageUploadComponent;
