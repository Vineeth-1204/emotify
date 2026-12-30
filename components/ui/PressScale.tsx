import React from "react";
import { Pressable, PressableProps, StyleProp, ViewStyle } from "react-native";
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

const AnimatedPressable = Reanimated.createAnimatedComponent(Pressable);

/** A button that dips slightly while held. */
export function PressScale({ style, ...props }: Omit<PressableProps, "style"> & { style: StyleProp<ViewStyle> }) {
  const scale = useSharedValue(1);
  const dip = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <AnimatedPressable
      {...props}
      style={[style, dip]}
      onPressIn={() => { scale.value = withSpring(0.96); }}
      onPressOut={() => { scale.value = withSpring(1); }}
    />
  );
}
