import React, { useState } from "react";
import { Text, View, TouchableOpacity, StyleSheet } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useAppAuth } from "@/utils/auth";
import { useMutation, useQuery, useConvexAuth } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Theme } from "@/constants/Theme";
import { Buddy } from "@/components/svg/Buddy";
import { OnboardingShell, ONBOARDING as C, Card, Field } from "@/components/ui/OnboardingShell";
import { useAccount } from "@/utils/useAccount";

const YEARS = ["1st Year", "2nd Year", "3rd Year", "4th Year", "Postgraduate"];

export default function DemographicsScreen() {
  const router = useRouter();
  const { user, isAuthenticated, updateUser } = useAppAuth();
  const { isAuthenticated: isConvexAuthed } = useConvexAuth();
  const isReady = Boolean(isAuthenticated && isConvexAuthed && user?.id);

  const params = useLocalSearchParams<{
    emergencyName: string;
    emergencyPhone: string;
  }>();

  const appUser = useAccount(isReady ? {
    clerkId: user!.id,
  } : "skip");

  React.useEffect(() => {
    if (appUser === undefined) return;
    const hasDemographics = appUser?.alias && appUser?.age && appUser?.campus && appUser?.department;
    if (appUser?.onboardingComplete || hasDemographics) {
      router.replace("/(auth)/(tabs)");
    }
  }, [appUser]);

  const completeOnboarding = useMutation(api.users.completeOnboarding);

  const assignedName = appUser?.full_name || user?.full_name || "Student";

  const [alias, setAlias] = useState("");
  const [age, setAge] = useState("");
  const [campus, setCampus] = useState("");
  const [department, setDepartment] = useState("");
  const [year, setYear] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isValid = age.trim() && campus.trim() && department.trim();

  async function handleSubmit() {
    if (!user || !isValid) return;
    setLoading(true);
    setError("");

    try {
      await completeOnboarding({
        userId: user.id,
        alias: alias.trim() || assignedName,
        age: parseInt(age, 10) || 0,
        campus: campus.trim(),
        department: department.trim(),
        year: year.trim() || undefined,
        consentVersion: "1.0",
        consentTimestamp: Date.now(),
        emergencyContactName: params.emergencyName || undefined,
        emergencyContactPhone: params.emergencyPhone || undefined,
      });

      await updateUser({
        ...user,
        onboardingComplete: true,
      });

      // Progress directly to baseline screening
      router.replace("/(auth)/screening");
    } catch (err: any) {
      console.error("Onboarding error:", err);
      setError("Failed to save your information. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <OnboardingShell
      step={4}
      decor="right"
      title="Tell us about you"
      subtitle="Your profile details help us tailor support and resources for your campus journey."
      button={{ title: "Complete & Continue to Screening", onPress: handleSubmit, loading, disabled: !isValid }}
    >
      {/* Your student card, filling in as you type */}
      <View style={styles.preview} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.peek}>
          <Buddy kind="sprout" size={80} />
        </View>
        <View style={styles.avatar}>
          <Text style={styles.initial}>{(alias.trim() || assignedName).charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.who}>
          <Text style={styles.previewName} numberOfLines={1}>{alias.trim() || assignedName}</Text>
          <Text style={styles.previewLine} numberOfLines={1}>{department.trim() || "Your department"}{year.trim() ? `, ${year.trim()}` : ""}</Text>
          <Text style={styles.previewLine} numberOfLines={1}>{campus.trim() || "Your campus"}</Text>
        </View>
      </View>

      <Card>
        <Field first icon="person-outline" label="Preferred Name / Alias (Optional)" value={alias} onChangeText={setAlias} placeholder={assignedName} />
        <Field icon="calendar-outline" label="Age *" value={age} onChangeText={setAge} placeholder="e.g. 20" keyboardType="number-pad" maxLength={3} />
      </Card>
      <Card style={styles.college}>
        <Field first accent="#4B4490" icon="business-outline" label="Campus / College *" value={campus} onChangeText={setCampus} placeholder="e.g. Main Campus" />
        <Field accent="#4B4490" icon="book-outline" label="Department / Major *" value={department} onChangeText={setDepartment} placeholder="e.g. Computer Science" />
      </Card>

      {/* A tap is quicker than typing; tap again to clear, since it's optional */}
      <Text style={styles.yearLabel}>Year of Study (Optional)</Text>
      <View style={styles.years}>
        {YEARS.map((y) => {
          const selected = year === y;
          return (
            <TouchableOpacity
              key={y}
              style={[styles.year, selected && styles.yearOn]}
              onPress={() => setYear(selected ? "" : y)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
            >
              <Text style={[styles.yearText, selected && styles.yearTextOn]}>{y}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  preview: { flexDirection: "row", alignItems: "center", gap: 16, marginTop: 16, marginBottom: 16, padding: 20, borderRadius: 32, borderCurve: "continuous", backgroundColor: "#FBF0D6" },
  peek: { position: "absolute", top: -52, right: 8 },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.charcoal, alignItems: "center", justifyContent: "center" },
  initial: { fontFamily: Theme.fontFamily.bold, fontSize: 28, color: "#FFFFFF" },
  who: { flex: 1, minWidth: 0 },
  previewName: { fontFamily: Theme.fontFamily.bold, fontSize: 20, lineHeight: 26, color: C.ink },
  previewLine: { fontFamily: Theme.fontFamily.medium, fontSize: 14, lineHeight: 20, color: C.muted },
  college: { backgroundColor: "#ECEAF8" },
  yearLabel: { fontFamily: Theme.fontFamily.bold, fontSize: 14, color: C.ink, marginBottom: 8 },
  years: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  year: { minHeight: 44, justifyContent: "center", paddingHorizontal: 16, borderRadius: 999, backgroundColor: "#FBF0D6" },
  yearOn: { backgroundColor: C.charcoal },
  yearText: { fontFamily: Theme.fontFamily.medium, fontSize: 14, color: C.ink },
  yearTextOn: { color: "#FFFFFF" },
  error: { fontFamily: Theme.fontFamily.medium, fontSize: 14, color: "#B91C1C", textAlign: "center" },
});
