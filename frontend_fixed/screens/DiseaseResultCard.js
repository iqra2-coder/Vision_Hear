import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

const DiseaseResultCard = ({ 
  diseaseName, 
  detected, 
  confidence, 
  severity = null,
  color = '#00C4A0' 
}) => {
  const getSeverityColor = (severity) => {
    if (!severity) return color;
    if (severity === 'Mild') return '#10B981';
    if (severity === 'Moderate') return '#F59E0B';
    if (severity === 'Severe') return '#EF4444';
    return color;
  };

  const severityColor = getSeverityColor(severity);

  return (
    <View style={styles.card}>
      <LinearGradient
        colors={detected ? [severityColor + '20', severityColor + '05'] : ['#1A2540', '#131B2A']}
        style={styles.gradient}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <MaterialCommunityIcons 
              name={detected ? "alert-circle" : "check-circle"} 
              size={24} 
              color={detected ? severityColor : '#4A5568'} 
            />
            <Text style={styles.diseaseName}>{diseaseName}</Text>
          </View>
          
          {/* Status Badge */}
          <View style={[
            styles.statusBadge, 
            { backgroundColor: detected ? severityColor + '20' : '#1E2A3A' }
          ]}>
            <Text style={[
              styles.statusText, 
              { color: detected ? severityColor : '#8892A4' }
            ]}>
              {detected ? 'DETECTED' : 'NOT DETECTED'}
            </Text>
          </View>
        </View>

        {/* Confidence Bar */}
        <View style={styles.confidenceSection}>
          <View style={styles.confidenceHeader}>
            <Text style={styles.confidenceLabel}>Confidence</Text>
            <Text style={[styles.confidenceValue, { color: severityColor }]}>
              {confidence}%
            </Text>
          </View>
          
          <View style={styles.progressBar}>
            <View style={styles.progressTrack}>
              <LinearGradient
                colors={[severityColor, severityColor + '80']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[styles.progressFill, { width: `${confidence}%` }]}
              />
            </View>
          </View>
        </View>

        {/* Severity (if applicable) */}
        {detected && severity && (
          <View style={styles.severitySection}>
            <View style={styles.severityRow}>
              <MaterialCommunityIcons 
                name="alert-octagon" 
                size={16} 
                color={severityColor} 
              />
              <Text style={styles.severityLabel}>Severity Level:</Text>
              <View style={[styles.severityBadge, { backgroundColor: severityColor + '20' }]}>
                <Text style={[styles.severityText, { color: severityColor }]}>
                  {severity.toUpperCase()}
                </Text>
              </View>
            </View>

            {/* Severity Scale */}
            <View style={styles.severityScale}>
              {['Mild', 'Moderate', 'Severe'].map((level, index) => (
                <View 
                  key={level} 
                  style={[
                    styles.scaleItem,
                    severity === level && styles.scaleItemActive
                  ]}
                >
                  <View style={[
                    styles.scaleDot,
                    { backgroundColor: getSeverityColor(level) },
                    severity === level && styles.scaleDotActive
                  ]} />
                  <Text style={[
                    styles.scaleLabel,
                    severity === level && { color: getSeverityColor(level) }
                  ]}>
                    {level}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Recommendation */}
        {detected && (
          <View style={styles.recommendation}>
            <MaterialCommunityIcons name="lightbulb-on" size={14} color="#FFB547" />
            <Text style={styles.recommendationText}>
              {severity === 'Severe' 
                ? 'Immediate medical consultation recommended'
                : severity === 'Moderate'
                ? 'Schedule appointment with specialist soon'
                : 'Regular monitoring advised'}
            </Text>
          </View>
        )}
      </LinearGradient>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    marginBottom: 12,
    borderRadius: 16,
    overflow: 'hidden',
  },
  gradient: {
    padding: 16,
    borderWidth: 1,
    borderColor: '#1A2540',
    borderRadius: 16,
  },
  header: {
    marginBottom: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  diseaseName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  confidenceSection: {
    marginBottom: 16,
  },
  confidenceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  confidenceLabel: {
    fontSize: 13,
    color: '#8892A4',
    fontWeight: '600',
  },
  confidenceValue: {
    fontSize: 16,
    fontWeight: '700',
  },
  progressBar: {
    marginTop: 6,
  },
  progressTrack: {
    height: 8,
    backgroundColor: '#1E2A3A',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  severitySection: {
    marginTop: 4,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#1E2A3A',
  },
  severityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  severityLabel: {
    fontSize: 13,
    color: '#8892A4',
    fontWeight: '600',
  },
  severityBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  severityText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  severityScale: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  scaleItem: {
    alignItems: 'center',
    opacity: 0.4,
  },
  scaleItemActive: {
    opacity: 1,
  },
  scaleDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginBottom: 6,
  },
  scaleDotActive: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  scaleLabel: {
    fontSize: 11,
    color: '#8892A4',
    fontWeight: '600',
  },
  recommendation: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 12,
    padding: 12,
    backgroundColor: '#FFB54710',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB54720',
  },
  recommendationText: {
    flex: 1,
    fontSize: 12,
    color: '#FFB547',
    lineHeight: 18,
  },
});

export default DiseaseResultCard;