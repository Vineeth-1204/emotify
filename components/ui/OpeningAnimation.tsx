import React, { useEffect, useRef } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Reanimated, { Easing, FadeIn, FadeInDown, Keyframe } from "react-native-reanimated";
import { StatusBar } from "expo-status-bar";
import { Theme } from "@/constants/Theme";
import { useLanguage } from "@/context/LanguageContext";
import { Buddy } from "@/components/svg/Buddy";

// Outermost first, so each smaller ring is drawn on top
const RINGS = [
  { size: 1, colour: "#ECEAF8" },
  { size: 0.76, colour: "#D9EFCB" },
  { size: 0.53, colour: "#FDE0C4" },
];

const DURATION = 3000;

const out = Easing.out(Easing.cubic);
// Like a slow breath in: spreads past its size a touch, then rests
const breathe = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.3 }] },
  70: { opacity: 1, transform: [{ scale: 1.04 }], easing: out },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: out },
});

/** The opening moment: rings spread like a breath around the sun, then the name and a hello. Tap to skip. */
export function OpeningAnimation({ onDone }: { onDone: () => void }) {
  const { t } = useLanguage();
  const size = Math.min(useWindowDimensions().width, 420) * 0.82;
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const timer = setTimeout(() => done.current(), DURATION);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Pressable style={styles.screen} onPress={onDone} accessibilityRole="button" accessibilityLabel={`emotify. ${t("auth.greeting")}`}>
      <StatusBar style="dark" />
      <View style={[styles.stage, { width: size, height: size }]}>
        {RINGS.map((ring, i) => {
          const d = size * ring.size;
          return (
            <Reanimated.View
              key={ring.colour}
              // the inner ring starts first, so the breath travels outwards
              entering={breathe.delay((RINGS.length - 1 - i) * 220).duration(1100)}
              style={{ position: "absolute", width: d, height: d, borderRadius: d / 2, backgroundColor: ring.colour }}
            />
          );
        })}
        <Reanimated.View entering={FadeIn.delay(350).duration(700)}>
          <Buddy kind="sun" size={size * 0.42} />
        </Reanimated.View>
      </View>
      <View style={styles.name}>
        {Array.from("emotify", (letter, i) => (
          <Reanimated.Text key={i} entering={FadeInDown.delay(1100 + i * 80).duration(400)} style={styles.letter}>{letter}</Reanimated.Text>
        ))}
      </View>
      <Reanimated.Text entering={FadeIn.delay(1900).duration(600)} style={styles.hello}>{t("auth.greeting")}</Reanimated.Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24, backgroundColor: "#FDFBF6" },
  stage: { alignItems: "center", justifyContent: "center", marginBottom: 28 },
  name: { flexDirection: "row" },
  letter: { fontFamily: Theme.fontFamily.bold, fontSize: 48, lineHeight: 60, color: "#1F2A24" },
  hello: { fontFamily: Theme.fontFamily.medium, fontSize: 18, lineHeight: 28, color: "#5E6B62", textAlign: "center", marginTop: 4 },
});
