import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

// One flowing line, repeated downwards to read like contour lines on a map
const CONTOUR = "M-20 92C50 40 110 130 190 92S300 10 440 58";

/** Abstract art behind the home greeting: a warm disc, soft shapes and slowly swaying contour lines.
 *  Decorative. Stays still when the phone asks for reduced motion. */
export function HeaderArt() {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: 7000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [t]);
  const sway = useAnimatedStyle(() => ({ transform: [{ translateX: (t.value - 0.5) * 24 }, { translateY: (t.value - 0.5) * -8 }] }));
  const breathe = useAnimatedStyle(() => ({ transform: [{ scale: 1 + t.value * 0.08 }] }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden>
      <Animated.View style={[styles.disc, breathe]}>
        <Svg width={180} height={180}>
          <Circle cx={90} cy={90} r={90} fill="#FFB884" />
          <Circle cx={90} cy={90} r={58} fill="#FB9459" opacity={0.6} />
        </Svg>
      </Animated.View>

      <Svg width="100%" height="100%" viewBox="0 0 400 250" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
        <Path d="M400 96C330 90 310 150 240 156S120 210 100 250H400Z" fill="#FCCDA4" />
        <Path d="M400 160C350 150 320 200 270 208s-60 26-70 42h200Z" fill="#F9BA88" />
      </Svg>

      <Animated.View style={[StyleSheet.absoluteFill, sway]}>
        <Svg width="100%" height="100%" viewBox="0 0 400 250" preserveAspectRatio="none">
          {[0, 16, 32, 48, 64].map((dy, i) => (
            <Path key={dy} d={CONTOUR} transform={`translate(0 ${dy})`} stroke="#6E4128" strokeOpacity={0.2 - i * 0.025} strokeWidth={1.2} fill="none" />
          ))}
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  disc: { position: "absolute", top: -50, right: -44 },
});
