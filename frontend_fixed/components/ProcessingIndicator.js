import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Modal,
  Dimensions,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

const { width, height } = Dimensions.get('window');

const C = {
  bg: '#080C14',
  surface: '#0F1623',
  card: '#131B2A',
  cardBorder: '#1A2540',
  teal: '#00C4A0',
  amber: '#FFB547',
  green: '#10B981',
  text: '#FFFFFF',
  subtext: '#8892A4',
};

const ProcessingIndicator = ({ 
  visible = false, 
  processingSteps = [],
  currentStep = 0,
  progress = 0,
  moduleType = 'eye' // 'eye' or 'ear'
}) => {
  const progressAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;

  // Default steps if not provided
  const defaultSteps = [
    { id: 1, name: 'Validating Image', icon: 'check-circle-outline' },
    { id: 2, name: 'Preprocessing', icon: 'image-filter-outline' },
    { id: 3, name: 'Removing Noise', icon: 'water-remove' },
    { id: 4, name: 'Enhancing Contrast', icon: 'brightness-7' },
    { id: 5, name: 'Running AI Analysis', icon: 'brain' },
    { id: 6, name: 'Generating Results', icon: 'chart-box-outline' },
  ];

  const stepsToUse = processingSteps.length > 0 ? processingSteps : defaultSteps;

  useEffect(() => {
    // Animate progress bar
    Animated.timing(progressAnim, {
      toValue: progress,
      duration: 500,
      useNativeDriver: false,
    }).start();
  }, [progress]);

  useEffect(() => {
    // Continuous rotation for loading spinner
    const spinAnimation = Animated.loop(
      Animated.timing(rotateAnim, {
        toValue: 1,
        duration: 2000,
        useNativeDriver: true,
      })
    );

    if (visible) {
      spinAnimation.start();
    } else {
      spinAnimation.stop();
    }

    return () => spinAnimation.stop();
  }, [visible]);

  const spin = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const getStepStatus = (stepIndex) => {
    if (stepIndex < currentStep) return 'completed';
    if (stepIndex === currentStep) return 'active';
    return 'pending';
  };

  const getStepIcon = (stepIndex, step) => {
    if (stepIndex < currentStep) return 'check-circle';
    if (stepIndex === currentStep) return 'loading';
    return 'circle-outline';
  };

  const getStepColor = (stepIndex) => {
    if (stepIndex < currentStep) return C.green;
    if (stepIndex === currentStep) return C.teal;
    return C.subtext;
  };

  const ProcessingStep = ({ step, index, status }) => (
    <View style={styles.stepContainer}>
      {/* Connecting Line */}
      {index > 0 && (
        <View
          style={[
            styles.stepLine,
            status === 'completed' && styles.stepLineCompleted,
          ]}
        />
      )}

      {/* Step Content */}
      <View style={styles.stepContent}>
        {/* Icon */}
        <View style={styles.stepIconWrapper}>
          {status === 'active' ? (
            <Animated.View
              style={{
                transform: [{ rotate: spin }],
              }}
            >
              <View style={styles.stepIconActive}>
                <MaterialCommunityIcons
                  name="loading"
                  size={24}
                  color={C.bg}
                />
              </View>
            </Animated.View>
          ) : (
            <View
              style={[
                styles.stepIcon,
                status === 'completed' && styles.stepIconCompleted,
              ]}
            >
              <MaterialCommunityIcons
                name={status === 'completed' ? 'check' : 'circle-outline'}
                size={20}
                color={status === 'completed' ? C.bg : getStepColor(index)}
              />
            </View>
          )}
        </View>

        {/* Step Text */}
        <View style={styles.stepTextWrapper}>
          <Text
            style={[
              styles.stepName,
              status === 'active' && styles.stepNameActive,
            ]}
          >
            {step.name}
          </Text>
          <Text style={styles.stepStatus}>
            {status === 'active'
              ? 'Processing...'
              : status === 'completed'
              ? 'Completed'
              : 'Pending'}
          </Text>
        </View>

        {/* Progress Indicator */}
        {status === 'active' && (
          <View style={styles.stepProgress}>
            <MaterialCommunityIcons name="clock-outline" size={14} color={C.amber} />
          </View>
        )}
      </View>
    </View>
  );

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <LinearGradient
              colors={['#1A2540', '#131B2A']}
              style={styles.headerGradient}
            >
              {/* Module Icon */}
              <View style={styles.moduleIconWrapper}>
                <LinearGradient
                  colors={
                    moduleType === 'eye'
                      ? ['#00C4A0', '#009E80']
                      : ['#FFB547', '#E09020']
                  }
                  style={styles.moduleIconBg}
                >
                  <MaterialCommunityIcons
                    name={moduleType === 'eye' ? 'eye-circle' : 'ear-hearing'}
                    size={28}
                    color="#FFF"
                  />
                </LinearGradient>
              </View>

              {/* Title */}
              <View style={styles.headerText}>
                <Text style={styles.headerTitle}>Analyzing Your Image</Text>
                <Text style={styles.headerSubtitle}>
                  AI is processing your {moduleType} image
                </Text>
              </View>
            </LinearGradient>
          </View>

          {/* Overall Progress Bar */}
          <View style={styles.progressSection}>
            <View style={styles.progressLabelRow}>
              <Text style={styles.progressLabel}>Overall Progress</Text>
              <Text style={styles.progressPercent}>{Math.round(progress)}%</Text>
            </View>

            <View style={styles.progressBar}>
              <Animated.View
                style={[
                  styles.progressFill,
                  {
                    width: progressAnim.interpolate({
                      inputRange: [0, 100],
                      outputRange: ['0%', '100%'],
                    }),
                  },
                ]}
              />
            </View>

            <Text style={styles.processingTime}>
              ⏱️ Estimated time: ~{Math.max(3, 10 - Math.floor(progress / 10))}s
            </Text>
          </View>

          {/* Processing Steps */}
          <View style={styles.stepsContainer}>
            <Text style={styles.stepsTitle}>Processing Steps</Text>

            <View style={styles.stepsList}>
              {stepsToUse.map((step, index) => (
                <ProcessingStep
                  key={step.id}
                  step={step}
                  index={index}
                  status={getStepStatus(index)}
                />
              ))}
            </View>
          </View>

          {/* Footer Tips */}
          <View style={styles.footer}>
            <View style={styles.tipItem}>
              <MaterialCommunityIcons name="information" size={14} color={C.teal} />
              <Text style={styles.tipText}>
                Please keep your device connected for accurate results
              </Text>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: '#00000080',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    width: width - 32,
    backgroundColor: C.bg,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  header: {
    borderBottomWidth: 1,
    borderBottomColor: C.cardBorder,
  },
  headerGradient: {
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  moduleIconWrapper: {
    marginRight: 4,
  },
  moduleIconBg: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerText: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: C.text,
    letterSpacing: 0.3,
  },
  headerSubtitle: {
    fontSize: 12,
    color: C.subtext,
    marginTop: 4,
  },
  progressSection: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.cardBorder,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressLabel: {
    fontSize: 13,
    color: C.subtext,
    fontWeight: '600',
  },
  progressPercent: {
    fontSize: 16,
    fontWeight: '700',
    color: C.teal,
    letterSpacing: 0.5,
  },
  progressBar: {
    height: 8,
    backgroundColor: C.card,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressFill: {
    height: '100%',
    backgroundColor: C.teal,
    borderRadius: 4,
  },
  processingTime: {
    fontSize: 12,
    color: C.subtext,
    fontStyle: 'italic',
  },
  stepsContainer: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    maxHeight: 320,
  },
  stepsTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: C.text,
    marginBottom: 12,
    letterSpacing: 0.3,
  },
  stepsList: {
    gap: 12,
  },
  stepContainer: {
    position: 'relative',
  },
  stepLine: {
    position: 'absolute',
    left: 19,
    top: -8,
    width: 2,
    height: 28,
    backgroundColor: C.subtext,
    opacity: 0.2,
  },
  stepLineCompleted: {
    backgroundColor: C.green,
    opacity: 0.5,
  },
  stepContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepIconWrapper: {
    marginRight: 4,
  },
  stepIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: C.subtext,
    opacity: 0.3,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepIconActive: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.teal,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepIconCompleted: {
    backgroundColor: C.green,
    borderColor: C.green,
    opacity: 1,
  },
  stepTextWrapper: {
    flex: 1,
  },
  stepName: {
    fontSize: 13,
    fontWeight: '600',
    color: C.subtext,
    opacity: 0.6,
    letterSpacing: 0.2,
  },
  stepNameActive: {
    color: C.teal,
    opacity: 1,
    fontWeight: '700',
  },
  stepStatus: {
    fontSize: 11,
    color: C.subtext,
    marginTop: 2,
    opacity: 0.5,
  },
  stepProgress: {
    paddingRight: 4,
  },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: C.surface,
    borderTopWidth: 1,
    borderTopColor: C.cardBorder,
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  tipText: {
    flex: 1,
    fontSize: 12,
    color: C.subtext,
    lineHeight: 18,
  },
});

export default ProcessingIndicator;