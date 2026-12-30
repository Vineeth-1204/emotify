import { Stack } from "expo-router";
import { Platform } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

// Native stacks get the platform transition; web has none, so settle each screen in.
const webEnter =
  Platform.OS === "web"
    ? ({ children }: { children: React.ReactNode }) => (
        <Animated.View entering={FadeInDown.duration(320)} style={{ flex: 1 }}>{children}</Animated.View>
      )
    : undefined;

export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false, animation: "fade_from_bottom" }} screenLayout={webEnter} />;
}
