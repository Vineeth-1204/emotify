import React, { useState } from "react";
import { Alert,
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Animated,
  TouchableOpacity,
  useWindowDimensions,
  ScrollView,
} from "react-native";
import { useAppAuth } from "@/utils/auth";
import { useRouter } from "expo-router";
import { Theme } from "@/constants/Theme";
import * as SecureStore from "expo-secure-store";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

import { useLanguage } from "@/context/LanguageContext";

import { DEMO_MOBILE, DEMO_PASSWORD, prepareDemoStudent } from "@/utils/demo";

import Reanimated, { FadeInDown } from "react-native-reanimated";
import { toMobile } from "@/utils/phone";
import { PressScale } from "@/components/ui/PressScale";
import { LanguageMenu } from "@/components/ui/LanguageMenu";
import { Decor } from "@/components/svg/Decor";

export default function LoginScreen() {
  const { login, loginWithBiometrics, biometricsEnabled } = useAppAuth();
  const [demoBusy, setDemoBusy] = React.useState(false);

  const startDemo = async () => {
    setDemoBusy(true);
    try {
      await prepareDemoStudent();
      const res = await login(DEMO_MOBILE, DEMO_PASSWORD);
      if (res.error) Alert.alert("Demo", res.error);
    } catch (e: any) {
      console.warn("Demo mode failed:", e);
      Alert.alert("Demo", e.message);
    } finally {
      setDemoBusy(false);
    }
  };
  const { t } = useLanguage();
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [biometricLoading, setBiometricLoading] = useState(false);
  const [error, setError] = useState("");
  const [remember, setRemember] = useState(true);

  React.useEffect(() => {
    SecureStore.getItemAsync("remembered_mobile")
      .then((saved) => saved && setPhone((typed) => typed || saved))
      .catch(() => {});
  }, []);

  const fadeAnim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, []);

  async function handleLogin() {
    if (!phone.trim() || !password.trim()) return;
    setLoading(true);
    setError("");

    try {
      const result = await login(phone.trim(), password.trim(), remember);
      if (result.error) {
        setError(result.error);
      }
    } catch (err: any) {
      console.error("Login error:", err);
      setError(err.message || t("auth.genericError"));
    } finally {
      setLoading(false);
    }
  }

  async function handleBiometricLogin() {
    setBiometricLoading(true);
    setError("");
    try {
      const result = await loginWithBiometrics();
      if (result && result.error) {
        setError(result.error);
      }
    } catch (err: any) {
      console.error("Biometric login error:", err);
      setError(t("auth.genericError"));
    } finally {
      setBiometricLoading(false);
    }
  }

  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const width = Math.min(window.width, 420);

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />


      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView bounces={false} overScrollMode="never"
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
            <Decor width={width} sunburst={false} />

            <Reanimated.View entering={FadeInDown.duration(300)} style={[styles.sheet, { paddingBottom: Math.max(24, insets.bottom + 16) + 48 }]}>
              {/* Keeps the greeting with the form, low on the screen within thumb reach */}
              {/* never shorter than the language button above the title */}
              <View style={[styles.spacer, { minHeight: insets.top + 72 }]} />
              <Text style={styles.title}>{t("auth.greeting")}</Text>

              <View style={styles.fields}>
                <View style={styles.field}>
                  <View style={[styles.chip, { backgroundColor: '#2C5140' }]}>
                    <Ionicons name="call-outline" size={16} color="#FFFFFF" />
                  </View>
                  <TextInput
                    style={styles.textInput}
                    value={phone}
                    onChangeText={(v) => setPhone(toMobile(v))}
                    placeholder="Mobile number"
                    accessibilityLabel="Mobile number"
                    placeholderTextColor="#5E6B62"
                    keyboardType="phone-pad"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
                <View style={styles.field}>
                  <View style={[styles.chip, { backgroundColor: '#2C5140' }]}>
                    <Ionicons name="lock-closed-outline" size={16} color="#FFFFFF" />
                  </View>
                  <TextInput
                    style={styles.textInput}
                    value={password}
                    onChangeText={setPassword}
                    placeholder={t("auth.password")}
                    accessibilityLabel={t("auth.password")}
                    placeholderTextColor="#5E6B62"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    style={styles.eyeIcon}
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                  >
                    <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={20} color="#5E6B62" />
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                style={styles.remember}
                onPress={() => setRemember(!remember)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: remember }}
              >
                <View style={[styles.checkbox, remember && styles.checkboxOn]}>
                  {remember && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                </View>
                <Text style={styles.rememberText}>{t("auth.rememberMe")}</Text>
              </TouchableOpacity>

              {error ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              <PressScale
                style={[styles.primaryButton, (!phone.trim() || !password.trim()) && styles.disabledButton]}
                onPress={handleLogin}
                disabled={loading || !phone.trim() || !password.trim()}
                accessibilityRole="button"
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryButtonText}>{t("auth.signIn")}</Text>
                )}
              </PressScale>

              <TouchableOpacity style={[styles.linkTap, styles.centered]} onPress={() => router.push("/(public)/register" as any)} accessibilityRole="link">
                <Text style={styles.link}>Create account</Text>
              </TouchableOpacity>

              {biometricsEnabled ? (
                <>
                  <View style={styles.orRow}>
                    <View style={styles.orLine} />
                    <Text style={styles.orText}>or</Text>
                    <View style={styles.orLine} />
                  </View>
                  <PressScale style={styles.biometricButton} onPress={handleBiometricLogin} disabled={biometricLoading} accessibilityRole="button">
                    {biometricLoading ? (
                      <ActivityIndicator color="#33302D" />
                    ) : (
                      <>
                        <Ionicons name="finger-print-outline" size={24} color="#33302D" />
                        <Text style={styles.biometricText}>{t("profile.biometricLogin")}</Text>
                      </>
                    )}
                  </PressScale>
                </>
              ) : null}

              {__DEV__ && (
                <TouchableOpacity style={[styles.linkTap, styles.centered, { marginTop: 24 }]} onPress={startDemo} disabled={demoBusy} testID="try-demo" accessibilityRole="button">
                  <Text style={styles.link}>{demoBusy ? "Starting demo..." : "Try demo"}</Text>
                </TouchableOpacity>
              )}
            </Reanimated.View>
            <LanguageMenu />
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FDFBF6' },
  keyboardView: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  content: { flex: 1, width: '100%', maxWidth: 420, alignSelf: 'center' },
  spacer: { flexGrow: 1, minHeight: 64 },
  sheet: { flexGrow: 1, paddingHorizontal: 24 },
  title: { fontFamily: Theme.fontFamily.bold, fontSize: 32, lineHeight: 40, color: '#1F2A24', textAlign: 'center', paddingHorizontal: 24, marginBottom: 32 },
  fields: { gap: 12, marginBottom: 4 },
  remember: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, alignSelf: 'flex-start', paddingHorizontal: 4, marginBottom: 8 },
  checkbox: { width: 22, height: 22, borderRadius: 7, borderWidth: 2, borderColor: '#5E6B62', alignItems: 'center', justifyContent: 'center' },
  checkboxOn: { backgroundColor: '#2C5140', borderColor: '#2C5140' },
  rememberText: { fontFamily: Theme.fontFamily.medium, fontSize: 14, color: '#1F2A24' },
  field: { flexDirection: 'row', alignItems: 'center', height: 64, gap: 12, paddingHorizontal: 16, borderRadius: 24, borderCurve: 'continuous', backgroundColor: '#E7EFE2' },
  chip: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  textInput: { flex: 1, height: '100%', minWidth: 0, fontFamily: Theme.fontFamily.medium, fontSize: 16, color: '#1F2A24' },
  eyeIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
  errorBox: { backgroundColor: '#FEF2F2', padding: 12, borderRadius: 12, marginBottom: 12 },
  errorText: { fontFamily: Theme.fontFamily.medium, fontSize: 14, color: '#B91C1C' },
  linkTap: { minHeight: 44, justifyContent: 'center' },
  link: { fontFamily: Theme.fontFamily.bold, fontSize: 14, color: '#2C5140' },
  primaryButton: { backgroundColor: '#33302D', height: 56, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  centered: { alignSelf: 'center', marginTop: 8 },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 24 },
  orLine: { flex: 1, height: 1, backgroundColor: '#D3DFCE' },
  orText: { fontFamily: Theme.fontFamily.medium, fontSize: 14, color: '#5E6B62' },
  biometricButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 56, borderRadius: 999, borderWidth: 1.5, borderColor: '#33302D' },
  biometricText: { fontFamily: Theme.fontFamily.bold, fontSize: 16, color: '#33302D' },
  disabledButton: { opacity: 0.45 },
  primaryButtonText: { fontFamily: Theme.fontFamily.bold, fontSize: 16, color: '#FFFFFF' },
});
