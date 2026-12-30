import React, { useEffect } from "react";
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Circle, Ellipse, G, Path } from "react-native-svg";

const INK = "#1F2A24";

/** Body shape, colour and the extra bit that makes each one itself. All drawn on a 200 x 200 board. */
const KINDS = {
  sun: {
    fill: "#F7C65C",
    body: "M100 34c14-12 30-4 33 8 14-2 27 9 23 24 14 6 16 24 4 33 10 13 2 31-13 33 0 16-17 25-30 18-9 13-27 13-35 1-13 9-31 1-32-15-15-1-24-18-15-31-13-9-12-29 3-36-5-14 7-28 22-25 4-14 24-21 40-10z",
    extra: null,
  },
  sprout: {
    fill: "#7FAE7A",
    body: "M100 38c20 14 62 48 62 82 0 30-28 42-62 42s-62-12-62-42c0-34 42-68 62-82z",
    extra: "M101 40c-2-16 8-30 30-30 0 18-12 30-30 30z",
  },
  mug: {
    fill: "#A9A2E0",
    body: "M48 56c34-8 70-8 104 0 2 36 0 62-10 84-8 18-26 22-42 22s-34-4-42-22c-10-22-12-48-10-84z",
    extra: "M78 40c-8-10 8-16 0-28M118 40c-8-10 8-16 0-28",
  },
} as const;

export type BuddyKind = keyof typeof KINDS;

/** A small friendly character that bobs gently. Still when the OS asks for reduced motion. */
export function Buddy({ kind, size }: { kind: BuddyKind; size: number }) {
  const { fill, body, extra } = KINDS[kind];
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withRepeat(withTiming(-8, { duration: 1800, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [y]);
  const bob = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));

  return (
    <Reanimated.View style={bob} accessibilityElementsHidden>
      <Svg width={size} height={size} viewBox="0 0 200 200">
        {/* legs, then arms: one raised in a wave */}
        <Path d="M82 158l-6 32h-12M118 158l6 32h12M44 120c-16 0-22-10-26-26M156 122c18 0 24 8 26 22" stroke={INK} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Circle cx={17} cy={88} r={7} stroke={INK} strokeWidth={4} fill="none" />
        {kind === "mug" && <Path d="M150 74c30-2 30 44-4 46" stroke={fill} strokeWidth={13} strokeLinecap="round" fill="none" />}
        {extra && (kind === "mug"
          ? <Path d={extra} stroke={fill} strokeWidth={6} strokeLinecap="round" fill="none" />
          : <Path d={extra} fill="#4F8A5B" />)}
        <Path d={body} fill={fill} />
        <G>
          <Circle cx={80} cy={96} r={14} fill="#FFFFFF" />
          <Circle cx={120} cy={96} r={14} fill="#FFFFFF" />
          <Circle cx={82} cy={98} r={7} fill={INK} />
          <Circle cx={118} cy={98} r={7} fill={INK} />
          <Ellipse cx={64} cy={118} rx={8} ry={5} fill="#F08A7A" opacity={0.6} />
          <Ellipse cx={136} cy={118} rx={8} ry={5} fill="#F08A7A" opacity={0.6} />
          <Path d="M88 120c6 9 18 9 24 0" stroke={INK} strokeWidth={4} strokeLinecap="round" fill="none" />
        </G>
      </Svg>
    </Reanimated.View>
  );
}
