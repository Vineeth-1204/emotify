import { useAnimatedKeyboard, useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Bottom padding that follows the keyboard frame by frame; put it on the Reanimated.View holding
 * the screen. While mounted, Android stops resizing the window, so every input on the screen needs it.
 * ponytail: useAnimatedKeyboard is deprecated; move to react-native-keyboard-controller when it goes.
 */
export function useKeyboardLift(gap = 0) {
  const insets = useSafeAreaInsets();
  const keyboard = useAnimatedKeyboard({ isStatusBarTranslucentAndroid: true, isNavigationBarTranslucentAndroid: true });
  return useAnimatedStyle(() => {
    const lift = Math.max(keyboard.height.value - insets.bottom, 0);
    return { paddingBottom: lift > 0 ? lift + gap : 0 }; // the gap only applies with the keyboard up
  });
}
