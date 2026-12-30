import React, { useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { Theme } from '@/constants/Theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

const INK = '#33302D';
const HEIGHT = 64;
const PAD = 12; // the bar's side padding, where the first tab starts

/** Floating bottom bar: a white pill, with a dark drop that slides to the chosen tab. */
export function LiquidTabBar({ state, descriptors, emitter, navigateToTab, position }: any) {
  const insets = useSafeAreaInsets();
  // Tabs hidden with `href: null` are marked display: none
  const routes = state.routes.filter((r: any) => descriptors[r.key].options.tabBarItemStyle?.display !== 'none');
  const current = state.routes[state.index].key;
  const still = useReducedMotion();

  // Measured, to place the drop behind each tab's icon
  const [width, setWidth] = useState(0); // of one tab
  const [top, setTop] = useState(0);
  // `position` is the pager's page number, fractions included, so the drop follows a swipe
  const steps: number[] = routes.map((_: any, i: number) => i);
  const slide = position.interpolate({ inputRange: steps, outputRange: steps.map((i) => PAD + i * width + (width - 36) / 2) });
  const halves = Array.from({ length: routes.length * 2 - 1 }, (_, i) => i / 2);
  // Stretches like liquid half way between two tabs
  const stretch = position.interpolate({ inputRange: halves, outputRange: halves.map((h) => (still || Number.isInteger(h) ? 1 : 1.45)) });
  const squash = position.interpolate({ inputRange: halves, outputRange: halves.map((h) => (still || Number.isInteger(h) ? 1 : 0.8)) });

  return (
    <View style={[styles.bar, { bottom: insets.bottom > 0 ? insets.bottom + 8 : 20 }]}>
      {width > 0 && (
        <Animated.View pointerEvents="none" style={[styles.drop, { top, transform: [{ translateX: slide }, { scaleX: stretch }, { scaleY: squash }] }]} />
      )}
      {routes.map((route: any, i: number) => {
        const { options } = descriptors[route.key];
        const focused = route.key === current;
        // 1 while the drop is on this tab, fading as it leaves
        const on = position.interpolate({ inputRange: [i - 1, i, i + 1], outputRange: [0, 1, 0], extrapolate: 'clamp' });
        const pop = still ? 1 : on.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });
        return (
          <Pressable
            key={route.key}
            style={styles.tab}
            onLayout={i === 0 ? (e) => setWidth(e.nativeEvent.layout.width) : undefined}
            accessibilityRole="tab"
            accessibilityLabel={options.title ?? route.name}
            accessibilityState={{ selected: focused }}
            onPress={() => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (focused || event.defaultPrevented) return;
              Haptics.selectionAsync().catch(() => {});
              navigateToTab(route.key);
            }}
          >
            <Animated.View
              collapsable={false}
              style={[styles.circle, { transform: [{ scale: pop }] }]}
              onLayout={i === 0 ? (e) => setTop(e.nativeEvent.layout.y) : undefined}
            >
              <Animated.View style={{ opacity: Animated.subtract(1, on) }}>
                {options.tabBarIcon?.({ focused: false, color: '#6B655F', size: 22 })}
              </Animated.View>
              <Animated.View style={[styles.lit, { opacity: on }]}>
                {options.tabBarIcon?.({ focused: true, color: '#FFFFFF', size: 22 })}
              </Animated.View>
            </Animated.View>
            <Text style={[styles.label, focused && styles.labelOn]} numberOfLines={1}>{options.title ?? route.name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 20, right: 20, height: HEIGHT, borderRadius: HEIGHT / 2, overflow: Platform.OS === 'android' ? 'hidden' : 'visible', flexDirection: 'row', paddingHorizontal: PAD, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: INK, shadowColor: '#000000', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // overflow hidden + a background that is always set: without them Android can draw these square
  circle: { width: 36, height: 36, borderRadius: 18, overflow: 'hidden', backgroundColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: Theme.fontFamily.medium, fontSize: 11, color: '#6B655F', marginTop: 2 },
  labelOn: { fontFamily: Theme.fontFamily.bold, color: INK },
  drop: { position: 'absolute', left: 0, width: 36, height: 36, borderRadius: 18, backgroundColor: INK },
  lit: { position: 'absolute' },
});
