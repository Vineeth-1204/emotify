import React from "react";
import { StyleSheet } from "react-native";
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";

/** A wave layer that slowly sways sideways. Wider than its parent so its edges never show.
 *  Reanimated holds it still when the OS asks for reduced motion. */
function Wave({ d, from, to }: { d: string; from: string; to: string }) {
  // Unique per instance: on web, screens kept in the stack would otherwise share one gradient id
  const id = `wave${React.useId().replace(/\W/g, "")}`;
  const x = useSharedValue(24);
  React.useEffect(() => {
    x.value = withRepeat(withTiming(-24, { duration: 8000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [x]);
  const sway = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <Reanimated.View style={[styles.wave, sway]}>
      <Svg width="100%" height="100%" viewBox="0 0 375 310" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={from} />
            <Stop offset="1" stopColor={to} />
          </LinearGradient>
        </Defs>
        <Path fill={`url(#${id})`} d={d} />
      </Svg>
    </Reanimated.View>
  );
}

/** The two green waves shared by the intro and login screens. Fills its parent, which should clip. */
export function Waves() {
  return (
    <>
      <Wave from="#ABC09D" to="#C1D3B5" d="M0 0H375V174C330 204 290 162 240 176C160 199 130 306 60 302C35 301 15 289 0 274Z" />
      <Wave from="#5C7754" to="#809C76" d="M0 0H375V140C330 170 290 128 240 142C160 165 130 272 60 268C35 267 15 255 0 240Z" />
    </>
  );
}

const styles = StyleSheet.create({
  wave: { position: "absolute", top: 0, bottom: 0, left: "-10%", width: "120%" },
});
