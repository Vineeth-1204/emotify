import React, { useEffect, useRef } from "react";
import { AccessibilityInfo, Animated, StyleProp, TextStyle } from "react-native";

/** A number that bounces like elastic each time it changes. Stays still if reduced motion is on. */
export function ElasticNumber({ value, style }: { value: number | string; style?: StyleProp<TextStyle> }) {
  const stretch = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (!live || still) return;
      stretch.setValue(0.5);
      Animated.spring(stretch, { toValue: 1, friction: 3, tension: 160, useNativeDriver: true }).start();
    });
    return () => { live = false; };
  }, [value, stretch]);

  return <Animated.Text style={[style, { transform: [{ scale: stretch }] }]}>{value}</Animated.Text>;
}
