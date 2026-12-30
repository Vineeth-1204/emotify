import React, { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from "react-native";
import Reanimated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Theme } from "@/constants/Theme";
import { useLanguage } from "@/context/LanguageContext";
import { PressScale } from "@/components/ui/PressScale";

// Each language says hello in its own script, so it can be picked without reading English
const HELLOS: Record<string, { hello: string; tint: string }> = {
  en: { hello: "Hello!", tint: "#FBF0D6" },
  hi: { hello: "नमस्ते!", tint: "#FDE8DC" },
  ta: { hello: "வணக்கம்!", tint: "#E7EFE2" },
  te: { hello: "నమస్కారం!", tint: "#ECEAF8" },
};

/** The top-right language button and the greeting bubbles that pop out under it.
 *  Put it last inside a screen column (max 420 wide, centred) so it sits above the content. */
export function LanguageMenu() {
  const { t, language, setLanguage, supportedLanguages, activeLanguageOption } = useLanguage();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const columnRight = Math.max(0, (window.width - Math.min(window.width, 420)) / 2);

  return (
    <>
      <TouchableOpacity style={[styles.button, { top: insets.top + 12 }]} onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={t("profile.selectLanguage")}>
        {/* English "A" first, then an Indic letter */}
        <View style={styles.translateIcon} accessibilityElementsHidden>
          <Text style={styles.translateLatin}>A</Text>
          <Text style={styles.translateIndic}>अ</Text>
        </View>
        <Text style={styles.current}>{activeLanguageOption.nativeName}</Text>
        <Ionicons name="chevron-down" size={14} color="#2C5140" />
      </TouchableOpacity>

      <Modal statusBarTranslucent navigationBarTranslucent visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} accessibilityRole="button" accessibilityLabel={t("common.close")} />
          <View style={[styles.popover, { top: insets.top + 64, right: columnRight + 16 }]}>
            {supportedLanguages.map((lang, i) => {
              const selected = lang.code === language;
              const left = i % 2 === 0;
              const { hello, tint } = HELLOS[lang.code] ?? { hello: lang.nativeName, tint: "#E7EFE2" };
              return (
                <Reanimated.View key={lang.code} entering={FadeInDown.delay(i * 90).springify()} style={left ? styles.fromLeft : styles.fromRight}>
                  <PressScale
                    style={[styles.bubble, left ? styles.tailLeft : styles.tailRight, { backgroundColor: selected ? "#2C5140" : tint }]}
                    onPress={async () => {
                      await setLanguage(lang.code);
                      setOpen(false);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={lang.name}
                    accessibilityState={{ selected }}
                  >
                    <Text style={[styles.hello, selected && styles.onDark]}>{hello}</Text>
                    <View style={styles.who}>
                      <Text style={[styles.whoText, selected && styles.onDark]}>{lang.nativeName}</Text>
                      {selected && <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />}
                    </View>
                  </PressScale>
                </Reanimated.View>
              );
            })}
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: { position: "absolute", right: 16, flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderBottomRightRadius: 6, backgroundColor: "#E7EFE2" },
  translateIcon: { flexDirection: "row", alignItems: "flex-end" },
  translateLatin: { fontFamily: Theme.fontFamily.bold, fontSize: 17, lineHeight: 20, color: "#1F2A24" },
  translateIndic: { fontSize: 16, lineHeight: 20, color: "#2C5140", marginLeft: 1, marginBottom: -3 },
  current: { fontFamily: Theme.fontFamily.medium, fontSize: 14, color: "#1F2A24" },
  backdrop: { flex: 1, backgroundColor: "rgba(31, 42, 36, 0.35)" },
  popover: { position: "absolute", width: 252, gap: 8, padding: 16, backgroundColor: "#FDFBF6", borderRadius: 32, borderTopRightRadius: 8, borderCurve: "continuous", ...Theme.shadows.primary },
  fromLeft: { alignSelf: "flex-start" },
  fromRight: { alignSelf: "flex-end" },
  bubble: { minWidth: 164, paddingVertical: 8, paddingHorizontal: 18, borderRadius: 26, borderCurve: "continuous" },
  tailLeft: { borderBottomLeftRadius: 6 },
  tailRight: { borderBottomRightRadius: 6 },
  hello: { fontFamily: Theme.fontFamily.bold, fontSize: 20, lineHeight: 30, color: "#1F2A24" },
  who: { flexDirection: "row", alignItems: "center", gap: 6 },
  whoText: { fontFamily: Theme.fontFamily.medium, fontSize: 12, color: "#5E6B62" },
  onDark: { color: "#FFFFFF" },
});
