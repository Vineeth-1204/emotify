import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { Theme } from "@/constants/Theme";
import { useAppAuth } from "@/utils/auth";
import { useQuery, useConvexAuth } from "convex/react";
import { api } from "@/convex/_generated/api";

import { Ionicons } from "@expo/vector-icons";
import { OnboardingShell, Card, Field, ONBOARDING as C } from "@/components/ui/OnboardingShell";
import { Buddy } from "@/components/svg/Buddy";
import { toMobile } from "@/utils/phone";
import { useAccount } from "@/utils/useAccount";

export default function EmergencyContactScreen() {
  const router = useRouter();
  const { user, isAuthenticated } = useAppAuth();
  const { isAuthenticated: isConvexAuthed } = useConvexAuth();
  const isReady = Boolean(isAuthenticated && isConvexAuthed && user?.id);
  const dbUser = useAccount(isReady ? { clerkId: user!.id } : "skip");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    if (dbUser === undefined) return;
    const hasDemographics = dbUser?.alias && dbUser?.age && dbUser?.campus && dbUser?.department;
    if (dbUser?.onboardingComplete || hasDemographics) {
      router.replace("/(auth)/(tabs)");
    }
  }, [dbUser]);

  const isValid = name.trim().length > 0 && phone.length === 10;

  const initial = name.trim().charAt(0).toUpperCase();

  return (
    <OnboardingShell
      step={3}
      decor
      title="Emergency Contact"
      subtitle="Someone we can reach if we're ever concerned about your safety. This field is mandatory."
      button={{
        title: "Continue",
        disabled: !isValid,
        onPress: () =>
          router.replace({
            pathname: "/(auth)/onboarding/demographics",
            params: { emergencyName: name.trim(), emergencyPhone: phone.trim() },
          }),
      }}
    >
      {/* Their contact card, filling in as you type */}
      <View style={styles.preview} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.peek}>
          <Buddy kind="sun" size={96} />
        </View>
        <View style={styles.avatar}>
          {initial ? <Text style={styles.initial}>{initial}</Text> : <Ionicons name="person" size={32} color="#FFFFFF" />}
        </View>
        <Text style={styles.previewName} numberOfLines={1}>{name.trim() || "Your person"}</Text>
        <View style={styles.previewRow}>
          <Text style={styles.previewPhone}>{phone ? phone.replace(/^(\d{5})(\d)/, "$1 $2") : "····· ·····"}</Text>
          {phone.length === 10 && <Ionicons name="checkmark-circle" size={18} color={C.green} />}
        </View>
      </View>

      <Card>
        <Field first icon="person-outline" label="Contact Name *" value={name} onChangeText={setName} placeholder="Friend or family member" autoCapitalize="words" />
        <Field icon="call-outline" label="Phone Number (10 digits) *" value={phone} onChangeText={(v) => setPhone(toMobile(v))} placeholder="e.g. 9876543210" keyboardType="phone-pad" />
      </Card>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  preview: { alignItems: "center", gap: 4, marginTop: 24, marginBottom: 16, paddingVertical: 20, paddingHorizontal: 20, borderRadius: 32, borderCurve: "continuous", backgroundColor: "#FDE8DC" },
  peek: { position: "absolute", top: -56, right: 8 },
  avatar: { width: 64, height: 64, borderRadius: 32, marginBottom: 8, backgroundColor: C.charcoal, alignItems: "center", justifyContent: "center" },
  initial: { fontFamily: Theme.fontFamily.bold, fontSize: 28, color: "#FFFFFF" },
  previewName: { fontFamily: Theme.fontFamily.bold, fontSize: 20, lineHeight: 26, color: C.ink },
  previewRow: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 20 },
  previewPhone: { fontFamily: Theme.fontFamily.medium, fontSize: 16, letterSpacing: 1, color: C.muted },
});
