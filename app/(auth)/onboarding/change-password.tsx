import React, { useState } from "react";
import { Text, View, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useAppAuth } from "@/utils/auth";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Theme } from "@/constants/Theme";
import { OnboardingShell, Card, Field } from "@/components/ui/OnboardingShell";

export default function ChangePasswordScreen() {
  const router = useRouter();
  const { user, updateUser } = useAppAuth();
  const changePassword = useMutation(api.users.changePassword);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isFormValid = password.length >= 6 && password === confirmPassword;

  async function handleSubmit() {
    if (!isFormValid) {
      if (password.length < 6) {
        setError("Password must be at least 6 characters long.");
      } else if (password !== confirmPassword) {
        setError("Passwords do not match.");
      }
      return;
    }

    setLoading(true);
    setError("");

    try {
      await changePassword({ newPassword: password.trim() });

      if (user) {
        await updateUser({
          ...user,
          is_first_login: false,
        });
      }

      router.replace("/(auth)/onboarding/welcome");
    } catch (err: any) {
      console.error("Failed to update password:", err);
      setError(err.message || "Failed to update password. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <OnboardingShell
      center
      art={<View style={styles.lock}><Ionicons name="key-outline" size={48} color="#FFFFFF" /></View>}
      title="Update Password"
      subtitle="Please choose a new secure password for your account to complete setup."
      button={{ title: "Update & Continue", onPress: handleSubmit, loading, disabled: !isFormValid }}
    >
      <Card>
        <Field first secret icon="lock-closed-outline" label="New Password" value={password} onChangeText={setPassword} placeholder="Minimum 6 characters" />
        <Field secret icon="shield-checkmark-outline" label="Confirm New Password" value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Re-enter new password" />
      </Card>

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  lock: { alignSelf: "center", width: 112, height: 112, borderRadius: 40, backgroundColor: "#2C5140", alignItems: "center", justifyContent: "center", marginTop: 24, marginBottom: 24 },
  error: { fontFamily: Theme.fontFamily.medium, fontSize: 14, color: "#B91C1C", textAlign: "center" },
});
