import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { Animated, Modal, StyleSheet, View, useWindowDimensions, type ModalProps, type ScrollViewProps, type StyleProp, type ViewStyle } from "react-native";
import { GestureDetector, GestureHandlerRootView, ScrollView, usePanGesture } from "react-native-gesture-handler";
import { useReducedMotion } from "react-native-reanimated";

const CloseContext = createContext<(() => void) | undefined>(undefined);

/**
 * A Modal that dims the screen first and then slides its card up; closing reverses it.
 * The dim layer lives here, so the children's own overlay must not have a background colour.
 */
export function PopupModal({ visible = true, children, ...props }: Omit<ModalProps, "animationType" | "transparent">) {
  const { height } = useWindowDimensions();
  const still = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const dim = useRef(new Animated.Value(0)).current;
  const away = useRef(new Animated.Value(1)).current; // 0 = card in place, 1 = below the screen
  // Callers often clear what a pop-up shows as they close it; keep it on screen while it leaves.
  const shown = useRef(children);
  if (visible) shown.current = children;
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (!mounted) return;
    const to = (value: Animated.Value, toValue: number, duration: number) =>
      Animated.timing(value, { toValue, duration: still ? 0 : duration, useNativeDriver: true });
    const move = visible
      ? Animated.sequence([to(dim, 1, 150), to(away, 0, 240)])
      : Animated.sequence([to(away, 1, 190), to(dim, 0, 130)]);
    move.start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
    return () => move.stop();
  }, [visible, mounted, still, dim, away]);

  return (
    <Modal {...props} visible={mounted} transparent animationType="none" statusBarTranslucent navigationBarTranslucent>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dim, { opacity: dim }]} />
      <GestureHandlerRootView style={styles.fill}>
      <Animated.View style={[styles.fill, { transform: [{ translateY: away.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) }] }]}>
        <CloseContext.Provider value={props.onRequestClose ? () => (props.onRequestClose as () => void)() : undefined}>{shown.current}</CloseContext.Provider>
      </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

// What a sheet shares with the scrolling areas inside it
const SheetContext = createContext<{ pan: ReturnType<typeof usePanGesture>; scrollY: React.MutableRefObject<number> } | null>(null);

/**
 * The card of a bottom pop-up. A fast downward flick anywhere on it closes it, and so does a long
 * pull from the top (both run the PopupModal's onRequestClose). Use SheetScroll for scrolling inside.
 */
export function Sheet({ style, handle = true, children }: { style?: StyleProp<ViewStyle>; handle?: boolean; children: React.ReactNode }) {
  const close = useContext(CloseContext);
  const drag = useRef(new Animated.Value(0)).current;
  const scrollY = useRef(0);
  const atTop = useRef(true); // where the list was when the swipe began
  const back = () => Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start();

  const pan = usePanGesture({
    runOnJS: true,
    enabled: !!close,
    activeOffsetY: 10, // downward only
    failOffsetX: [-30, 30],
    onActivate: () => { atTop.current = scrollY.current <= 0; },
    onUpdate: (e) => { if (atTop.current) drag.setValue(Math.max(0, e.translationY)); },
    onDeactivate: (e) => {
      const flick = e.velocityY > 2000 && e.translationY > 90; // raise these if it closes by accident
      if (!e.canceled && (flick || (atTop.current && e.translationY > 180))) close?.();
      else back();
    },
  });

  return (
    <SheetContext.Provider value={{ pan, scrollY }}>
      <GestureDetector gesture={pan}>
        <Animated.View style={[style, { transform: [{ translateY: drag }] }]}>
          {handle && <View pointerEvents="none" style={styles.grabber} />}
          {children}
        </Animated.View>
      </GestureDetector>
    </SheetContext.Provider>
  );
}

/** A ScrollView inside a Sheet: it scrolls as usual while the sheet still feels the swipe. */
export function SheetScroll({ onScroll, ...props }: ScrollViewProps) {
  const sheet = useContext(SheetContext)!;
  useEffect(() => { sheet.scrollY.current = 0; }, []);
  return (
    <ScrollView
      {...props}
      simultaneousWith={sheet.pan}
      scrollEventThrottle={16}
      onScroll={(e) => {
        sheet.scrollY.current = e.nativeEvent.contentOffset.y;
        onScroll?.(e);
      }}
    />
  );
}

const styles = StyleSheet.create({
  grabber: { position: "absolute", top: 8, alignSelf: "center", width: 44, height: 5, borderRadius: 3, backgroundColor: "#D8D2CA" },
  dim: { backgroundColor: "rgba(0,0,0,0.55)" },
  fill: { flex: 1 },
});
