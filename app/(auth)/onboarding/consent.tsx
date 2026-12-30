import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Theme } from "@/constants/Theme";
import { useAppAuth } from "@/utils/auth";
import { useQuery, useConvexAuth } from "convex/react";
import { api } from "@/convex/_generated/api";
import { OnboardingShell, Card, ONBOARDING as C } from "@/components/ui/OnboardingShell";
import { useAccount } from "@/utils/useAccount";

const TERMS = [
  { icon: "clipboard-outline", title: "Data Collection", body: "We collect responses to standardized wellbeing questionnaires to personalize your experience and, where appropriate, connect you with support services." },
  { icon: "lock-closed-outline", title: "Confidentiality", body: "Your data is stored securely and will not be shared with third parties without your explicit consent, except where there is a risk of harm." },
  { icon: "hand-left-outline", title: "Voluntary Participation", body: "Your use of this app is entirely voluntary. You may withdraw at any time by deleting your account." },
  { icon: "medkit-outline", title: "Limitations", body: "This app does not provide medical diagnoses or replace professional mental health services." },
] as const;

export default function ConsentScreen() {
  const router = useRouter();
  const { user, isAuthenticated } = useAppAuth();
  const { isAuthenticated: isConvexAuthed } = useConvexAuth();
  const isReady = Boolean(isAuthenticated && isConvexAuthed && user?.id);
  const dbUser = useAccount(isReady ? { clerkId: user!.id } : "skip");

  const [agreed, setAgreed] = useState(false);

  useEffect(() => {
    if (dbUser === undefined) return;
    const hasDemographics = dbUser?.alias && dbUser?.age && dbUser?.campus && dbUser?.department;
    if (dbUser?.onboardingComplete || hasDemographics) {
      router.replace("/(auth)/(tabs)");
    }
  }, [dbUser]);

  return (
    <OnboardingShell
      step={2}
      bg="#ECEAF8"
      decor="right"
      title="Informed Consent"
      subtitle="Please read and agree to the following before continuing."
      pinned={
      <TouchableOpacity
        style={[styles.agree, agreed && styles.agreeOn]}
        onPress={() => setAgreed(!agreed)}
        activeOpacity={0.7}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: agreed }}
      >
        <View style={[styles.checkbox, agreed && styles.checkboxOn]}>
          {agreed && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
        </View>
        <Text style={styles.agreeText}>I have read and agree to the above terms</Text>
      </TouchableOpacity>
      }
      button={{ title: "Continue", onPress: () => router.replace("/(auth)/onboarding/emergency"), disabled: !agreed }}
    >
      <Card style={styles.sheet}>
        {TERMS.map((term, i) => (
          <View key={term.title} style={[styles.term, i > 0 && styles.rule]}>
            <View style={styles.icon}>
              <Ionicons name={term.icon} size={20} color="#4B4490" />
            </View>
            <View style={styles.termText}>
              <Text style={styles.sectionTitle}>{term.title}</Text>
              <Text style={styles.body}>{term.body}</Text>
            </View>
          </View>
        ))}
      </Card>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  sheet: { backgroundColor: "#FFFFFF", borderRadius: 24 },
  term: { flexDirection: "row", gap: 16, paddingVertical: 16 },
  rule: { borderTopWidth: 1, borderTopColor: "#ECEAF8" },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#ECEAF8", alignItems: "center", justifyContent: "center" },
  termText: { flex: 1 },
  sectionTitle: { fontFamily: Theme.fontFamily.bold, fontSize: 16, color: C.ink, marginBottom: 4 },
  body: { fontFamily: Theme.fontFamily.medium, fontSize: 14, lineHeight: 22, color: C.muted },
  agree: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 24, borderWidth: 1.5, borderColor: "#C9C5EA", backgroundColor: "#FFFFFF" },
  agreeOn: { borderColor: C.green },
  checkbox: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: C.muted, alignItems: "center", justifyContent: "center" },
  checkboxOn: { backgroundColor: C.green, borderColor: C.green },
  agreeText: { flex: 1, fontFamily: Theme.fontFamily.bold, fontSize: 15, color: C.ink },
});
