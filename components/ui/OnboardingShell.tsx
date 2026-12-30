import React, { useState } from "react";
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleProp, StyleSheet, Text,
  TextInput, TextInputProps, TouchableOpacity, View, ViewStyle, useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Theme } from "@/constants/Theme";
import { Decor } from "@/components/svg/Decor";
import { PressScale } from "@/components/ui/PressScale";

export const ONBOARDING = { ink: "#1F2A24", muted: "#5E6B62", charcoal: "#33302D", green: "#2C5140", mist: "#E7EFE2", line: "#D3DFCE", bg: "#FDFBF6" };
const C = ONBOARDING;
const STEPS = 4; // welcome, consent, emergency contact, details

interface ShellProps {
  /** Position on the progress bar; leave out for screens outside the four steps. */
  step?: number;
  title: string;
  subtitle: string;
  art?: React.ReactNode;
  /** Each screen has its own background. */
  bg?: string;
  center?: boolean;
  /** The sign-in page's leaves and soft hills; "right" mirrors the leaves. */
  decor?: boolean | "right";
  /** Sits in the top right corner (the language button). */
  corner?: React.ReactNode;
  /** Pinned just above the button. */
  pinned?: React.ReactNode;
  button: { title: string; onPress: () => void; disabled?: boolean; loading?: boolean };
  children: React.ReactNode;
}

/** The frame every onboarding screen shares: progress, heading, scrolling content and a pinned button. */
export function OnboardingShell({ step, title, subtitle, art, bg = C.bg, center, decor, corner, pinned, button, children }: ShellProps) {
  const insets = useSafeAreaInsets();
  const width = Math.min(useWindowDimensions().width, 420);
  return (
    <KeyboardAvoidingView style={[styles.screen, { backgroundColor: bg }]} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View style={[styles.column, { paddingTop: insets.top + 12, paddingBottom: Math.max(16, insets.bottom + 8) }]}>
        {decor && <Decor width={width} sunburst={false} leafScale={0.65} mirror={decor === "right"} />}
        <View style={[styles.top, decor === true && { paddingLeft: 80 }, decor === "right" && { paddingRight: 80 }, corner ? { paddingRight: 152 } : null]}>
          {step ? (
            <View style={styles.progress} accessibilityLabel={`Step ${step} of ${STEPS}`}>
              {Array.from({ length: STEPS }, (_, i) => (
                <View key={i} style={[styles.bar, i < step && styles.barOn]} />
              ))}
            </View>
          ) : null}
        </View>

        <ScrollView bounces={false} overScrollMode="never" contentContainerStyle={[styles.scroll, decor && { paddingTop: 40 }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {art}
          <Text style={[styles.title, center && styles.center]}>{title}</Text>
          <Text style={[styles.subtitle, center && styles.center]}>{subtitle}</Text>
          {children}
        </ScrollView>

        <View style={styles.footer}>
          {pinned}
          <PressScale
            style={[styles.button, (button.disabled || button.loading) && styles.buttonOff]}
            onPress={button.onPress}
            disabled={button.disabled || button.loading}
            accessibilityRole="button"
          >
            {button.loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>{button.title}</Text>}
          </PressScale>
        </View>
        {corner}
      </View>
    </KeyboardAvoidingView>
  );
}

/** A soft rounded group. */
export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** A labelled input row for a Card. The label stays visible while typing. */
export function Field({ label, icon, secret, first, accent, ...props }: TextInputProps & { label: string; icon: keyof typeof Ionicons.glyphMap; secret?: boolean; first?: boolean; accent?: string }) {
  const [shown, setShown] = useState(false);
  return (
    <View style={[styles.field, !first && styles.divider]}>
      <View style={[styles.chip, accent ? { backgroundColor: accent } : null]}>
        <Ionicons name={icon} size={16} color="#FFFFFF" />
      </View>
      <View style={styles.fieldBody}>
        <Text style={styles.label}>{label}</Text>
        <TextInput
          style={styles.input}
          placeholderTextColor="#8C988F"
          accessibilityLabel={label}
          secureTextEntry={secret && !shown}
          autoCapitalize={secret ? "none" : "sentences"}
          autoCorrect={false}
          {...props}
        />
      </View>
      {secret && (
        <TouchableOpacity onPress={() => setShown(!shown)} style={styles.eye} accessibilityRole="button" accessibilityLabel={shown ? "Hide password" : "Show password"}>
          <Ionicons name={shown ? "eye-off-outline" : "eye-outline"} size={20} color={C.muted} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { textAlign: "center" },
  column: { flex: 1, width: "100%", maxWidth: 420, alignSelf: "center" },
  top: { height: 44, justifyContent: "center", paddingHorizontal: 24 },
  progress: { flexDirection: "row", gap: 8 },
  bar: { flex: 1, height: 6, borderRadius: 3, backgroundColor: "rgba(31, 42, 36, 0.12)" },
  barOn: { backgroundColor: C.green },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 16 },
  title: { fontFamily: Theme.fontFamily.bold, fontSize: 32, lineHeight: 40, color: C.ink, marginBottom: 8 },
  subtitle: { fontFamily: Theme.fontFamily.medium, fontSize: 16, lineHeight: 24, color: C.muted, marginBottom: 24 },
  footer: { paddingHorizontal: 24, paddingTop: 8, gap: 12 },
  button: { backgroundColor: C.charcoal, minHeight: 56, borderRadius: 999, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  buttonOff: { opacity: 0.45 },
  buttonText: { fontFamily: Theme.fontFamily.bold, fontSize: 16, color: "#FFFFFF", textAlign: "center" },
  card: { backgroundColor: C.mist, borderRadius: 32, borderCurve: "continuous", paddingHorizontal: 20, paddingVertical: 8, marginBottom: 16 },
  field: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 68 },
  divider: { borderTopWidth: 1, borderTopColor: C.line },
  chip: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.green, alignItems: "center", justifyContent: "center" },
  fieldBody: { flex: 1, minWidth: 0 },
  label: { fontFamily: Theme.fontFamily.medium, fontSize: 12, color: C.muted },
  input: { fontFamily: Theme.fontFamily.medium, fontSize: 16, color: C.ink, height: 32, padding: 0 },
  eye: { width: 44, height: 44, alignItems: "center", justifyContent: "center", marginRight: -8 },
});
