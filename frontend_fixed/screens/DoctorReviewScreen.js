import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  StatusBar, Modal, TextInput, Alert, ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { getPendingReports, getReviewedReports, submitReview, getDoctorStats } from '../services/telemedicineService';

const C = {
  bg: '#080C14',
  surface: '#0F1623',
  card: '#131B2A',
  cardBorder: '#1A2540',
  teal: '#00C4A0',
  tealDim: '#00C4A015',
  tealBorder: '#00C4A035',
  amber: '#FFB547',
  amberDim: '#FFB54715',
  green: '#10B981',
  greenDim: '#10B98115',
  red: '#EF4444',
  redDim: '#EF444415',
  blue: '#3B82F6',
  text: '#FFFFFF',
  subtext: '#8892A4',
};

const QUICK_RECS = [
  'Follow-up in 2 weeks',
  'Follow-up in 1 month',
  'Follow-up in 6 weeks',
  'Refer to specialist',
  'Medication prescribed',
  'Further tests needed',
  'No action required',
];

const verdictConfig = {
  confirm: { label: 'Confirm AI Results', icon: 'check-circle-outline', color: C.green, bg: C.greenDim },
  reject: { label: 'Reject / Override', icon: 'close-circle-outline', color: C.red, bg: C.redDim },
  inconclusive: { label: 'Inconclusive', icon: 'help-circle-outline', color: C.amber, bg: C.amberDim },
};

// ── Report List Card ──────────────────────────────────────────────────────────
const ReportCard = ({ report, onReview }) => {
  const isEye = report.scan_type === 'eye';
  const scan = report.scan;
  const diseases = scan?.all_predictions || {};

  return (
    <View style={styles.reportCard}>
      <View style={styles.reportCardHeader}>
        <View style={[styles.typeBadge, {
          backgroundColor: isEye ? C.tealDim : C.amberDim,
          borderColor: isEye ? C.tealBorder : C.amber + '35',
        }]}>
          <MaterialCommunityIcons
            name={isEye ? 'eye-outline' : 'ear-hearing'}
            size={14}
            color={isEye ? C.teal : C.amber}
          />
          <Text style={[styles.typeBadgeText, { color: isEye ? C.teal : C.amber }]}>
            {isEye ? 'Eye' : 'Ear'} Module
          </Text>
        </View>
        <View style={styles.pendingBadge}>
          <View style={styles.pendingDot} />
          <Text style={styles.pendingText}>Pending Review</Text>
        </View>
      </View>

      {/* Patient info */}
      <View style={styles.patientRow}>
        <View style={styles.patientAvatar}>
          <MaterialCommunityIcons name="account" size={22} color={C.teal} />
        </View>
        <View>
          <Text style={styles.patientName}>{report.patient?.name || 'Patient'}</Text>
          <Text style={styles.patientMeta}>ID: {report.patient?.id}</Text>
        </View>
      </View>

      {/* AI result */}
      {scan && (
        <View style={styles.aiResultRow}>
          <MaterialCommunityIcons name="robot-outline" size={14} color={C.blue} />
          <Text style={styles.aiResultText}>
            {scan.primary_disease} — {Math.round((scan.confidence || 0) * 100)}% confidence
            {scan.severity ? ` (${scan.severity})` : ''}
          </Text>
        </View>
      )}

      {/* Patient message */}
      {report.patient_message ? (
        <View style={styles.patientMessageBox}>
          <MaterialCommunityIcons name="message-text-outline" size={13} color={C.subtext} />
          <Text style={styles.patientMessageText}>{report.patient_message}</Text>
        </View>
      ) : null}

      <View style={styles.reportFooter}>
        <Text style={styles.reportDate}>
          <MaterialCommunityIcons name="calendar" size={12} color={C.subtext} />{' '}
          {report.created_at ? new Date(report.created_at).toLocaleDateString() : '—'}
        </Text>
        <TouchableOpacity style={styles.reviewBtn} onPress={() => onReview(report)}>
          <LinearGradient
            colors={['#00C4A0', '#009E80']}
            style={styles.reviewBtnGrad}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <MaterialCommunityIcons name="stethoscope" size={14} color="#FFF" />
            <Text style={styles.reviewBtnText}>Review</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// ── Main Screen ───────────────────────────────────────────────────────────────
export default function DoctorReviewScreen() {
  const [activeTab, setActiveTab] = useState('pending');
  const [pendingReports, setPendingReports] = useState([]);
  const [reviewedReports, setReviewedReports] = useState([]);
  const [stats, setStats] = useState({ pending: 0, reviewed: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Review modal
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);
  const [verdict, setVerdict] = useState('confirm');
  const [recommendation, setRecommendation] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [token, setToken] = useState(null);

  useEffect(() => {
    const init = async () => {
      const t = await AsyncStorage.getItem('auth_token');
      setToken(t);
      if (t) await loadAll(t);
    };
    init();
  }, []);

  useEffect(() => {
    if (token) {
      if (activeTab === 'pending') fetchPending(token);
      else fetchReviewed(token);
    }
  }, [activeTab]);

  const loadAll = async (t) => {
    setLoading(true);
    await Promise.all([fetchPending(t), fetchReviewed(t), fetchStats(t)]);
    setLoading(false);
  };

  const fetchPending = async (t) => {
    try {
      const data = await getPendingReports(t);
      setPendingReports(data.reports || []);
    } catch (e) {
      Alert.alert('Error', 'Could not load pending reports.');
    }
  };

  const fetchReviewed = async (t) => {
    try {
      const data = await getReviewedReports(t);
      setReviewedReports(data.reports || []);
    } catch (e) {
      Alert.alert('Error', 'Could not load reviewed reports.');
    }
  };

  const fetchStats = async (t) => {
    try {
      const data = await getDoctorStats(t);
      setStats(data.stats || { pending: 0, reviewed: 0, total: 0 });
    } catch (e) {
      console.log('Stats error:', e);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    if (token) await loadAll(token);
    setRefreshing(false);
  }, [token]);

  const handleReview = (report) => {
    setSelectedReport(report);
    setVerdict('confirm');
    setRecommendation('');
    setNotes('');
    setModalVisible(true);
  };

  const handleSubmitReview = async () => {
    if (!recommendation.trim()) {
      Alert.alert('Required', 'Please add a recommendation before submitting.');
      return;
    }
    setSubmitting(true);
    try {
      await submitReview(token, selectedReport.id, verdict, recommendation, notes);
      setModalVisible(false);
      Alert.alert(
        '✅ Review Submitted',
        `Report for ${selectedReport.patient?.name} has been reviewed.`
      );
      // Refresh both lists + stats
      if (token) await loadAll(token);
    } catch (e) {
      Alert.alert('Failed', e.message || 'Could not submit review. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      {/* Header */}
      <LinearGradient colors={['#0A1628', C.bg]} style={styles.header}>
        <Text style={styles.headerTitle}>Doctor Review</Text>
        <Text style={styles.headerSub}>Review & verify AI diagnostic reports</Text>

        {/* Stats — from API */}
        <View style={styles.statsRow}>
          {[
            { label: 'Pending', value: stats.pending, color: C.amber, icon: 'clock-outline' },
            { label: 'Reviewed', value: stats.reviewed, color: C.green, icon: 'check-circle-outline' },
            { label: 'Total', value: stats.total, color: C.teal, icon: 'file-document-outline' },
          ].map((s) => (
            <View key={s.label} style={[styles.statCard, { borderColor: s.color + '30' }]}>
              <MaterialCommunityIcons name={s.icon} size={18} color={s.color} />
              <Text style={[styles.statValue, { color: s.color }]}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>
      </LinearGradient>

      {/* Tabs */}
      <View style={styles.tabBar}>
        {[
          { key: 'pending', label: 'Pending', icon: 'clock-outline', count: stats.pending },
          { key: 'reviewed', label: 'Reviewed', icon: 'check-all', count: stats.reviewed },
        ].map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tab, activeTab === t.key && styles.tabActive]}
            onPress={() => setActiveTab(t.key)}
          >
            <MaterialCommunityIcons
              name={t.icon}
              size={16}
              color={activeTab === t.key ? C.teal : C.subtext}
            />
            <Text style={[styles.tabText, activeTab === t.key && styles.tabTextActive]}>
              {t.label}
            </Text>
            {t.count > 0 && (
              <View style={[styles.countBadge, {
                backgroundColor: activeTab === t.key ? C.teal : C.cardBorder,
              }]}>
                <Text style={styles.countText}>{t.count}</Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.teal} />}
      >
        {loading ? (
          <ActivityIndicator size="large" color={C.teal} style={{ marginTop: 40 }} />
        ) : (
          <>
            {/* Pending tab */}
            {activeTab === 'pending' && (
              pendingReports.length === 0 ? (
                <View style={styles.emptyWrap}>
                  <MaterialCommunityIcons name="check-circle-outline" size={56} color={C.green} />
                  <Text style={styles.emptyTitle}>All Caught Up!</Text>
                  <Text style={styles.emptyText}>No pending reports to review</Text>
                </View>
              ) : (
                pendingReports.map((r) => (
                  <ReportCard key={r.id} report={r} onReview={handleReview} />
                ))
              )
            )}

            {/* Reviewed tab */}
            {activeTab === 'reviewed' && (
              reviewedReports.length === 0 ? (
                <View style={styles.emptyWrap}>
                  <MaterialCommunityIcons name="file-document-outline" size={56} color={C.cardBorder} />
                  <Text style={styles.emptyText}>No reviewed reports yet</Text>
                </View>
              ) : (
                reviewedReports.map((r) => (
                  <View key={r.id} style={styles.reviewedCard}>
                    <View style={styles.reviewedHeader}>
                      <Text style={styles.reviewedPatient}>{r.patient?.name}</Text>
                      <View style={[styles.verdictBadge, {
                        backgroundColor:
                          r.doctor_verdict === 'confirm' ? C.greenDim
                          : r.doctor_verdict === 'reject' ? C.redDim
                          : C.amberDim,
                      }]}>
                        <Text style={[styles.verdictBadgeText, {
                          color:
                            r.doctor_verdict === 'confirm' ? C.green
                            : r.doctor_verdict === 'reject' ? C.red
                            : C.amber,
                        }]}>
                          {r.doctor_verdict === 'confirm' ? 'Verified'
                            : r.doctor_verdict === 'reject' ? 'Overridden'
                            : 'Inconclusive'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.reviewedType}>
                      {r.scan_type === 'eye' ? 'Eye' : 'Ear'} Module •{' '}
                      {r.reviewed_at ? new Date(r.reviewed_at).toLocaleDateString() : '—'}
                    </Text>
                    {r.scan && (
                      <Text style={styles.reviewedAI}>
                        AI: {r.scan.primary_disease} ({Math.round((r.scan.confidence || 0) * 100)}%)
                      </Text>
                    )}
                    <View style={styles.recBox}>
                      <MaterialCommunityIcons name="stethoscope" size={14} color={C.teal} />
                      <Text style={styles.recText}>{r.doctor_recommendation}</Text>
                    </View>
                    {r.doctor_notes ? (
                      <Text style={styles.reviewedNotes}>{r.doctor_notes}</Text>
                    ) : null}
                  </View>
                ))
              )
            )}
          </>
        )}
      </ScrollView>

      {/* ── Review Modal ── */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.overlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Review Report</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <MaterialCommunityIcons name="close" size={22} color={C.subtext} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {selectedReport && (
                <>
                  {/* Patient info */}
                  <View style={styles.modalPatientCard}>
                    <View style={styles.patientAvatarLg}>
                      <MaterialCommunityIcons name="account" size={28} color={C.teal} />
                    </View>
                    <View>
                      <Text style={styles.modalPatientName}>{selectedReport.patient?.name}</Text>
                      <Text style={styles.modalPatientMeta}>Patient ID: {selectedReport.patient?.id}</Text>
                      <Text style={styles.modalPatientMeta}>
                        {selectedReport.scan_type === 'eye' ? 'Eye' : 'Ear'} Module
                      </Text>
                    </View>
                  </View>

                  {/* AI findings */}
                  {selectedReport.scan && (
                    <>
                      <Text style={styles.sectionLabel}>AI Findings</Text>
                      <View style={[styles.findingRow, { backgroundColor: C.blue + '15' }]}>
                        <MaterialCommunityIcons name="robot-outline" size={16} color={C.blue} />
                        <Text style={[styles.findingName, { color: C.blue }]}>
                          {selectedReport.scan.primary_disease}
                        </Text>
                        <Text style={styles.findingConf}>
                          {Math.round((selectedReport.scan.confidence || 0) * 100)}%
                        </Text>
                        {selectedReport.scan.severity && (
                          <View style={styles.severityBadge}>
                            <Text style={styles.severityText}>{selectedReport.scan.severity}</Text>
                          </View>
                        )}
                      </View>

                      {/* All predictions */}
                      {Object.entries(selectedReport.scan.all_predictions || {}).map(([disease, conf]) => {
                        const pct = Math.round((conf || 0) * 100);
                        return (
                          <View key={disease} style={[styles.findingRow, {
                            backgroundColor: pct > 50 ? C.redDim : C.greenDim,
                          }]}>
                            <MaterialCommunityIcons
                              name={pct > 50 ? 'alert-circle' : 'check-circle'}
                              size={16}
                              color={pct > 50 ? C.red : C.green}
                            />
                            <Text style={[styles.findingName, { color: pct > 50 ? C.red : C.green }]}>
                              {disease}
                            </Text>
                            <Text style={styles.findingConf}>{pct}%</Text>
                          </View>
                        );
                      })}

                      {/* Heatmap indicator */}
                      {selectedReport.scan.heatmap_url && (
                        <View style={styles.heatmapNote}>
                          <MaterialCommunityIcons name="fire" size={14} color={C.amber} />
                          <Text style={styles.heatmapText}>Grad-CAM heatmap available for this scan</Text>
                        </View>
                      )}
                    </>
                  )}

                  {/* Patient message */}
                  {selectedReport.patient_message ? (
                    <>
                      <Text style={styles.sectionLabel}>Patient Note</Text>
                      <View style={styles.patientMsgBox}>
                        <MaterialCommunityIcons name="message-text-outline" size={14} color={C.subtext} />
                        <Text style={styles.patientMsgText}>{selectedReport.patient_message}</Text>
                      </View>
                    </>
                  ) : null}

                  {/* Verdict selector */}
                  <Text style={styles.sectionLabel}>Your Verdict</Text>
                  <View style={styles.verdictRow}>
                    {Object.entries(verdictConfig).map(([key, v]) => (
                      <TouchableOpacity
                        key={key}
                        style={[styles.verdictBtn, verdict === key && {
                          backgroundColor: v.bg,
                          borderColor: v.color,
                        }]}
                        onPress={() => setVerdict(key)}
                      >
                        <MaterialCommunityIcons
                          name={v.icon}
                          size={18}
                          color={verdict === key ? v.color : C.subtext}
                        />
                        <Text style={[styles.verdictBtnText, verdict === key && { color: v.color }]}>
                          {v.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {/* Quick recommendations */}
                  <Text style={styles.sectionLabel}>Recommendation</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                    <View style={styles.quickRow}>
                      {QUICK_RECS.map((q) => (
                        <TouchableOpacity
                          key={q}
                          style={[styles.quickChip, recommendation === q && styles.quickChipActive]}
                          onPress={() => setRecommendation(q)}
                        >
                          <Text style={[styles.quickChipText, recommendation === q && styles.quickChipTextActive]}>
                            {q}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </ScrollView>
                  <TextInput
                    style={styles.textInput}
                    placeholder="Or type custom recommendation..."
                    placeholderTextColor={C.subtext}
                    value={recommendation}
                    onChangeText={setRecommendation}
                    multiline
                    numberOfLines={2}
                  />

                  {/* Additional notes */}
                  <Text style={styles.sectionLabel}>Additional Notes (Optional)</Text>
                  <TextInput
                    style={[styles.textInput, { minHeight: 70 }]}
                    placeholder="Add clinical notes, observations..."
                    placeholderTextColor={C.subtext}
                    value={notes}
                    onChangeText={setNotes}
                    multiline
                    numberOfLines={3}
                  />

                  {/* Submit */}
                  <TouchableOpacity
                    style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
                    onPress={handleSubmitReview}
                    disabled={submitting}
                  >
                    <LinearGradient
                      colors={['#00C4A0', '#009E80']}
                      style={styles.submitGrad}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                    >
                      {submitting
                        ? <ActivityIndicator size="small" color="#FFF" />
                        : <MaterialCommunityIcons name="send-check" size={18} color="#FFF" />}
                      <Text style={styles.submitText}>
                        {submitting ? 'Submitting...' : 'Submit Review'}
                      </Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: { paddingTop: 52, paddingHorizontal: 20, paddingBottom: 20 },
  headerTitle: { fontSize: 26, fontWeight: '800', color: C.text },
  headerSub: { fontSize: 13, color: C.subtext, marginTop: 2, marginBottom: 16 },
  statsRow: { flexDirection: 'row', gap: 10 },
  statCard: { flex: 1, backgroundColor: C.card, borderRadius: 14, borderWidth: 1, padding: 12, alignItems: 'center', gap: 4 },
  statValue: { fontSize: 22, fontWeight: '900' },
  statLabel: { fontSize: 11, color: C.subtext, fontWeight: '600' },
  tabBar: { flexDirection: 'row', backgroundColor: C.surface, borderBottomWidth: 1, borderBottomColor: C.cardBorder },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 14 },
  tabActive: { borderBottomWidth: 2, borderBottomColor: C.teal },
  tabText: { fontSize: 14, fontWeight: '600', color: C.subtext },
  tabTextActive: { color: C.teal },
  countBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10 },
  countText: { fontSize: 11, color: '#FFF', fontWeight: '700' },
  reportCard: { backgroundColor: C.card, borderRadius: 18, borderWidth: 1, borderColor: C.cardBorder, padding: 16, marginBottom: 14 },
  reportCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  typeBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, borderWidth: 1 },
  typeBadgeText: { fontSize: 12, fontWeight: '700' },
  pendingBadge: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  pendingDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.amber },
  pendingText: { fontSize: 12, color: C.amber, fontWeight: '600' },
  patientRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  patientAvatar: { width: 44, height: 44, borderRadius: 14, backgroundColor: C.tealDim, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.tealBorder },
  patientName: { fontSize: 15, fontWeight: '700', color: C.text },
  patientMeta: { fontSize: 12, color: C.subtext, marginTop: 2 },
  aiResultRow: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.blue + '15', borderRadius: 8, padding: 8, marginBottom: 8 },
  aiResultText: { fontSize: 12, color: C.blue, fontWeight: '600', flex: 1 },
  patientMessageBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, backgroundColor: C.surface, borderRadius: 8, padding: 8, marginBottom: 8 },
  patientMessageText: { flex: 1, fontSize: 12, color: C.subtext },
  reportFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  reportDate: { fontSize: 12, color: C.subtext },
  reviewBtn: { borderRadius: 10, overflow: 'hidden' },
  reviewBtnGrad: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 14, paddingVertical: 8 },
  reviewBtnText: { fontSize: 13, fontWeight: '700', color: '#FFF' },
  reviewedCard: { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.cardBorder, padding: 14, marginBottom: 12 },
  reviewedHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  reviewedPatient: { fontSize: 15, fontWeight: '700', color: C.text },
  verdictBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  verdictBadgeText: { fontSize: 12, fontWeight: '700' },
  reviewedType: { fontSize: 12, color: C.subtext, marginBottom: 4 },
  reviewedAI: { fontSize: 12, color: C.blue, marginBottom: 8 },
  recBox: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.tealDim, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: C.tealBorder },
  recText: { flex: 1, fontSize: 13, color: C.teal },
  reviewedNotes: { fontSize: 12, color: C.subtext, marginTop: 6, fontStyle: 'italic' },
  emptyWrap: { alignItems: 'center', paddingVertical: 60, gap: 12 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: C.text },
  emptyText: { fontSize: 14, color: C.subtext },
  overlay: { flex: 1, backgroundColor: '#00000090', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: C.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderColor: C.cardBorder, padding: 24, maxHeight: '92%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: C.text },
  modalPatientCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: 14, padding: 14, marginBottom: 20, borderWidth: 1, borderColor: C.cardBorder },
  patientAvatarLg: { width: 52, height: 52, borderRadius: 16, backgroundColor: C.tealDim, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.tealBorder },
  modalPatientName: { fontSize: 16, fontWeight: '700', color: C.text },
  modalPatientMeta: { fontSize: 12, color: C.subtext, marginTop: 2 },
  sectionLabel: { fontSize: 12, color: C.subtext, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10, marginTop: 16 },
  findingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, padding: 10, marginBottom: 6 },
  findingName: { flex: 1, fontSize: 13, fontWeight: '600' },
  findingConf: { fontSize: 12, color: C.subtext },
  severityBadge: { backgroundColor: C.redDim, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  severityText: { fontSize: 10, color: C.red, fontWeight: '700' },
  heatmapNote: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.amber + '15', borderRadius: 8, padding: 8, marginBottom: 4 },
  heatmapText: { fontSize: 12, color: C.amber },
  patientMsgBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: C.card, borderRadius: 10, padding: 10, marginBottom: 4 },
  patientMsgText: { flex: 1, fontSize: 13, color: C.subtext },
  verdictRow: { gap: 8, marginBottom: 4 },
  verdictBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.card, borderRadius: 12, borderWidth: 1.5, borderColor: C.cardBorder, padding: 12 },
  verdictBtnText: { fontSize: 14, fontWeight: '600', color: C.subtext },
  quickRow: { flexDirection: 'row', gap: 8, paddingVertical: 4 },
  quickChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder },
  quickChipActive: { backgroundColor: C.tealDim, borderColor: C.teal },
  quickChipText: { fontSize: 12, color: C.subtext, fontWeight: '600' },
  quickChipTextActive: { color: C.teal },
  textInput: { backgroundColor: C.card, borderRadius: 14, borderWidth: 1.5, borderColor: C.cardBorder, color: C.text, padding: 14, fontSize: 14, textAlignVertical: 'top', minHeight: 50, marginBottom: 4 },
  submitBtn: { borderRadius: 14, overflow: 'hidden', marginTop: 20, marginBottom: 10 },
  submitGrad: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  submitText: { fontSize: 16, fontWeight: '700', color: '#FFF' },
});
