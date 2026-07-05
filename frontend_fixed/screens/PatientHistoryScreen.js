import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  StatusBar, Modal, RefreshControl, ActivityIndicator, Alert,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { historyAPI } from '../services/api';

const C = {
  bg: '#080C14', surface: '#0F1623', card: '#131B2A', cardBorder: '#1A2540',
  teal: '#00C4A0', amber: '#FFB547', green: '#10B981',
  yellow: '#F59E0B', red: '#EF4444', text: '#FFFFFF', subtext: '#8892A4',
};

const TypeBadge = ({ type }) => (
  <View style={[styles.typeBadge, { backgroundColor: type === 'eye' ? '#00C4A015' : '#FFB54715', borderColor: type === 'eye' ? '#00C4A040' : '#FFB54740' }]}>
    <MaterialCommunityIcons name={type === 'eye' ? 'eye-circle' : 'ear-hearing'} size={12} color={type === 'eye' ? C.teal : C.amber} />
    <Text style={[styles.typeBadgeText, { color: type === 'eye' ? C.teal : C.amber }]}>{type?.toUpperCase()}</Text>
  </View>
);

const ScanCard = ({ item, onPress }) => {
  const isNormal = item.primary_disease === 'Normal';
  return (
    <TouchableOpacity style={styles.scanCard} onPress={() => onPress(item)} activeOpacity={0.8}>
      <View style={styles.scanCardLeft}>
        <View style={[styles.scanIconWrap, { backgroundColor: isNormal ? '#10B98120' : '#EF444420' }]}>
          <MaterialCommunityIcons name={isNormal ? 'check-circle' : 'alert-circle'} size={20} color={isNormal ? C.green : C.red} />
        </View>
      </View>
      <View style={styles.scanCardBody}>
        <View style={styles.scanCardTop}>
          <Text style={styles.scanDisease}>{item.primary_disease}</Text>
          <TypeBadge type={item.scan_type} />
        </View>
        <Text style={styles.scanDate}>{item.scan_date ? new Date(item.scan_date).toLocaleDateString() : '–'}</Text>
        <View style={styles.scanConfRow}>
          <View style={styles.scanConfBar}>
            <View style={[styles.scanConfFill, { width: `${item.confidence || 0}%`, backgroundColor: item.scan_type === 'eye' ? C.teal : C.amber }]} />
          </View>
          <Text style={styles.scanConfPct}>{item.confidence?.toFixed(1)}%</Text>
        </View>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={18} color={C.subtext} />
    </TouchableOpacity>
  );
};

export default function PatientHistoryScreen() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all'); // all | eye | ear
  const [selected, setSelected] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);

  const fetchHistory = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const userData = await AsyncStorage.getItem('user_data');
      const user = userData ? JSON.parse(userData) : null;
      const userId = user?.id;
      const scanType = filter !== 'all' ? filter : undefined;
      const result = await historyAPI.getHistory(userId, scanType);
      if (result.success) setHistory(result.history);
    } catch (err) {
      // If API fails, show empty gracefully
      setHistory([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter]);

  useEffect(() => {
    setLoading(true);
    fetchHistory();
  }, [filter]);

  const openDetail = (item) => {
    setSelected(item);
    setModalVisible(true);
  };

  const renderEmpty = () => (
    <View style={styles.emptyState}>
      <MaterialCommunityIcons name="history" size={48} color={C.subtext} />
      <Text style={styles.emptyTitle}>No scans yet</Text>
      <Text style={styles.emptySub}>Your analysis history will appear here</Text>
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      <LinearGradient colors={['#0F1623', '#080C14']} style={styles.header}>
        <MaterialCommunityIcons name="history" size={24} color={C.teal} />
        <Text style={styles.headerTitle}>Scan History</Text>
      </LinearGradient>

      {/* Filter tabs */}
      <View style={styles.filterRow}>
        {['all', 'eye', 'ear'].map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterBtn, filter === f && styles.filterBtnActive]}
            onPress={() => setFilter(f)}
          >
            <Text style={[styles.filterBtnText, filter === f && styles.filterBtnTextActive]}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={C.teal} />
          <Text style={styles.loadingText}>Loading history…</Text>
        </View>
      ) : (
        <FlatList
          data={history}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => <ScanCard item={item} onPress={openDetail} />}
          ListEmptyComponent={renderEmpty}
          contentContainerStyle={{ padding: 16, gap: 10, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchHistory(true)} tintColor={C.teal} />}
        />
      )}

      {/* Detail modal */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalRoot}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Scan Detail</Text>
            <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.modalClose}>
              <MaterialCommunityIcons name="close" size={22} color={C.subtext} />
            </TouchableOpacity>
          </View>
          {selected && (
            <FlatList
              data={Object.entries(selected.all_predictions || {})}
              keyExtractor={([k]) => k}
              ListHeaderComponent={
                <View style={styles.modalBody}>
                  <TypeBadge type={selected.scan_type} />
                  <Text style={styles.modalDisease}>{selected.primary_disease}</Text>
                  <Text style={styles.modalDate}>{selected.scan_date ? new Date(selected.scan_date).toLocaleString() : '–'}</Text>

                  <View style={styles.modalConfRow}>
                    <Text style={styles.modalConfLabel}>Confidence</Text>
                    <Text style={styles.modalConfValue}>{selected.confidence?.toFixed(1)}%</Text>
                  </View>

                  {selected.severity && (
                    <View style={styles.modalRow}>
                      <Text style={styles.modalRowLabel}>Severity</Text>
                      <Text style={styles.modalRowValue}>{selected.severity}</Text>
                    </View>
                  )}

                  <Text style={[styles.modalConfLabel, { marginTop: 16 }]}>All Predictions</Text>
                </View>
              }
              renderItem={({ item: [cls, conf] }) => (
                <View style={[styles.predRow, { paddingHorizontal: 16 }]}>
                  <Text style={[styles.predName, cls === selected.primary_disease && { color: C.teal }]}>{cls}</Text>
                  <Text style={[styles.predConf, cls === selected.primary_disease && { color: C.teal }]}>{conf?.toFixed(1)}%</Text>
                </View>
              )}
            />
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 20, paddingTop: 24 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: C.text },
  filterRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 8, paddingTop: 4 },
  filterBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder },
  filterBtnActive: { backgroundColor: '#00C4A020', borderColor: '#00C4A050' },
  filterBtnText: { fontSize: 13, fontWeight: '600', color: C.subtext },
  filterBtnTextActive: { color: C.teal },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { color: C.subtext, fontSize: 14 },
  scanCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: C.cardBorder, gap: 12 },
  scanCardLeft: { alignItems: 'center' },
  scanIconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  scanCardBody: { flex: 1, gap: 4 },
  scanCardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  scanDisease: { fontSize: 14, fontWeight: '700', color: C.text },
  typeBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1 },
  typeBadgeText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  scanDate: { fontSize: 11, color: C.subtext },
  scanConfRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  scanConfBar: { flex: 1, height: 4, backgroundColor: '#1A2540', borderRadius: 2, overflow: 'hidden' },
  scanConfFill: { height: '100%', borderRadius: 2 },
  scanConfPct: { fontSize: 12, fontWeight: '700', color: C.subtext, width: 44, textAlign: 'right' },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingTop: 80 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: C.text },
  emptySub: { fontSize: 13, color: C.subtext },
  modalRoot: { flex: 1, backgroundColor: C.bg },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20, borderBottomWidth: 1, borderBottomColor: C.cardBorder },
  modalTitle: { fontSize: 18, fontWeight: '800', color: C.text },
  modalClose: { padding: 4 },
  modalBody: { padding: 16, gap: 8 },
  modalDisease: { fontSize: 24, fontWeight: '900', color: C.text, marginTop: 8 },
  modalDate: { fontSize: 12, color: C.subtext },
  modalConfRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: C.surface, borderRadius: 12, padding: 12, marginTop: 8, borderWidth: 1, borderColor: C.cardBorder },
  modalConfLabel: { fontSize: 12, color: C.subtext, fontWeight: '600' },
  modalConfValue: { fontSize: 20, fontWeight: '800', color: C.teal },
  modalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.cardBorder },
  modalRowLabel: { fontSize: 13, color: C.subtext },
  modalRowValue: { fontSize: 13, fontWeight: '700', color: C.text },
  predRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.cardBorder },
  predName: { fontSize: 14, color: C.text },
  predConf: { fontSize: 14, fontWeight: '700', color: C.subtext },
});
