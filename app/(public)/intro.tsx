import React, { useRef, useState } from "react";
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { Theme } from "@/constants/Theme";
import { useLanguage } from "@/context/LanguageContext";
import { Buddy, BuddyKind } from "@/components/svg/Buddy";
import { PressScale } from "@/components/ui/PressScale";
import { LanguageMenu } from "@/components/ui/LanguageMenu";
import { Decor, squircle } from "@/components/svg/Decor";

const INK = "#1F2A24";
const FOREST = "#2C5140";
const CARD = 150; // height of the soft box each character stands on

const PAGES: { buddy: BuddyKind; key: string; card: string }[] = [
  { buddy: "sun", key: "first", card: "#FBF0D6" },
  { buddy: "sprout", key: "second", card: "#E7EFE2" },
  { buddy: "mug", key: "third", card: "#ECEAF8" },
];

export default function IntroScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const width = Math.min(window.width, 420);
  const size = Math.min(200, window.height * 0.24);
  const cardWidth = width - 64;
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [page, setPage] = useState(0);
  const last = page === PAGES.length - 1;

  async function finish() {
    try {
      await SecureStore.setItemAsync("intro_seen", "1");
    } catch (e) {
      console.warn("Failed to remember the intro was seen:", e);
    }
    router.replace("/(public)/login");
  }

  function next() {
    if (last) return finish();
    scroller.current?.scrollTo({ x: width * (page + 1), animated: true });
  }

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <View style={[styles.column, { width }]}>
        <Decor width={width} sunburst={false} />

        <ScrollView bounces={false} overScrollMode="never"
          ref={scroller}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={(e) => setPage(Math.max(0, Math.min(PAGES.length - 1, Math.round(e.nativeEvent.contentOffset.x / width))))}
        >
          {PAGES.map((p) => (
            <View key={p.key} style={[styles.page, { width, paddingTop: insets.top + 72 }]}>
              <Text style={styles.tagline}>{t(`intro.${p.key}Title`)}</Text>
              <View style={styles.stage}>
                <View style={styles.buddy}>
                  <Buddy kind={p.buddy} size={size} />
                </View>
                <View style={{ width: cardWidth, height: CARD }}>
                  <Svg width={cardWidth} height={CARD} style={StyleSheet.absoluteFill}>
                    <Path d={squircle(cardWidth, CARD)} fill={p.card} />
                  </Svg>
                  <View style={styles.words}>
                    <Text style={styles.detail}>{t(`intro.${p.key}Text`)}</Text>
                  </View>
                </View>
              </View>
            </View>
          ))}
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(16, insets.bottom + 8) }]}>
          <View style={styles.dots}>
            {PAGES.map((p, i) => (
              <View key={p.key} style={[styles.dot, i === page && styles.dotOn]} />
            ))}
          </View>
          <PressScale style={styles.button} onPress={next} accessibilityRole="button">
            <Text style={styles.buttonText}>{t(last ? "intro.start" : "intro.next")}</Text>
          </PressScale>
          <TouchableOpacity style={styles.signIn} onPress={finish} accessibilityRole="link">
            <Text style={styles.signInText}>
              {t("intro.haveAccount")} <Text style={styles.signInLink}>{t("auth.signIn")}</Text>
            </Text>
          </TouchableOpacity>
        </View>
        <LanguageMenu />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FDFBF6", alignItems: "center" },
  column: { flex: 1 },
  page: { flex: 1, alignItems: "center" },
  tagline: { fontFamily: Theme.fontFamily.bold, fontSize: 32, lineHeight: 40, color: INK, textAlign: "center", paddingHorizontal: 40 },
  stage: { flex: 1, alignItems: "center", justifyContent: "center" },
  buddy: { zIndex: 1, marginBottom: -28 },
  words: { flex: 1, justifyContent: "center", paddingHorizontal: 28, paddingTop: 16 },
  detail: { fontFamily: Theme.fontFamily.medium, fontSize: 17, lineHeight: 26, color: INK, textAlign: "center" },
  footer: { paddingHorizontal: 24 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 10, marginBottom: 24 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#D5DDD3" },
  dotOn: { backgroundColor: FOREST },
  button: { backgroundColor: "#33302D", height: 56, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  buttonText: { fontFamily: Theme.fontFamily.bold, fontSize: 16, color: "#FFFFFF" },
  signIn: { minHeight: 44, alignItems: "center", justifyContent: "center", marginTop: 4 },
  signInText: { fontFamily: Theme.fontFamily.medium, fontSize: 14, color: "#5E6B62" },
  signInLink: { fontFamily: Theme.fontFamily.bold, color: FOREST },
});
