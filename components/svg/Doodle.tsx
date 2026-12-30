import React, { useEffect } from 'react';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

/**
 * Hand-drawn line art. Strokes are deliberately uneven, and the colour patch sits
 * slightly off the lines, like a two-pass print. Lines draw themselves in on mount.
 */
const ART = {
  plant: [
    'M27 52c8-2 19-1 27 0-1 8-3 15-5 21-6 2-12 2-17 0-2-7-4-14-5-21z',
    'M41 51c-1-10 0-19 2-28',
    'M42 36c-9 1-17-4-19-13 10-1 17 4 19 13z',
    'M43 28c1-10 8-16 18-15 0 10-7 16-18 15z',
    'M32 60c5 1 11 1 16 0',
  ],
  head: [
    'M26 72c1-8 0-12-4-17-10-12-8-32 7-40 14-8 33-3 37 12 2 6 1 10 3 14l5 9c-2 2-4 2-7 2 0 6 0 11-4 13-3 2-8 1-11 1l-1 8',
    'M34 36c4-8 17-8 17 1 0 7-11 8-11 2 0-4 5-5 6-2',
  ],
  wind: [
    'M10 30c12 1 24 0 34-1 9-1 10-13 2-14-5-1-8 3-7 7',
    'M8 43c18-1 36 1 52-1 12-1 15 14 4 16-6 1-10-3-8-8',
    'M14 56c8 0 17-1 24 0 8 1 9 12 1 13-4 0-7-2-6-6',
  ],
  pebbles: [
    'M16 68c2-10 17-13 30-11 13 2 21 7 18 12-3 6-49 5-48-1z',
    'M25 55c0-9 9-13 19-12 11 1 16 7 13 12-5 5-27 5-32 0z',
    'M32 41c-1-8 6-13 13-12 8 1 11 8 7 12-5 4-16 3-20 0z',
    'M58 25c4-6 9-8 14-7-1 6-6 9-14 7z',
  ],
  lotus: [
    'M40 62c-9-7-13-20 0-38 13 17 9 31 0 38z',
    'M40 62c-11 2-24-5-27-24 14 1 24 9 27 24z',
    'M40 62c11 2 24-5 27-24-14 1-24 9-27 24z',
    'M14 70c17 3 35 3 52-1',
  ],
  notebook: [
    'M20 14c13-2 26-1 38-1 2 18 1 35 1 53-13 2-26 1-39 1-1-18-1-35 0-53z',
    'M29 14c1 17 0 35 0 52',
    'M37 30c5-1 9 0 14-1M37 40c5 1 9-1 14 0M37 50c3 0 6 0 9-1',
  ],
  sprout: [
    'M14 66c17-3 35-3 52 0',
    'M40 64c0-9-1-17 1-26',
    'M41 44c-11 2-20-4-22-14 12-1 20 4 22 14z',
    'M41 38c1-11 9-18 20-17 0 11-8 18-20 17z',
  ],
  sun: [
    'M40 27c8-1 14 5 14 13s-6 14-14 14-14-6-14-13 5-13 14-14z',
    'M40 10v9M40 62v8M10 41h9M61 40h9M19 19l6 7M55 55l6 6M61 19l-6 6M25 55l-6 6',
  ],
  moon: [
    'M48 14c-17 1-30 14-29 30 1 15 13 25 27 24 9-1 16-6 20-13-18 4-31-7-31-21 0-9 5-16 13-20z',
    'M61 17v9M57 21h9M67 35v5M65 37h5',
  ],
  mug: [
    'M19 35c12 1 25 1 37 0-1 12-1 22-6 29-8 4-18 4-26 0-5-7-5-17-5-29z',
    'M56 42c10-3 13 4 9 10-3 4-7 5-11 4',
    'M30 26c-4-5 4-8 0-14M43 26c-4-5 4-8 0-14',
    'M13 71c17 2 35 2 52-1',
  ],
} as const;

export type DoodleName = keyof typeof ART;

const AnimatedPath = Animated.createAnimatedComponent(Path);
const DASH = 320; // longer than any stroke above

interface DoodleProps {
  name: DoodleName;
  size?: number;
  color?: string;
  /** Colour of the off-register patch behind the lines. */
  wash?: string;
}

export function Doodle({ name, size = 64, color = '#3B2416', wash = '#FFCE5C' }: DoodleProps) {
  const reduced = useReducedMotion();
  const offset = useSharedValue(reduced ? 0 : DASH);
  useEffect(() => {
    offset.value = withTiming(0, { duration: 1100, easing: Easing.out(Easing.quad) });
  }, [offset]);
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: offset.value }));

  return (
    <Svg width={size} height={size} viewBox="0 0 80 80">
      <Path d="M48 20c13 0 23 10 22 22-1 13-14 20-27 18-12-2-19-11-16-23 2-10 10-17 21-17z" fill={wash} opacity={0.55} />
      {ART[name].map((d) => (
        <AnimatedPath
          key={d}
          d={d}
          stroke={color}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={DASH}
          animatedProps={drawn}
          fill="none"
        />
      ))}
    </Svg>
  );
}
