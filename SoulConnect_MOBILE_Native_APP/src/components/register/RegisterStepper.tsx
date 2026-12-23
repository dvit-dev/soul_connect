import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {colors} from '../../theme/colors';

interface RegisterStepperProps {
  step: 1 | 2;
  onSelectStep?: (step: 1 | 2) => void;
}

/** Shared interactive 2-step indicator for the Registration flow. */
export function RegisterStepper({step, onSelectStep}: RegisterStepperProps) {
  const stepOneDone = step === 2;
  const stepTwoActive = step === 2;

  return (
    <View style={styles.steps}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{selected: step === 1}}
        onPress={() => onSelectStep?.(1)}
        style={styles.stepItem}>
        <View style={[styles.stepDot, stepOneDone ? styles.stepDone : styles.stepCurrent]}>
          <Text style={styles.stepDotText}>{stepOneDone ? '✓' : '1'}</Text>
        </View>
        <Text style={stepOneDone ? styles.stepDoneLabel : styles.stepCurrentLabel}>
          Profile details
        </Text>
      </Pressable>

      <View style={[styles.stepLine, stepTwoActive && styles.stepLineActive]} />

      <Pressable
        accessibilityRole="button"
        accessibilityState={{selected: stepTwoActive}}
        onPress={() => onSelectStep?.(2)}
        style={styles.stepItem}>
        <View style={[styles.stepDot, stepTwoActive ? styles.stepCurrent : styles.stepIdle]}>
          <Text style={stepTwoActive ? styles.stepDotText : styles.stepIdleText}>2</Text>
        </View>
        <Text style={stepTwoActive ? styles.stepCurrentLabel : styles.stepIdleLabel}>
          Plans and verification
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  steps: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    marginTop: 18,
    marginBottom: 16,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  stepDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCurrent: {backgroundColor: colors.rose},
  stepDone: {backgroundColor: colors.sage},
  stepIdle: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  stepDotText: {color: colors.white, fontWeight: '800', fontSize: 12},
  stepIdleText: {color: 'rgba(255,255,255,0.45)', fontWeight: '800', fontSize: 12},
  stepCurrentLabel: {
    color: colors.rose,
    fontSize: 11,
    fontWeight: '800',
    marginLeft: 8,
    textTransform: 'uppercase',
  },
  stepDoneLabel: {
    color: colors.sage,
    fontSize: 11,
    fontWeight: '800',
    marginLeft: 8,
    textTransform: 'uppercase',
  },
  stepIdleLabel: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 8,
    textTransform: 'uppercase',
  },
  stepLine: {
    width: 28,
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.14)',
    marginHorizontal: 8,
  },
  stepLineActive: {
    backgroundColor: colors.sage,
  },
});
