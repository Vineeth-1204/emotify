import React, { useState } from "react";
import { View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Stops scrolling content showing through the system bars. Give the ScrollView `onScroll`, and
 * render `shade(top, bottom)` right after it: the top strip appears once scrolled (so header art
 * is whole at rest); the bottom strip always covers the home / gesture area.
 */
export function useSystemBarShade() {
  const insets = useSafeAreaInsets();
  const [scrolled, setScrolled] = useState(false);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => setScrolled(e.nativeEvent.contentOffset.y > 4);
  const strip = { position: "absolute", left: 0, right: 0 } as const;
  const shade = (top: string, bottom: string = top) => (
    <>
      {scrolled && <View pointerEvents="none" style={[strip, { top: 0, height: insets.top, backgroundColor: top }]} />}
      <View pointerEvents="none" style={[strip, { bottom: 0, height: insets.bottom, backgroundColor: bottom }]} />
    </>
  );
  return { onScroll, shade };
}
