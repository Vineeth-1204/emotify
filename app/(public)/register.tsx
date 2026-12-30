import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TextInputProps,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  ScrollView,
  BackHandler,
  useWindowDimensions,
} from "react-native";
import { useAppAuth } from "@/utils/auth";
import { useRouter } from "expo-router";
import { Theme } from "@/constants/Theme";
import { Ionicons } from "@expo/vector-icons";
import Reanimated, { FadeInRight } from "react-native-reanimated";
import { useKeyboardLift } from "@/components/ui/useKeyboardLift";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Decor } from "@/components/svg/Decor";
import { PressScale } from "@/components/ui/PressScale";
import { toMobile } from "@/utils/phone";

/** One row of a grouped form card: icon chip, input and, for passwords, a show/hide button. */
function Field({ icon, secret, ...props }: TextInputProps & { icon: keyof typeof Ionicons.glyphMap; secret?: boolean }) {
  const [shown, setShown] = useState(false);
  return (
    <View style={styles.field}>
      <View style={styles.chip}>
        <Ionicons name={icon} size={16} color="#FFFFFF" />
      </View>
      <TextInput
        style={styles.textInput}
        placeholderTextColor="#5E6B62"
        accessibilityLabel={props.placeholder}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry={secret && !shown}
        {...props}
      />
      {secret && (
        <TouchableOpacity onPress={() => setShown(!shown)} style={styles.eyeIcon} accessibilityRole="button" accessibilityLabel={shown ? "Hide password" : "Show password"}>
          <Ionicons name={shown ? "eye-off-outline" : "eye-outline"} size={20} color="#5E6B62" />
        </TouchableOpacity>
      )}
    </View>
  );
}

export default function RegisterScreen() {
  const { register } = useAppAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const keyboardLift = useKeyboardLift(8);
  const width = Math.min(useWindowDimensions().width, 420);

  const [fullName, setFullName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [step, setStep] = useState(1);
  const detailsValid = fullName.trim().length >= 2 && mobileNumber.length === 10;

  function goBack() {
    if (step === 2) {
      setError("");
      setStep(1);
    } else {
      router.back();
    }
  }

  // Android's back button steps back through the form before leaving it
  React.useEffect(() => {
    if (step === 1) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setError("");
      setStep(1);
      return true;
    });
    return () => sub.remove();
  }, [step]);

  async function handleRegister() {
    const cleanName = fullName.trim();
    const cleanMobile = toMobile(mobileNumber);
    const cleanEmail = email.trim();

    if (!cleanName || cleanName.length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }

    if (cleanMobile.length !== 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }

    if (!password || password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match. Please re-enter.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const result = await register({
        full_name: cleanName,
        mobile_number: cleanMobile,
        password,
        email: cleanEmail || undefined,
      });

      if (result.error) {
        setError(result.error);
        setLoading(false);
      } else {
        // Successful registration sets auth context and routes to onboarding
        router.replace("/(auth)/onboarding/welcome" as any);
      }
    } catch (err: any) {
      console.error("Registration error:", err);
      setError(err.message || "Failed to create account. Please try again.");
      setLoading(false);
    }
  }

  const isFormValid =
    fullName.trim().length >= 2 &&
    mobileNumber.length === 10 &&
    password.length >= 6 &&
    confirmPassword.length >= 6;

  // Typing again clears the last error
  const edit = (set: (v: string) => void) => (v: string) => {
    set(v);
    if (error) setError("");
  };

  const canContinue = step === 1 ? detailsValid : isFormValid && !loading;

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <Reanimated.View style={[styles.keyboardView, keyboardLift]}>
        <View style={[styles.content, { paddingTop: insets.top + 12, paddingBottom: Math.max(16, insets.bottom + 8) }]}>
          <Decor width={width} leaves={false} sunTop={insets.top + 68} />
          <View style={styles.topBar}>
            <TouchableOpacity onPress={goBack} style={styles.backButton} accessibilityRole="button" accessibilityLabel="Back">
              <Ionicons name="arrow-back" size={20} color="#1F2A24" />
            </TouchableOpacity>
            <View style={styles.progress} accessibilityLabel={`Step ${step} of 2`}>
              <View style={[styles.bar, styles.barOn]} />
              <View style={[styles.bar, step === 2 && styles.barOn]} />
            </View>
          </View>

          <ScrollView bounces={false} overScrollMode="never" contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Reanimated.View key={step} entering={FadeInRight.duration(300)}>
              <Text style={styles.title}>{step === 1 ? "First, about you" : "Now, a password"}</Text>
              <Text style={styles.subtitle}>
                {step === 1 ? "You'll sign in with your mobile number." : "At least 6 characters. Only you should know it."}
              </Text>

              <View style={styles.fields}>
                {step === 1 ? (
                  <>
                    <Field icon="person-outline" placeholder="Full name" value={fullName} onChangeText={edit(setFullName)} autoCapitalize="words" autoComplete="name" />
                    <Field icon="call-outline" placeholder="Mobile number" value={mobileNumber} onChangeText={edit((v) => setMobileNumber(toMobile(v)))} keyboardType="phone-pad" />
                    <Field icon="mail-outline" placeholder="Email (optional)" value={email} onChangeText={edit(setEmail)} keyboardType="email-address" autoComplete="email" />
                  </>
                ) : (
                  <>
                    <Field icon="lock-closed-outline" placeholder="Password" value={password} onChangeText={edit(setPassword)} secret />
                    <Field icon="shield-checkmark-outline" placeholder="Confirm password" value={confirmPassword} onChangeText={edit(setConfirmPassword)} secret />
                  </>
                )}
              </View>

              {error ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}
            </Reanimated.View>

            {/* pushes the button to the bottom; inside the scroll so it never covers a field */}
            <View style={styles.spacer} />

          <PressScale
            style={[styles.primaryButton, !canContinue && styles.disabledButton]}
            onPress={step === 1 ? () => setStep(2) : handleRegister}
            disabled={!canContinue}
            accessibilityRole="button"
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryButtonText}>{step === 1 ? "Continue" : "Create Account"}</Text>
            )}
          </PressScale>

          {step === 1 ? (
            <TouchableOpacity style={styles.linkTap} onPress={() => router.push("/(public)/login" as any)} accessibilityRole="link">
              <Text style={styles.switchText}>
                Already have an account? <Text style={styles.link}>Sign In</Text>
              </Text>
            </TouchableOpacity>
          ) : (
            <Text style={styles.footerText}>Your data is strictly encrypted and protected by student privacy standards.</Text>
          )}
          </ScrollView>
        </View>
      </Reanimated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FDFBF6' },
  keyboardView: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  progress: { flex: 1, flexDirection: 'row', gap: 8 },
  bar: { flex: 1, height: 6, borderRadius: 3, backgroundColor: '#D5DDD3' },
  barOn: { backgroundColor: '#2C5140' },
  spacer: { flexGrow: 1, minHeight: 24 },
  scrollContent: { flexGrow: 1, paddingTop: 24, paddingBottom: 16 },
  content: { flex: 1, width: '100%', maxWidth: 420, alignSelf: 'center', paddingHorizontal: 24 },
  backButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', ...Theme.shadows.secondary },
  title: { fontFamily: Theme.fontFamily.bold, fontSize: 32, color: '#1F2A24', marginTop: 32, marginBottom: 8 },
  subtitle: { fontFamily: Theme.fontFamily.medium, fontSize: 16, lineHeight: 24, color: '#5E6B62', marginBottom: 24 },
  fields: { gap: 12, marginBottom: 16 },
  field: { flexDirection: 'row', alignItems: 'center', height: 64, gap: 12, paddingHorizontal: 16, borderRadius: 24, borderCurve: 'continuous', backgroundColor: '#E7EFE2' },
  chip: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#2C5140', alignItems: 'center', justifyContent: 'center' },
  textInput: { flex: 1, height: '100%', minWidth: 0, fontFamily: Theme.fontFamily.medium, fontSize: 16, color: '#1F2A24' },
  eyeIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
  errorBox: { backgroundColor: '#FEF2F2', padding: 12, borderRadius: 12, marginBottom: 12 },
  errorText: { fontFamily: Theme.fontFamily.medium, fontSize: 14, color: '#B91C1C' },
  primaryButton: { backgroundColor: '#33302D', height: 56, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  disabledButton: { opacity: 0.45 },
  primaryButtonText: { fontFamily: Theme.fontFamily.bold, fontSize: 16, color: '#FFFFFF' },
  linkTap: { minHeight: 44, marginTop: 8, alignItems: 'center', justifyContent: 'center' },
  switchText: { fontFamily: Theme.fontFamily.medium, fontSize: 14, color: '#5E6B62' },
  link: { fontFamily: Theme.fontFamily.bold, color: '#2C5140' },
  footerText: { fontFamily: Theme.fontFamily.medium, fontSize: 12, lineHeight: 16, color: '#5E6B62', textAlign: 'center', marginTop: 12, minHeight: 40, paddingHorizontal: 16 },
});
