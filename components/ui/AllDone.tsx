import React, { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Theme } from '@/constants/Theme';

const COLOURS = ['#8A76F7', '#FF8450', '#F5B700', '#6BBA45', '#4FB3E8'];
const BITS = Array.from({ length: 14 }, (_, i) => i);

/** One piece of confetti flying out from the trophy. */
function Bit({ i, burst }: { i: number; burst: { value: number } }) {
  const angle = (i / BITS.length) * 2 * Math.PI;
  const reach = i % 2 ? 46 : 32;
  const style = useAnimatedStyle(() => ({
    opacity: burst.value === 0 ? 0 : 1 - burst.value,
    transform: [
      { translateX: Math.cos(angle) * reach * burst.value },
      { translateY: Math.sin(angle) * reach * burst.value },
      { rotate: `${burst.value * 180}deg` },
    ],
  }));
  return <Animated.View style={[styles.bit, { backgroundColor: COLOURS[i % COLOURS.length] }, style]} />;
}

/** Shown once every habit for today is ticked: the trophy pops and throws confetti. */
export function AllDone() {
  const still = useReducedMotion();
  const pop = useSharedValue(1);
  const burst = useSharedValue(0);

  // Replays each time the screen is entered
  useFocusEffect(
    useCallback(() => {
      if (still) return;
      pop.value = 0.3;
      pop.value = withSpring(1, { damping: 7, stiffness: 160 });
      burst.value = withSequence(withTiming(0, { duration: 0 }), withDelay(150, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) })));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }, [still, pop, burst])
  );

  const popped = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  return (
    <View style={styles.card} accessible accessibilityLabel="All habits done for today">
      <View style={styles.medal}>
        {BITS.map((i) => <Bit key={i} i={i} burst={burst} />)}
        <Animated.View style={[styles.circle, popped]}>
          <Ionicons name="trophy" size={24} color="#8B6518" />
        </Animated.View>
      </View>
      <Text style={styles.title}>All done today!</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 22, borderCurve: 'continuous', backgroundColor: '#FCE9AE' },
  medal: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  bit: { position: 'absolute', width: 7, height: 7, borderRadius: 2 },
  title: { fontFamily: Theme.fontFamily.bold, fontSize: 16, color: '#33302D' },
});
