import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  StatusBar, Dimensions, Alert, Image, ActivityIndicator,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ImageUploadComponent from '../components/ImageUploadComponent';
import ImageClassificationService from '../services/ImageClassificationService';

const { width } = Dimensions.get('window');

const C = {
  bg: '#080C14', surface: '#0F1623', card: '#131B2A', cardBorder: '#1A2540',
  teal: '#00C4A0', amber: '#FFB547', green: '#10B981',
  yellow: '#F59E0B', red: '#EF4444', text: '#FFFFFF', subtext: '#8892A4',
};

const EYE_CLASSES = ['Normal', 'Diabetic Retinopathy', 'Glaucoma', 'AMD'];

const getSeverityColor = (severity) => {
  if (!severity) return C.teal;
  const s = severity.toLowerCase();
  if (s === 'mild') return C.yellow;
  if (s === 'moderate') return C.amber;
  if (s === 'severe') return C.red;
  return C.teal;
};

const DiseaseBar = ({ name, confidence, isDetected }) => (
  <View style={styles.diseaseBar}>
    <View style={styles.diseaseBarHeader}>
      <Text style={styles.diseaseName}>{name}</Text>
      <Text style={[styles.diseaseConf, { color: isDetected ? C.teal : C.subtext }]}>
        {confidence.toFixed(1)}%
      </Text>
    </View>
    <View style={styles.barBg}>
      <View style={[styles.barFill, { width: `${Math.min(confidence, 100)}%`, backgroundColor: isDetected ? C.teal : C.subtext }]} />
    </View>
  </View>
);

export default function EyeModuleScreenEnhanced() {
  const [analysisResults, setAnalysisResults] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [processingStep, setProcessingStep] = useState('');
  const [heatmapBase64, setHeatmapBase64] = useState(null);
  const [error, setError] = useState(null);

  const STEPS = [
    'Validating image…',
    'Preprocessing…',
    'Running AI analysis…',
    'Generating heatmap…',
    'Saving results…',
  ];

  // Called directly when image is picked — no modal
  const handleImagePicked = (imageUri) => {
    runAnalysis(imageUri);
  };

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
      const userId = user?.id || null;

      const result = await ImageClassificationService.processImage(
        imageUri, 'eye', userId
      );
      clearInterval(interval);

      if (result.success && result.data) {
        setProcessingStep('Done!');
        setAnalysisResults(result.data);
        if (result.data.heatmap_base64) {
          setHeatmapBase64(result.data.heatmap_base64);
        }
      } else if (result.validationError) {
        setError(result.error || 'Please upload a valid retina image.');
        Alert.alert(
          '⚠️ Invalid Image',
          result.error || 'Please upload a valid retina/fundus image for eye analysis.',
          [{ text: 'OK' }]
        );
      } else {
        setError(result.error || 'Analysis failed. Check your connection and server.');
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

  const reset = () => {
    setAnalysisResults(null);
    setHeatmapBase64(null);
    setError(null);
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <LinearGradient colors={['#0F1623', '#080C14']} style={styles.header}>
          <View style={styles.headerIconWrap}>
            <MaterialCommunityIcons name="eye-circle" size={28} color={C.teal} />
          </View>
          <View>
            <Text style={styles.headerTitle}>Eye Analysis</Text>
            <Text style={styles.headerSub}>Retinal Disease Detection · AI Powered</Text>
          </View>
        </LinearGradient>

        {/* Upload Section */}
        {!processing && !analysisResults && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Upload Retina Image</Text>
            <ImageUploadComponent
              moduleType="eye"
              onImageProcessed={handleImagePicked}
              disabled={processing}
            />
            {error && (
              <View style={styles.errorCard}>
                <MaterialCommunityIcons name="alert-circle" size={18} color={C.red} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
          </View>
        )}

        {/* Processing */}
        {processing && (
          <View style={styles.processingCard}>
            <ActivityIndicator size="large" color={C.teal} />
            <Text style={styles.processingStep}>{processingStep}</Text>
            <Text style={styles.processingNote}>Please keep the app open…</Text>
          </View>
        )}

        {/* Results */}
        {analysisResults && !processing && (
          <View style={styles.section}>

            {/* Primary result */}
            <View style={styles.resultCard}>
              <View style={styles.resultHeader}>
                <MaterialCommunityIcons
                  name={analysisResults.disease === 'Normal' ? 'check-circle' : 'alert-circle'}
                  size={28}
                  color={analysisResults.disease === 'Normal' ? C.green : C.red}
                />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.resultTitle}>{analysisResults.disease}</Text>
                  {analysisResults.severity && (
                    <Text style={[styles.severityBadge, { color: getSeverityColor(analysisResults.severity) }]}>
                      {analysisResults.severity} Severity
                    </Text>
                  )}
                </View>
                <Text style={styles.confidenceBig}>{analysisResults.confidence?.toFixed(1)}%</Text>
              </View>
              <View style={styles.confBarBg}>
                <View style={[styles.confBarFill, { width: `${analysisResults.confidence}%` }]} />
              </View>
              <Text style={styles.confLabel}>Confidence Score</Text>
            </View>

            {/* All class probabilities */}
            {analysisResults.all_predictions && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>All Predictions</Text>
                {EYE_CLASSES.map((cls) => (
                  <DiseaseBar
                    key={cls}
                    name={cls}
                    confidence={analysisResults.all_predictions[cls] || 0}
                    isDetected={cls === analysisResults.disease}
                  />
                ))}
              </View>
            )}

            {/* Heatmap */}
            {heatmapBase64 && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>AI Heatmap (Grad-CAM)</Text>
                <Text style={styles.cardSub}>Highlighted regions show areas influencing the diagnosis</Text>
                <Image source={{ uri: heatmapBase64 }} style={styles.heatmapImage} resizeMode="contain" />
              </View>
            )}

            {/* Severity detail */}
            {analysisResults.severity && (
              <View style={[styles.card, { borderColor: getSeverityColor(analysisResults.severity) + '40' }]}>
                <Text style={styles.cardTitle}>Glaucoma Severity</Text>
                <View style={styles.severityRow}>
                  {['Mild', 'Moderate', 'Severe'].map((s) => (
                    <View
                      key={s}
                      style={[
                        styles.severityItem,
                        analysisResults.severity === s && { backgroundColor: getSeverityColor(s) + '20', borderColor: getSeverityColor(s) + '60' },
                      ]}
                    >
                      <Text style={[styles.severityItemText, analysisResults.severity === s && { color: getSeverityColor(s) }]}>{s}</Text>
                    </View>
                  ))}
                </View>
                {analysisResults.severity_confidence && (
                  <Text style={styles.cardSub}>Severity confidence: {analysisResults.severity_confidence.toFixed(1)}%</Text>
                )}
              </View>
            )}

            {/* Scan info */}
            {analysisResults.scan_id && (
              <View style={styles.infoCard}>
                <MaterialCommunityIcons name="database-check" size={16} color={C.teal} />
                <Text style={styles.infoText}>Scan saved · ID #{analysisResults.scan_id}</Text>
              </View>
            )}

            {/* New scan button */}
            <TouchableOpacity style={styles.newScanBtn} onPress={reset}>
              <MaterialCommunityIcons name="plus-circle" size={18} color={C.teal} />
              <Text style={styles.newScanText}>New Scan</Text>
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
  headerIconWrap: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#00C4A015', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#00C4A030' },
  headerTitle: { fontSize: 20, fontWeight: '800', color: C.text },
  headerSub: { fontSize: 12, color: C.subtext, marginTop: 2 },
  section: { padding: 16, gap: 14 },
  sectionLabel: { fontSize: 13, color: C.subtext, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 4 },
  errorCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: '#EF444420', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#EF444440' },
  errorText: { flex: 1, color: C.red, fontSize: 13, lineHeight: 20 },
  processingCard: { margin: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface, borderRadius: 20, padding: 40, borderWidth: 1, borderColor: C.cardBorder, gap: 16 },
  processingStep: { fontSize: 16, fontWeight: '700', color: C.teal },
  processingNote: { fontSize: 12, color: C.subtext },
  resultCard: { backgroundColor: C.surface, borderRadius: 18, padding: 18, borderWidth: 1, borderColor: C.cardBorder },
  resultHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  resultTitle: { fontSize: 18, fontWeight: '800', color: C.text },
  severityBadge: { fontSize: 13, fontWeight: '600', marginTop: 3 },
  confidenceBig: { fontSize: 28, fontWeight: '900', color: C.teal },
  confBarBg: { height: 8, backgroundColor: '#1A2540', borderRadius: 4, overflow: 'hidden' },
  confBarFill: { height: '100%', backgroundColor: C.teal, borderRadius: 4 },
  confLabel: { fontSize: 11, color: C.subtext, marginTop: 6 },
  card: { backgroundColor: C.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: C.cardBorder, gap: 12 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: C.text },
  cardSub: { fontSize: 12, color: C.subtext },
  diseaseBar: { gap: 6 },
  diseaseBarHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  diseaseName: { fontSize: 13, color: C.text, fontWeight: '500' },
  diseaseConf: { fontSize: 13, fontWeight: '700' },
  barBg: { height: 6, backgroundColor: '#1A2540', borderRadius: 3, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 3 },
  heatmapImage: { width: '100%', height: 220, borderRadius: 12, marginTop: 8 },
  severityRow: { flexDirection: 'row', gap: 10 },
  severityItem: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center', borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.card },
  severityItemText: { fontSize: 13, fontWeight: '600', color: C.subtext },
  infoCard: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#00C4A010', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#00C4A030' },
  infoText: { fontSize: 13, color: C.teal, fontWeight: '500' },
  newScanBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 15, borderRadius: 14, borderWidth: 1.5, borderColor: '#00C4A040', backgroundColor: '#00C4A010' },
  newScanText: { fontSize: 15, fontWeight: '700', color: C.teal },
});
