import React, { useCallback, useState } from "react";
import { Alert, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/convex/_generated/api";
import { useThemeColors } from "@/context/MoodThemeContext";
import { useLanguage } from "@/context/LanguageContext";
import { Theme } from "@/constants/Theme";
import { getPushPermissionDetails } from "@/utils/notifications";
import { requestPushSetup } from "@/hooks/usePushNotifications";
import { phoneNotificationState, testResultKey, type PermissionDetails } from "@/common/pushRegistration";

class PushStatusErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: any) {
    console.warn("[PUSH] PushStatusRow rendered fallback due to error:", error);
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

/**
 * Profile -> Phone notifications: shows whether this phone can receive Emotify notifications,
 * offers the right fix (turn on, open settings, try again) and a test notification whose
 * delivery result is shown here. Only the student's own status; no tokens are shown.
 */
export function PushStatusRow() {
  return (
    <PushStatusErrorBoundary>
      <PushStatusContent />
    </PushStatusErrorBoundary>
  );
}

function PushStatusContent() {
  const colors = useThemeColors();
  const { t } = useLanguage();
  const { isAuthenticated } = useConvexAuth();
  const status = useQuery(api.pushTokens.getMyPushStatus, isAuthenticated ? {} : "skip");
  const sendTest = useMutation(api.pushNotifications.sendMyTestNotification);
  const [permission, setPermission] = useState<PermissionDetails | null>(null);
  const [working, setWorking] = useState(false);

  const refresh = useCallback(() => {
    getPushPermissionDetails().then(setPermission).catch(() => setPermission(null));
  }, []);
  useFocusEffect(refresh);

  const state = phoneNotificationState(permission, status?.deviceCount);
  const lastProblem = status?.lastEvent && status.lastEvent.status !== "ok" ? status.lastEvent : null;

  const fix = async () => {
    if (state === "blocked") {
      Linking.openSettings().catch(() => {});
      return;
    }
    setWorking(true);
    try {
      await requestPushSetup();
    } finally {
      setWorking(false);
      refresh();
    }
  };

  const test = async () => {
    setWorking(true);
    try {
      await sendTest({});
      Alert.alert(
        t("notifications.phone.testSentTitle", { defaultValue: "Test sent" }),
        t("notifications.phone.testSentBody", { defaultValue: "A test notification should appear within a minute. The result is shown here." })
      );
    } catch (error: any) {
      Alert.alert(
        t("notifications.phone.testFailedTitle", { defaultValue: "Couldn't send a test" }),
        String(error?.message || "").split("\n")[0] || t("notifications.phone.testFailedTitle", { defaultValue: "Couldn't send a test" })
      );
    } finally {
      setWorking(false);
    }
  };

  const tone = state === "on" ? "#16A34A" : state === "unknown" ? colors.textSecondary : "#D97706";
  const action =
    state === "blocked"
      ? t("notifications.phone.openSettings", { defaultValue: "Open settings" })
      : state === "off"
      ? t("notifications.phone.turnOn", { defaultValue: "Turn on" })
      : state === "not_registered"
      ? t("notifications.phone.retry", { defaultValue: "Try again" })
      : null;

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <View style={styles.left}>
          <Ionicons name="notifications-outline" size={18} color={colors.textSecondary} style={{ marginRight: 12 }} />
          <Text style={[styles.label, { color: colors.text }]}>{t("notifications.phone.label", { defaultValue: "Phone notifications" })}</Text>
        </View>
        <Text style={[styles.value, { color: tone }]}>
          {t(`notifications.phone.state.${state}`, { defaultValue: state === "on" ? "On" : state === "off" ? "Off" : state === "blocked" ? "Blocked" : state === "not_registered" ? "Not set up" : "Checking…" })}
        </Text>
      </View>
      {state !== "on" && state !== "unknown" && (
        <Text style={[styles.note, { color: colors.textSecondary }]}>
          {t(`notifications.phone.help.${state}`, {
            defaultValue:
              state === "blocked"
                ? "Notifications are turned off for Emotify in your phone settings."
                : state === "off"
                ? "Turn on notifications to get reminders and updates on this phone."
                : "This phone hasn't finished setting up notifications yet.",
          })}
          {lastProblem ? ` (${lastProblem.stage}: ${lastProblem.errorCode || lastProblem.status})` : ""}
        </Text>
      )}
      {status?.lastTest && (
        <Text style={[styles.note, { color: colors.textSecondary }]}>
          {t("notifications.phone.lastTest", { defaultValue: "Last test" })}: {t(`notifications.phone.result.${testResultKey(status.lastTest.pushStatus)}`, { defaultValue: status.lastTest.pushStatus || "unknown" })}
          {status.lastTest.pushError ? ` (${status.lastTest.pushError})` : ""}
        </Text>
      )}
      <View style={styles.actions}>
        {action && (
          <Pressable onPress={fix} disabled={working} accessibilityRole="button" style={[styles.button, { backgroundColor: colors.primary }]}>
            <Text style={styles.buttonText}>{action}</Text>
          </Pressable>
        )}
        {state === "on" && (
          <Pressable onPress={test} disabled={working} accessibilityRole="button" style={[styles.button, styles.outline, { borderColor: colors.primary }]}>
            <Text style={[styles.buttonText, { color: colors.primary }]}>{t("notifications.phone.sendTest", { defaultValue: "Send a test notification" })}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingVertical: 13, paddingHorizontal: 14, gap: 6 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  left: { flexDirection: "row", alignItems: "center", flexShrink: 1 },
  label: { fontFamily: Theme.fontFamily.bold, fontSize: 14 },
  value: { fontFamily: Theme.fontFamily.bold, fontSize: 14, textAlign: "right" },
  note: { fontFamily: Theme.fontFamily.medium, fontSize: 12, lineHeight: 17 },
  actions: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  button: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  outline: { borderWidth: 1, backgroundColor: "transparent" },
  buttonText: { color: "#FFFFFF", fontFamily: Theme.fontFamily.bold, fontSize: 13 },
});
