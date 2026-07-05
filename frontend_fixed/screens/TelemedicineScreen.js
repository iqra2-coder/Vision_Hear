import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  StatusBar, Modal, Alert, Dimensions, TextInput,
  ActivityIndicator, RefreshControl,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { getDoctors, sendReport, getMyRequests } from '../services/telemedicineService';

const { width } = Dimensions.get('window');

const C = {
  bg: '#080C14',
  surface: '#0F1623',
  card: '#131B2A',
  cardBorder: '#1A2540',
  teal: '#00C4A0',
  tealDim: '#00C4A015',
  tealBorder: '#00C4A035',
  amber: '#FFB547',
  green: '#10B981',
  red: '#EF4444',
  blue: '#3B82F6',
  text: '#FFFFFF',
  subtext: '#8892A4',
};

// ── Doctor Card ───────────────────────────────────────────────────────────────
const DoctorCard = ({ doctor, onSendReport }) => {
  const color = doctor.color_type === 'teal' ? C.teal : C.amber;
  return (
    <View style={styles.doctorCard}>
      <View style={styles.doctorHeader}>
        <View style={[styles.avatar, { backgroundColor: color + '20', borderColor: color + '40' }]}>
          <MaterialCommunityIcons name={doctor.icon} size={26} color={color} />
        </View>
        <View style={{ flex: 1, marginLeft: 14 }}>
          <Text style={styles.doctorName}>{doctor.name}</Text>
          <Text style={[styles.doctorSpec, { color }]}>{doctor.specialty}</Text>
          <Text style={styles.doctorHosp}>
            <MaterialCommunityIcons name="hospital-building" size={12} color={C.subtext} />{' '}
            {doctor.hospital}
          </Text>
        </View>
        <View style={[styles.availBadge, {
          backgroundColor: doctor.is_available ? C.green + '20' : C.red + '20',
        }]}>
          <View style={[styles.availDot, {
            backgroundColor: doctor.is_available ? C.green : C.red,
          }]} />
          <Text style={[styles.availText, {
            color: doctor.is_available ? C.green : C.red,
          }]}>
            {doctor.is_available ? 'Online' : 'Offline'}
          </Text>
        </View>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statItem}>
          <MaterialCommunityIcons name="star" size={14} color={C.amber} />
          <Text style={styles.statText}>{doctor.rating}</Text>
          <Text style={styles.statSub}>({doctor.review_count})</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <MaterialCommunityIcons name="briefcase-outline" size={14} color={C.subtext} />
          <Text style={styles.statText}>{doctor.experience}</Text>
        </View>
      </View>

      <TouchableOpacity
        style={[styles.actionBtn, styles.actionBtnOutline]}
        onPress={() => onSendReport(doctor)}
      >
        <MaterialCommunityIcons name="file-send-outline" size={16} color={C.teal} />
        <Text style={[styles.actionBtnText, { color: C.teal }]}>Send Report</Text>
      </TouchableOpacity>
    </View>
  );
};

// ── Report Card (Sent Reports tab) ───────────────────────────────────────────
const ReportCard = ({ item }) => {
  const isEye = item.scan_type === 'eye';
  const typeColor = isEye ? C.teal : C.amber;
  const isReviewed = item.status === 'reviewed';
  const statusColor = isReviewed ? C.green : C.amber;

  return (
    <View style={styles.reportCard}>
      <View style={styles.reportHeader}>
        <View style={[styles.reportTypeBadge, { backgroundColor: typeColor + '20' }]}>
          <MaterialCommunityIcons
            name={isEye ? 'eye-outline' : 'ear-hearing'}
            size={16}
            color={typeColor}
          />
          <Text style={[styles.reportTypeText, { color: typeColor }]}>
            {isEye ? 'Eye' : 'Ear'} Module
          </Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: statusColor + '20' }]}>
          <Text style={[styles.statusText, { color: statusColor }]}>
            {isReviewed ? 'Reviewed' : 'Pending'}
          </Text>
        </View>
      </View>

      <Text style={styles.reportId}>Request #{item.id}</Text>
      <Text style={styles.reportDoctor}>
        <MaterialCommunityIcons name="doctor" size={13} color={C.subtext} />{' '}
        {item.doctor?.name || '—'}
      </Text>
      <Text style={styles.reportDate}>
        <MaterialCommunityIcons name="calendar" size={13} color={C.subtext} />{' '}
        {item.created_at ? new Date(item.created_at).toLocaleDateString() : '—'}
      </Text>

      {/* Scan result */}
      {item.scan && (
        <View style={styles.scanResultBox}>
          <MaterialCommunityIcons name="robot-outline" size={13} color={C.blue} />
          <Text style={styles.scanResultText}>
            AI: {item.scan.primary_disease} ({Math.round((item.scan.confidence || 0) * 100)}%)
          </Text>
        </View>
      )}

      {/* Doctor review */}
      {isReviewed && item.doctor_recommendation ? (
        <View style={styles.commentBox}>
          <MaterialCommunityIcons name="comment-text-outline" size={14} color={C.teal} />
          <View style={{ flex: 1 }}>
            <Text style={styles.verdictLabel}>
              {item.doctor_verdict === 'confirm'
                ? '✅ Confirmed'
                : item.doctor_verdict === 'reject'
                ? '❌ Overridden'
                : '⚠️ Inconclusive'}
            </Text>
            <Text style={styles.commentText}>{item.doctor_recommendation}</Text>
            {item.doctor_notes ? (
              <Text style={styles.commentNotes}>{item.doctor_notes}</Text>
            ) : null}
          </View>
        </View>
      ) : !isReviewed ? (
        <Text style={styles.pendingNote}>Awaiting doctor review...</Text>
      ) : null}
    </View>
  );
};

// ── Main Screen ───────────────────────────────────────────────────────────────
export default function TelemedicineScreen() {
  const [activeTab, setActiveTab] = useState('doctors');
  const [search, setSearch] = useState('');
  const [filterSpec, setFilterSpec] = useState('All');

  // Data from API
  const [doctors, setDoctors] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [requestStats, setRequestStats] = useState({ total: 0, pending_count: 0, reviewed_count: 0 });

  // Loading states
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Send modal state
  const [sendModalVisible, setSendModalVisible] = useState(false);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [scanType, setScanType] = useState('eye');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  // Auth
  const [token, setToken] = useState(null);
  const [latestScans, setLatestScans] = useState({ eye: null, ear: null });

  // ── Load token + fetch on mount ────────────────────────────────────────────
  useEffect(() => {
    const init = async () => {
      try {
        const t = await AsyncStorage.getItem('auth_token');
        setToken(t);
        await Promise.all([fetchDoctors(), t ? fetchLatestScans(t) : null]);
      } catch (e) {
        console.log('Init error:', e);
      }
    };
    init();
  }, []);

  useEffect(() => {
    if (activeTab === 'reports' && token) {
      fetchMyRequests(token);
    }
  }, [activeTab, token]);

  // ── API calls ──────────────────────────────────────────────────────────────
  const fetchDoctors = async () => {
    try {
      setLoadingDoctors(true);
      const data = await getDoctors();
      setDoctors(data.doctors || []);
    } catch (e) {
      Alert.alert('Error', 'Could not load doctors. Check server connection.');
    } finally {
      setLoadingDoctors(false);
    }
  };

  const fetchMyRequests = async (t) => {
    try {
      setLoadingRequests(true);
      const data = await getMyRequests(t);
      setMyRequests(data.requests || []);
      setRequestStats({
        total: data.total || 0,
        pending_count: data.pending_count || 0,
        reviewed_count: data.reviewed_count || 0,
      });
    } catch (e) {
      Alert.alert('Error', 'Could not load requests.');
    } finally {
      setLoadingRequests(false);
    }
  };

  /**
   * Fetch latest eye + ear scan IDs for this patient.
   * Used when sending report — we attach the most recent relevant scan.
   */
  const fetchLatestScans = async (t) => {
    try {
      const res = await fetch('http://localhost:8000/api/history/', {
        headers: { Authorization: `Bearer ${t}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      const history = data.history || [];
      const eyeScan = history.find((s) => s.scan_type === 'eye');
      const earScan = history.find((s) => s.scan_type === 'ear');
      setLatestScans({
        eye: eyeScan ? eyeScan.id : null,
        ear: earScan ? earScan.id : null,
      });
    } catch (e) {
      console.log('Could not fetch scans:', e);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchDoctors();
    if (token) {
      await fetchMyRequests(token);
      await fetchLatestScans(token);
    }
    setRefreshing(false);
  }, [token]);

  // ── Send report ────────────────────────────────────────────────────────────
  const handleSendReport = (doctor) => {
    if (!token) {
      Alert.alert('Login Required', 'Please log in to send reports.');
      return;
    }
    // Auto-select scan type based on doctor specialty
    if (doctor.specialty === 'Ophthalmologist') setScanType('eye');
    else if (doctor.specialty === 'ENT Specialist') setScanType('ear');
    setSelectedDoctor(doctor);
    setSendModalVisible(true);
  };

  const handleConfirmSend = async () => {
    const scanId = latestScans[scanType];
    if (!scanId) {
      Alert.alert(
        'No Scan Found',
        `You don't have a ${scanType === 'eye' ? 'Eye' : 'Ear'} scan yet. Please run an analysis first.`
      );
      return;
    }

    setSending(true);
    try {
      await sendReport(token, selectedDoctor.id, scanId, scanType, message);
      setSendModalVisible(false);
      setMessage('');
      Alert.alert(
        '✅ Report Sent',
        `Your ${scanType === 'eye' ? 'Eye' : 'Ear'} report has been sent to ${selectedDoctor.name}. You'll be notified once reviewed.`
      );
      // Refresh requests if user switches to reports tab
      fetchMyRequests(token);
    } catch (e) {
      Alert.alert('Failed', e.message || 'Could not send report. Try again.');
    } finally {
      setSending(false);
    }
  };

  // ── Filter doctors ─────────────────────────────────────────────────────────
  const filteredDoctors = doctors.filter((d) => {
    const matchSearch =
      d.name.toLowerCase().includes(search.toLowerCase()) ||
      d.specialty.toLowerCase().includes(search.toLowerCase());
    const matchSpec =
      filterSpec === 'All' ||
      (filterSpec === 'Eye' && d.specialty === 'Ophthalmologist') ||
      (filterSpec === 'Ear' && d.specialty === 'ENT Specialist');
    return matchSearch && matchSpec;
  });

  const availableCount = doctors.filter((d) => d.is_available).length;

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      {/* Header */}
      <LinearGradient colors={['#0A1628', C.bg]} style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.headerTitle}>Telemedicine</Text>
            <Text style={styles.headerSub}>Connect with specialists remotely</Text>
          </View>
        </View>

        {/* Stats strip — dynamic from API */}
        <View style={styles.statsStrip}>
          {[
            { icon: 'doctor', label: 'Specialists', value: String(doctors.length) },
            { icon: 'check-circle-outline', label: 'Available', value: String(availableCount) },
            { icon: 'file-document-outline', label: 'Reports Sent', value: String(requestStats.total) },
          ].map((s) => (
            <View key={s.label} style={styles.stripItem}>
              <MaterialCommunityIcons name={s.icon} size={18} color={C.teal} />
              <Text style={styles.stripValue}>{s.value}</Text>
              <Text style={styles.stripLabel}>{s.label}</Text>
            </View>
          ))}
        </View>
      </LinearGradient>

      {/* Tab bar */}
      <View style={styles.tabBar}>
        {[
          { key: 'doctors', icon: 'doctor', label: 'Doctors' },
          { key: 'reports', icon: 'file-send-outline', label: 'Sent Reports' },
        ].map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tab, activeTab === t.key && styles.tabActive]}
            onPress={() => setActiveTab(t.key)}
          >
            <MaterialCommunityIcons
              name={t.icon}
              size={18}
              color={activeTab === t.key ? C.teal : C.subtext}
            />
            <Text style={[styles.tabText, activeTab === t.key && styles.tabTextActive]}>
              {t.label}
            </Text>
            {t.key === 'reports' && requestStats.pending_count > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{requestStats.pending_count}</Text>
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

        {/* ── DOCTORS TAB ── */}
        {activeTab === 'doctors' && (
          <>
            <View style={styles.searchWrap}>
              <MaterialCommunityIcons name="magnify" size={20} color={C.subtext} style={{ marginRight: 8 }} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search doctors..."
                placeholderTextColor={C.subtext}
                value={search}
                onChangeText={setSearch}
              />
            </View>

            <View style={styles.chipRow}>
              {['All', 'Eye', 'Ear'].map((f) => (
                <TouchableOpacity
                  key={f}
                  style={[styles.chip, filterSpec === f && styles.chipActive]}
                  onPress={() => setFilterSpec(f)}
                >
                  <Text style={[styles.chipText, filterSpec === f && styles.chipTextActive]}>{f}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {loadingDoctors ? (
              <ActivityIndicator size="large" color={C.teal} style={{ marginTop: 40 }} />
            ) : filteredDoctors.length === 0 ? (
              <View style={styles.emptyWrap}>
                <MaterialCommunityIcons name="doctor" size={48} color={C.cardBorder} />
                <Text style={styles.emptyText}>No doctors found</Text>
              </View>
            ) : (
              filteredDoctors.map((doc) => (
                <DoctorCard key={doc.id} doctor={doc} onSendReport={handleSendReport} />
              ))
            )}
          </>
        )}

        {/* ── SENT REPORTS TAB ── */}
        {activeTab === 'reports' && (
          <>
            <Text style={styles.sectionTitle}>Reports Sent to Doctors</Text>
            {loadingRequests ? (
              <ActivityIndicator size="large" color={C.teal} style={{ marginTop: 40 }} />
            ) : myRequests.length === 0 ? (
              <View style={styles.emptyWrap}>
                <MaterialCommunityIcons name="file-send-outline" size={48} color={C.cardBorder} />
                <Text style={styles.emptyText}>No reports sent yet</Text>
                <Text style={styles.emptySubText}>Go to Doctors tab and send a report</Text>
              </View>
            ) : (
              myRequests.map((r) => <ReportCard key={r.id} item={r} />)
            )}
          </>
        )}
      </ScrollView>

      {/* ── Send Report Modal ── */}
      <Modal
        visible={sendModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setSendModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Send Report</Text>
              <TouchableOpacity onPress={() => setSendModalVisible(false)}>
                <MaterialCommunityIcons name="close" size={22} color={C.subtext} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Doctor info */}
              {selectedDoctor && (
                <View style={styles.modalDoctorRow}>
                  <View style={[styles.avatarSm, {
                    backgroundColor: (selectedDoctor.color_type === 'teal' ? C.teal : C.amber) + '20',
                  }]}>
                    <MaterialCommunityIcons
                      name={selectedDoctor.icon}
                      size={20}
                      color={selectedDoctor.color_type === 'teal' ? C.teal : C.amber}
                    />
                  </View>
                  <View>
                    <Text style={styles.modalDoctorName}>{selectedDoctor.name}</Text>
                    <Text style={styles.modalDoctorSpec}>{selectedDoctor.specialty}</Text>
                  </View>
                </View>
              )}

              {/* Report type */}
              <Text style={styles.modalLabel}>Select Report Type</Text>
              <View style={styles.reportTypeRow}>
                {['eye', 'ear'].map((t) => (
                  <TouchableOpacity
                    key={t}
                    style={[styles.reportTypeBtn, scanType === t && styles.reportTypeBtnActive]}
                    onPress={() => setScanType(t)}
                  >
                    <MaterialCommunityIcons
                      name={t === 'eye' ? 'eye-outline' : 'ear-hearing'}
                      size={18}
                      color={scanType === t ? C.teal : C.subtext}
                    />
                    <Text style={[styles.reportTypeBtnText, scanType === t && { color: C.teal }]}>
                      {t === 'eye' ? 'Eye' : 'Ear'} Analysis
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Scan availability indicator */}
              <View style={[styles.previewBox, {
                borderColor: latestScans[scanType] ? C.tealBorder : C.amber + '40',
                backgroundColor: latestScans[scanType] ? C.tealDim : C.amber + '10',
              }]}>
                <MaterialCommunityIcons
                  name={latestScans[scanType] ? 'file-check-outline' : 'file-alert-outline'}
                  size={16}
                  color={latestScans[scanType] ? C.teal : C.amber}
                />
                <Text style={[styles.previewText, {
                  color: latestScans[scanType] ? C.teal : C.amber,
                }]}>
                  {latestScans[scanType]
                    ? `Latest ${scanType === 'eye' ? 'Eye' : 'Ear'} scan will be attached (Scan #${latestScans[scanType]})`
                    : `No ${scanType === 'eye' ? 'Eye' : 'Ear'} scan found — run analysis first`}
                </Text>
              </View>

              {/* Message */}
              <Text style={styles.modalLabel}>Message (Optional)</Text>
              <TextInput
                style={styles.messageInput}
                placeholder="Add a note for the doctor..."
                placeholderTextColor={C.subtext}
                value={message}
                onChangeText={setMessage}
                multiline
                numberOfLines={3}
              />

              {/* Send button */}
              <TouchableOpacity
                style={[styles.sendBtn, (sending || !latestScans[scanType]) && { opacity: 0.5 }]}
                onPress={handleConfirmSend}
                disabled={sending || !latestScans[scanType]}
              >
                <LinearGradient
                  colors={['#00C4A0', '#009E80']}
                  style={styles.sendGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  {sending
                    ? <ActivityIndicator size="small" color="#FFF" />
                    : <MaterialCommunityIcons name="send" size={18} color="#FFF" />}
                  <Text style={styles.sendBtnText}>
                    {sending ? 'Sending...' : 'Send Report'}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: { paddingTop: 52, paddingHorizontal: 20, paddingBottom: 16 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  headerTitle: { fontSize: 26, fontWeight: '800', color: C.text },
  headerSub: { fontSize: 13, color: C.subtext, marginTop: 2 },
  statsStrip: { flexDirection: 'row', backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.cardBorder, padding: 14 },
  stripItem: { flex: 1, alignItems: 'center', gap: 4 },
  stripValue: { fontSize: 18, fontWeight: '800', color: C.text },
  stripLabel: { fontSize: 11, color: C.subtext },
  tabBar: { flexDirection: 'row', backgroundColor: C.surface, borderBottomWidth: 1, borderBottomColor: C.cardBorder },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 14 },
  tabActive: { borderBottomWidth: 2, borderBottomColor: C.teal },
  tabText: { fontSize: 14, fontWeight: '600', color: C.subtext },
  tabTextActive: { color: C.teal },
  badge: { backgroundColor: C.amber, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 },
  badgeText: { fontSize: 10, color: '#000', fontWeight: '800' },
  searchWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.cardBorder, paddingHorizontal: 14, height: 48, marginBottom: 12 },
  searchInput: { flex: 1, color: C.text, fontSize: 14 },
  chipRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  chip: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder },
  chipActive: { backgroundColor: C.tealDim, borderColor: C.teal },
  chipText: { fontSize: 13, color: C.subtext, fontWeight: '600' },
  chipTextActive: { color: C.teal },
  doctorCard: { backgroundColor: C.card, borderRadius: 18, borderWidth: 1, borderColor: C.cardBorder, padding: 16, marginBottom: 14 },
  doctorHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12 },
  avatar: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  doctorName: { fontSize: 15, fontWeight: '700', color: C.text },
  doctorSpec: { fontSize: 13, fontWeight: '600', marginTop: 2 },
  doctorHosp: { fontSize: 12, color: C.subtext, marginTop: 3 },
  availBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
  availDot: { width: 6, height: 6, borderRadius: 3 },
  availText: { fontSize: 11, fontWeight: '700' },
  statsRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderRadius: 10, padding: 10, marginBottom: 12 },
  statItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  statText: { fontSize: 13, color: C.text, fontWeight: '600' },
  statSub: { fontSize: 12, color: C.subtext },
  statDivider: { width: 1, height: 20, backgroundColor: C.cardBorder },
  actionBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11, borderRadius: 12 },
  actionBtnOutline: { borderWidth: 1.5, borderColor: C.teal, backgroundColor: C.tealDim },
  actionBtnText: { fontSize: 13, fontWeight: '700' },
  emptyWrap: { alignItems: 'center', paddingVertical: 48, gap: 12 },
  emptyText: { color: C.subtext, fontSize: 15 },
  emptySubText: { color: C.subtext, fontSize: 13, opacity: 0.6 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: C.text, marginBottom: 14 },
  reportCard: { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.cardBorder, padding: 16, marginBottom: 12 },
  reportHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  reportTypeBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  reportTypeText: { fontSize: 12, fontWeight: '700' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  statusText: { fontSize: 12, fontWeight: '700' },
  reportId: { fontSize: 12, color: C.subtext, marginBottom: 4 },
  reportDoctor: { fontSize: 13, color: C.text, fontWeight: '600', marginBottom: 3 },
  reportDate: { fontSize: 12, color: C.subtext, marginBottom: 8 },
  scanResultBox: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.blue + '15', borderRadius: 8, padding: 8, marginBottom: 8 },
  scanResultText: { fontSize: 12, color: C.blue, fontWeight: '600' },
  commentBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: C.tealDim, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: C.tealBorder },
  verdictLabel: { fontSize: 12, color: C.teal, fontWeight: '700', marginBottom: 3 },
  commentText: { flex: 1, fontSize: 13, color: C.text, lineHeight: 18 },
  commentNotes: { fontSize: 12, color: C.subtext, fontStyle: 'italic', marginTop: 4 },
  pendingNote: { fontSize: 12, color: C.amber, fontStyle: 'italic' },
  modalOverlay: { flex: 1, backgroundColor: '#00000090', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: C.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderColor: C.cardBorder, padding: 24, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: C.text },
  modalDoctorRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: 14, padding: 12, marginBottom: 20, borderWidth: 1, borderColor: C.cardBorder },
  avatarSm: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  modalDoctorName: { fontSize: 15, fontWeight: '700', color: C.text },
  modalDoctorSpec: { fontSize: 12, color: C.teal, marginTop: 2 },
  modalLabel: { fontSize: 13, color: C.subtext, fontWeight: '600', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.8 },
  reportTypeRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  reportTypeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 12, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.cardBorder },
  reportTypeBtnActive: { borderColor: C.teal, backgroundColor: C.tealDim },
  reportTypeBtnText: { fontSize: 13, fontWeight: '600', color: C.subtext },
  previewBox: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, padding: 12, marginBottom: 16, borderWidth: 1 },
  previewText: { flex: 1, fontSize: 13 },
  messageInput: { backgroundColor: C.card, borderRadius: 14, borderWidth: 1.5, borderColor: C.cardBorder, color: C.text, padding: 14, fontSize: 14, textAlignVertical: 'top', minHeight: 80, marginBottom: 16 },
  sendBtn: { borderRadius: 14, overflow: 'hidden' },
  sendGradient: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  sendBtnText: { fontSize: 16, fontWeight: '700', color: '#FFF' },
});
