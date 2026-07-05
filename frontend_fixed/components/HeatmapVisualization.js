import React, { useState } from 'react';
import { 
  View, 
  Text, 
  Image, 
  StyleSheet, 
  TouchableOpacity,
  Dimensions,
  Modal,
  ScrollView
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

const HeatmapVisualization = ({ 
  originalImage, 
  heatmapImage, 
  affectedRegions = [],
  color = '#00C4A0' 
}) => {
  const [viewMode, setViewMode] = useState('original'); // 'original', 'heatmap', 'overlay'
  const [fullscreen, setFullscreen] = useState(false);

  const ViewModeButton = ({ mode, icon, label }) => (
    <TouchableOpacity
      style={[
        styles.modeButton,
        viewMode === mode && styles.modeButtonActive
      ]}
      onPress={() => setViewMode(mode)}
    >
      <MaterialCommunityIcons 
        name={icon} 
        size={18} 
        color={viewMode === mode ? color : '#8892A4'} 
      />
      <Text style={[
        styles.modeButtonText,
        viewMode === mode && { color: color }
      ]}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <MaterialCommunityIcons name="eye-circle" size={22} color={color} />
          <Text style={styles.title}>AI Analysis Visualization</Text>
        </View>
        <TouchableOpacity 
          style={styles.infoButton}
          onPress={() => {}}
        >
          <MaterialCommunityIcons name="information" size={18} color="#8892A4" />
        </TouchableOpacity>
      </View>

      {/* View Mode Selector */}
      <View style={styles.modeSelector}>
        <ViewModeButton mode="original" icon="image" label="Original" />
        <ViewModeButton mode="heatmap" icon="fire" label="Heatmap" />
        <ViewModeButton mode="overlay" icon="layers" label="Overlay" />
      </View>

      {/* Image Display */}
      <TouchableOpacity 
        style={styles.imageContainer}
        onPress={() => setFullscreen(true)}
        activeOpacity={0.9}
      >
        <View style={styles.imageWrapper}>
          {viewMode === 'original' && (
            <Image 
              source={{ uri: originalImage }} 
              style={styles.image}
              resizeMode="contain"
            />
          )}
          
          {viewMode === 'heatmap' && heatmapImage && (
            <Image 
              source={{ uri: heatmapImage }} 
              style={styles.image}
              resizeMode="contain"
            />
          )}
          
          {viewMode === 'overlay' && (
            <>
              <Image 
                source={{ uri: originalImage }} 
                style={styles.image}
                resizeMode="contain"
              />
              {heatmapImage && (
                <Image 
                  source={{ uri: heatmapImage }} 
                  style={[styles.image, styles.overlayImage]}
                  resizeMode="contain"
                />
              )}
            </>
          )}

          {/* Fullscreen Icon */}
          <View style={styles.fullscreenIcon}>
            <MaterialCommunityIcons name="fullscreen" size={20} color="#FFF" />
          </View>
        </View>

        {/* Heatmap Legend */}
        {(viewMode === 'heatmap' || viewMode === 'overlay') && (
          <View style={styles.legend}>
            <Text style={styles.legendTitle}>Attention Level</Text>
            <LinearGradient
              colors={['#10B981', '#F59E0B', '#EF4444']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.legendGradient}
            />
            <View style={styles.legendLabels}>
              <Text style={styles.legendLabel}>Low</Text>
              <Text style={styles.legendLabel}>High</Text>
            </View>
          </View>
        )}
      </TouchableOpacity>

      {/* Affected Regions Info */}
      {affectedRegions.length > 0 && (
        <View style={styles.regionsCard}>
          <View style={styles.regionsHeader}>
            <MaterialCommunityIcons name="map-marker-radius" size={18} color={color} />
            <Text style={styles.regionsTitle}>Detected Abnormal Regions</Text>
          </View>
          
          {affectedRegions.map((region, index) => (
            <View key={index} style={styles.regionItem}>
              <View style={[styles.regionDot, { backgroundColor: color }]} />
              <View style={styles.regionInfo}>
                <Text style={styles.regionName}>{region.name}</Text>
                <Text style={styles.regionDetail}>
                  Confidence: {region.confidence}% • Location: {region.location}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Fullscreen Modal */}
      <Modal
        visible={fullscreen}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setFullscreen(false)}
      >
        <View style={styles.modalContainer}>
          <TouchableOpacity 
            style={styles.modalClose}
            onPress={() => setFullscreen(false)}
          >
            <MaterialCommunityIcons name="close" size={28} color="#FFF" />
          </TouchableOpacity>

          <ScrollView 
            contentContainerStyle={styles.modalScroll}
            maximumZoomScale={3}
            minimumZoomScale={1}
          >
            <Image 
              source={{ uri: viewMode === 'original' ? originalImage : heatmapImage }} 
              style={styles.modalImage}
              resizeMode="contain"
            />
          </ScrollView>

          <View style={styles.modalHint}>
            <MaterialCommunityIcons name="gesture-pinch" size={16} color="#8892A4" />
            <Text style={styles.modalHintText}>Pinch to zoom</Text>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  infoButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1E2A3A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modeSelector: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  modeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    backgroundColor: '#131B2A',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1A2540',
  },
  modeButtonActive: {
    backgroundColor: '#1A2540',
    borderColor: '#00C4A030',
  },
  modeButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8892A4',
  },
  imageContainer: {
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#131B2A',
    borderWidth: 1,
    borderColor: '#1A2540',
  },
  imageWrapper: {
    position: 'relative',
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#0A0F1A',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  overlayImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    opacity: 0.6,
  },
  fullscreenIcon: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#00000080',
    justifyContent: 'center',
    alignItems: 'center',
  },
  legend: {
    padding: 16,
    backgroundColor: '#0F1623',
  },
  legendTitle: {
    fontSize: 12,
    color: '#8892A4',
    marginBottom: 8,
    fontWeight: '600',
  },
  legendGradient: {
    height: 8,
    borderRadius: 4,
  },
  legendLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  legendLabel: {
    fontSize: 11,
    color: '#8892A4',
  },
  regionsCard: {
    marginTop: 16,
    padding: 16,
    backgroundColor: '#131B2A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1A2540',
  },
  regionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  regionsTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  regionItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginTop: 12,
  },
  regionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
  },
  regionInfo: {
    flex: 1,
  },
  regionName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  regionDetail: {
    fontSize: 12,
    color: '#8892A4',
    lineHeight: 18,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#000000F0',
  },
  modalClose: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#00000080',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalImage: {
    width: width,
    height: width,
  },
  modalHint: {
    position: 'absolute',
    bottom: 40,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#00000080',
    borderRadius: 20,
  },
  modalHintText: {
    fontSize: 12,
    color: '#8892A4',
  },
});

export default HeatmapVisualization;