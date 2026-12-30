import React, { useCallback, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import Animated, { useReducedMotion, Keyframe } from 'react-native-reanimated';
import { useFocusEffect } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { Theme } from '@/constants/Theme';
import { PressScale } from '@/components/ui/PressScale';
import { useLanguage } from '@/context/LanguageContext';

export type DialMoodId = 'heavy' | 'low' | 'calm' | 'good';

// Left to right on the arc. `soft` at rest, `deep` once picked.
export const SEGMENTS: { id: DialMoodId; soft: string; deep: string; mouth: string }[] = [
  { id: 'heavy', soft: '#C8C0FB', deep: '#9787F0', mouth: 'M13 29q7-7 14 0' },
  { id: 'low', soft: '#FDC3A6', deep: '#F7946A', mouth: 'M14 28q6-4 12 0' },
  { id: 'calm', soft: '#FCDF84', deep: '#EFBD2A', mouth: 'M14 27h12' },
  { id: 'good', soft: '#BFE2A8', deep: '#7BB75D', mouth: 'M13 25q7 8 14 0' },
];

const INK = '#1F2A24';
const WIDTH = 300;
const CX = WIDTH / 2;
const CY = 160;
const OUTER = 136; // + LIFT + stroke must stay within WIDTH / 2
const INNER = 80;
const LIFT = 9; // how far the picked segment stands out
const GAP = 2.5; // degrees between segments

const point = (radius: number, degrees: number) => {
  const a = (degrees * Math.PI) / 180;
  return [CX + radius * Math.cos(a), CY + radius * Math.sin(a)];
};

/** Which quarter of the arc a finger is over, measured from the dial's top left. */
const segmentAt = (x: number, y: number) => {
  const degrees = (Math.atan2(Math.min(y - CY, 0), x - CX) * 180) / Math.PI + 180; // 0 = far left, 180 = far right
  return Math.min(3, Math.floor(degrees / 45));
};

const segmentPath = (i: number, outer: number) => {
  const from = 180 + i * 45 + GAP;
  const to = 180 + (i + 1) * 45 - GAP;
  return `M${point(outer, from)} A${outer} ${outer} 0 0 1 ${point(outer, to)} L${point(INNER, to)} A${INNER} ${INNER} 0 0 0 ${point(INNER, from)} Z`;
};

/** A soft blob with a face, like the companions. */
export function Face({ size, mouth, fill = 'none' }: { size: number; mouth: string; fill?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Path d="M20 1C32 1 39 9 39 21S32 39 20 39 1 33 1 21 8 1 20 1Z" fill={fill} />
      <Path d={`M14 17v3M26 17v3 ${mouth}`} stroke={INK} strokeWidth={2.6} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

const settle = new Keyframe({ 0: { transform: [{ scale: 0.94 }] }, 100: { transform: [{ scale: 1 }] } }).duration(220);

interface MoodDialProps {
  moods: { id: DialMoodId; title: string; sub: string }[];
  selected: string | null;
  onSelect: (id: DialMoodId) => void;
}

export function MoodDial({ moods, selected, onSelect }: MoodDialProps) {
  const current = SEGMENTS.find((s) => s.id === selected);
  const info = moods.find((m) => m.id === selected);
  const { t } = useLanguage();

  // Each time the screen is entered the segments open like a hand fan. 0 = stacked on the left, 1 = open.
  const still = useReducedMotion();
  const [fan, setFan] = useState(still ? 1 : 0);
  useFocusEffect(
    useCallback(() => {
      if (still) return;
      let frame = 0;
      let start = 0;
      const step = (now: number) => {
        start = start || now;
        const x = Math.min(1, (now - start) / 900);
        setFan(1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2); // ease out with a small overshoot
        if (x < 1) frame = requestAnimationFrame(step);
      };
      setFan(0);
      frame = requestAnimationFrame(step);
      return () => cancelAnimationFrame(frame);
    }, [still])
  );
  const faces = Math.max(0, Math.min(1, (fan - 0.6) / 0.4)); // faces appear once mostly open

  const pick = (id: DialMoodId) => {
    Haptics.selectionAsync().catch(() => {});
    onSelect(id);
  };

  // Sliding a finger along the arc picks too. Refs, because the responder is created only once.
  const dial = useRef<React.ComponentRef<typeof View>>(null);
  const origin = useRef({ x: 0, y: 0 });
  const latest = useRef({ selected, pick });
  latest.current = { selected, pick };
  const slide = useRef(
    PanResponder.create({
      // Only sideways drags, so the page still scrolls up and down over the dial
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: () => dial.current?.measureInWindow((x, y) => { origin.current = { x, y }; }),
      onPanResponderMove: (_, g) => {
        const id = SEGMENTS[segmentAt(g.moveX - origin.current.x, g.moveY - origin.current.y)].id;
        if (id === latest.current.selected) return;
        latest.current.selected = id;
        latest.current.pick(id);
      },
      onPanResponderTerminationRequest: () => false,
    })
  ).current;

  return (
    <View style={styles.root}>
      <View ref={dial} style={styles.dial} {...slide.panHandlers}>
        <Svg width={WIDTH} height={CY + 8} style={{ overflow: 'visible' }}>
          {SEGMENTS.map((s, i) => {
            const picked = s.id === selected;
            const fill = picked ? s.deep : s.soft;
            // The wide same-colour stroke is what rounds the corners
            return <Path key={s.id} transform={`rotate(${-i * 45 * (1 - fan)} ${CX} ${CY})`} d={segmentPath(i, picked ? OUTER + LIFT : OUTER)} fill={fill} stroke={fill} strokeWidth={8} strokeLinejoin="round" />;
          })}
        </Svg>

        {SEGMENTS.map((s, i) => {
          const [x, y] = point((OUTER + INNER) / 2, 202.5 + i * 45);
          const mood = moods.find((m) => m.id === s.id);
          return (
            <PressScale
              key={s.id}
              style={[styles.hit, { left: x - 29, top: y - 29, opacity: faces }]}
              onPress={() => pick(s.id)}
              accessibilityRole="button"
              accessibilityLabel={`${mood?.title}: ${mood?.sub}`}
              accessibilityState={{ selected: selected === s.id }}
            >
              <Face size={30} mouth={s.mouth} />
              <Text style={styles.hitLabel} numberOfLines={1}>{mood?.title}</Text>
            </PressScale>
          );
        })}

        {/* Settles gently each time the pick changes */}
        <Animated.View key={selected ?? 'none'} entering={settle} pointerEvents="none" style={styles.centre}>
          <Face size={72} mouth={current?.mouth ?? 'M14 27h12'} fill={current?.deep ?? '#D5ECC6'} />
        </Animated.View>
      </View>

      {/* Fixed height so the card does not jump when the label appears. */}
      <View style={styles.label}>
        {info ? (
          <>
            <Text style={styles.title}>{info.title}</Text>
            <Text style={styles.sub}>{info.sub}</Text>
          </>
        ) : (
          <Text style={styles.sub}>{t('home.moodHint')}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', marginTop: Theme.spacing.md },
  // userSelect stops the web preview highlighting text while dragging
  dial: { width: WIDTH, height: CY + 8, userSelect: 'none' },
  hit: { position: 'absolute', width: 58, height: 58, alignItems: 'center', justifyContent: 'center' },
  hitLabel: { fontFamily: Theme.fontFamily.bold, fontSize: 11, color: INK },
  centre: { position: 'absolute', left: CX - 36, top: CY - 76 },
  label: { minHeight: 44, marginTop: 4, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: Theme.fontFamily.bold, fontSize: Theme.fontSize.lg, color: INK },
  sub: { fontFamily: Theme.fontFamily.medium, fontSize: Theme.fontSize.xs, color: '#5E6B62' },
});
