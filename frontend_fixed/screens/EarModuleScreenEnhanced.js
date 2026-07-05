import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  StatusBar, Alert, Image, ActivityIndicator,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ImageUploadComponent from '../components/ImageUploadComponent';
import ImageClassificationService from '../services/ImageClassificationService';

const C = {
  bg: '#080C14', surface: '#0F1623', card: '#131B2A', cardBorder: '#1A2540',
  amber: '#FFB547', green: '#10B981', red: '#EF4444',
  text: '#FFFFFF', subtext: '#8892A4',
};

const EAR_CLASSES = ['Normal', 'Otitis Media', 'Ear Infection', 'Eardrum Damage'];

const DiseaseBar = ({ name, confidence, isDetected }) => (
  <View style={styles.diseaseBar}>
    <View style={styles.diseaseBarHeader}>
      <Text style={styles.diseaseName}>{name}</Text>
      <Text style={[styles.diseaseConf, { color: isDetected ? C.amber : C.subtext }]}>{confidence.toFixed(1)}%</Text>
    </View>
    <View style={styles.barBg}>
      <View style={[styles.barFill, { width: `${Math.min(confidence, 100)}%`, backgroundColor: isDetected ? C.amber : C.subtext }]} />
    </View>
  </View>
);

export default function EarModuleScreenEnhanced() {
  const [analysisResults, setAnalysisResults] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [processingStep, setProcessingStep] = useState('');
  const [heatmapBase64, setHeatmapBase64] = useState(null);
  const [error, setError] = useState(null);

  const STEPS = ['Validating image…', 'Preprocessing…', 'Running AI analysis…', 'Generating heatmap…', 'Saving results…'];

  const runAnalysis = async (imageUri) => {
    setProcessing(true);
    setAnalysisResults(null);
    setHeatmapBase64(null);
    setError(null);
    let si = 0;
    setProcessingStep(STEPS[0]);
    const interval = setInterval(() => {
      si++;
      if (si < STEPS.length) setProcessingStep(STEPS[si]);
    }, 800);

    try {
      const userData = await AsyncStorage.getItem('user_data');
      const user = userData ? JSON.parse(userData) : null;
      const result = await ImageClassificationService.processImage(imageUri, 'ear', user?.id);
      clearInterval(interval);

      if (result.success && result.data) {
        setProcessingStep('Done!');
        setAnalysisResults(result.data);
        if (result.data.heatmap_base64) setHeatmapBase64(result.data.heatmap_base64);
      } else if (result.validationError) {
        setError(result.error || 'Please upload a valid ear otoscope image.');
        Alert.alert('⚠️ Invalid Image', result.error || 'Please upload a valid ear/otoscope image for ear analysis.');
      } else {
        setError(result.error || 'Analysis failed.');
        Alert.alert('Analysis Failed', result.error || 'Could not analyse image. Please try again.');
      }
    } catch (err) {
      clearInterval(interval);
      const msg = err?.message || 'Unexpected error';
      setError(msg);
      Alert.alert('Error', msg);
    } finally {
      setProcessing(false);
    }
  };

  const reset = () => { setAnalysisResults(null); setHeatmapBase64(null); setError(null); };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        <LinearGradient colors={['#0F1623', '#080C14']} style={styles.header}>
          <View style={styles.headerIconWrap}>
            <MaterialCommunityIcons name="ear-hearing" size={28} color={C.amber} />
          </View>
          <View>
            <Text style={styles.headerTitle}>Ear Analysis</Text>
            <Text style={styles.headerSub}>Ear Disease Detection · AI Powered</Text>
          </View>
        </LinearGradient>

        {!processing && !analysisResults && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Upload Ear Otoscope Image</Text>
            <ImageUploadComponent moduleType="ear" onImageProcessed={runAnalysis} disabled={processing} />
            {error && (
              <View style={styles.errorCard}>
                <MaterialCommunityIcons name="alert-circle" size={18} color={C.red} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
          </View>
        )}

        {processing && (
          <View style={styles.processingCard}>
            <ActivityIndicator size="large" color={C.amber} />
            <Text style={[styles.processingStep, { color: C.amber }]}>{processingStep}</Text>
            <Text style={styles.processingNote}>Please keep the app open…</Text>
          </View>
        )}

        {analysisResults && !processing && (
          <View style={styles.section}>
            <View style={styles.resultCard}>
              <View style={styles.resultHeader}>
                <MaterialCommunityIcons
                  name={analysisResults.disease === 'Normal' ? 'check-circle' : 'alert-circle'}
                  size={28}
                  color={analysisResults.disease === 'Normal' ? C.green : C.red}
                />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.resultTitle}>{analysisResults.disease}</Text>
                  <Text style={styles.resultSub}>Primary Diagnosis</Text>
                </View>
                <Text style={[styles.confidenceBig, { color: C.amber }]}>{analysisResults.confidence?.toFixed(1)}%</Text>
              </View>
              <View style={styles.confBarBg}>
                <View style={[styles.confBarFill, { width: `${analysisResults.confidence}%`, backgroundColor: C.amber }]} />
              </View>
              <Text style={styles.confLabel}>Confidence Score</Text>
            </View>

            {analysisResults.all_predictions && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>All Predictions</Text>
                {EAR_CLASSES.map((cls) => (
                  <DiseaseBar key={cls} name={cls} confidence={analysisResults.all_predictions[cls] || 0} isDetected={cls === analysisResults.disease} />
                ))}
              </View>
            )}

            {heatmapBase64 && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>AI Heatmap (Grad-CAM)</Text>
                <Text style={styles.cardSub}>Highlighted regions show diagnostic focus areas</Text>
                <Image source={{ uri: heatmapBase64 }} style={styles.heatmapImage} resizeMode="contain" />
              </View>
            )}

            {analysisResults.scan_id && (
              <View style={styles.infoCard}>
                <MaterialCommunityIcons name="database-check" size={16} color={C.amber} />
                <Text style={[styles.infoText, { color: C.amber }]}>Scan saved · ID #{analysisResults.scan_id}</Text>
              </View>
            )}

            <TouchableOpacity style={[styles.newScanBtn, { borderColor: '#FFB54740', backgroundColor: '#FFB54710' }]} onPress={reset}>
              <MaterialCommunityIcons name="plus-circle" size={18} color={C.amber} />
              <Text style={[styles.newScanText, { color: C.amber }]}>New Scan</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 20, paddingTop: 24 },
  headerIconWrap: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#FFB54715', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#FFB54730' },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
  headerSub: { fontSize: 12, color: C.subtext, marginTop: 2 },
  section: { padding: 16, gap: 14 },
  sectionLabel: { fontSize: 13, color: C.subtext, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 4 },
  errorCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: '#EF444420', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#EF444440' },
  errorText: { flex: 1, color: C.red, fontSize: 13, lineHeight: 20 },
  processingCard: { margin: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface, borderRadius: 20, padding: 40, borderWidth: 1, borderColor: C.cardBorder, gap: 16 },
  processingStep: { fontSize: 16, fontWeight: '700' },
  processingNote: { fontSize: 12, color: C.subtext },
  resultCard: { backgroundColor: C.surface, borderRadius: 18, padding: 18, borderWidth: 1, borderColor: C.cardBorder },
  resultHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  resultTitle: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  resultSub: { fontSize: 12, color: C.subtext, marginTop: 2 },
  confidenceBig: { fontSize: 28, fontWeight: '900' },
  confBarBg: { height: 8, backgroundColor: '#1A2540', borderRadius: 4, overflow: 'hidden' },
  confBarFill: { height: '100%', borderRadius: 4 },
  confLabel: { fontSize: 11, color: C.subtext, marginTop: 6 },
  card: { backgroundColor: C.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: C.cardBorder, gap: 12 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  cardSub: { fontSize: 12, color: C.subtext },
  diseaseBar: { gap: 6 },
  diseaseBarHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  diseaseName: { fontSize: 13, color: '#FFFFFF', fontWeight: '500' },
  diseaseConf: { fontSize: 13, fontWeight: '700' },
  barBg: { height: 6, backgroundColor: '#1A2540', borderRadius: 3, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 3 },
  heatmapImage: { width: '100%', height: 220, borderRadius: 12, marginTop: 8 },
  infoCard: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFB54710', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#FFB54730' },
  infoText: { fontSize: 13, fontWeight: '500' },
  newScanBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 15, borderRadius: 14, borderWidth: 1.5 },
  newScanText: { fontSize: 15, fontWeight: '700' },
});
