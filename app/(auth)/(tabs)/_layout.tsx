import React, { useState } from "react";
import { useRouter } from "expo-router";
import { TopTabs } from "expo-router/js-top-tabs";
import { useThemeColors } from "@/context/MoodThemeContext";
import { Colors } from "@/constants/Colors";
import { Theme } from "@/constants/Theme";
import { Ionicons } from "@expo/vector-icons";
import { useAppAuth } from "@/utils/auth";
import { useQuery, useMutation, useConvexAuth } from "convex/react";
import { api } from "@/convex/_generated/api";
import { View, Text, StyleSheet, ColorValue, Linking, Alert, Platform, TouchableOpacity, ScrollView } from "react-native";
import { Button } from "@/components/ui/Button";
import { LiquidTabBar } from "@/components/ui/LiquidTabBar";

import { EmotyPresence } from "@/components/avatar/EmotyPresence";
import { getEmotyPresence } from "@/common/emotyPresence";

import { useLanguage } from "@/context/LanguageContext";
import { CRISIS_RESOURCES, HELPLINE_DIAL_URL, EMERGENCY_DIAL_URL } from "@/common/crisisResources";
import { useAccount } from "@/utils/useAccount";

function TabIcon({ name, color, focused }: { name: string; color: ColorValue; focused: boolean }) {
  return <Ionicons name={(focused ? name : `${name}-outline`) as keyof typeof Ionicons.glyphMap} size={22} color={color as string} />;
}

export default function TabLayout() {
  const { user, isAuthenticated, logout } = useAppAuth();
  const { isAuthenticated: isConvexAuthed } = useConvexAuth();
  const isReady = Boolean(isAuthenticated && isConvexAuthed && user?.id);

  const router = useRouter();
  const [dismissedEmergency, setDismissedEmergency] = useState(false);
  const colors = useThemeColors();
  const { t } = useLanguage();

  const appUser = useAccount(isReady ? {
    clerkId: user!.id,
  } : "skip");

  // Minimal server-derived gate (no triage record, level or ids reach the app).
  const safetyStatus = useQuery(api.triage.getMySafetyStatus, isReady ? {} : "skip");

  const createCounsellorRequest = useMutation(api.counsellorRequests.create);
  const recordEmergencyDismissal = useMutation(api.alerts.recordEmergencyScreenDismissal);

  React.useEffect(() => {
    if (safetyStatus?.forceRetest) {
      router.replace("/(auth)/screening");
    }
  }, [safetyStatus?.forceRetest]);

  const isEmergency = !!safetyStatus?.crisis && !dismissedEmergency;

  const handleTalkToCounselor = async () => {
    if (!user) return;
    try {
      // Canonical counselor request record (server notifies staff and links the latest triage)
      const res = await createCounsellorRequest({
        sourceType: "emergency_modal",
        situation_text: "Student requested immediate counselor contact from emergency modal",
        returnOutcome: true,
      });

      const outcome = res as unknown as { deduplicated?: boolean; deliveryStatus?: string };

      if (outcome && typeof outcome === "object" && outcome.deduplicated && outcome.deliveryStatus === "notified") {
        Alert.alert(
          "Care Team Told Again",
          "You already have an open request, and we've let your care team know again that you'd like to talk now. They will reach out to you as soon as they can."
        );
      } else if (outcome && typeof outcome === "object" && outcome.deduplicated && outcome.deliveryStatus !== "no_active_staff") {
        Alert.alert(
          "Request Already Active",
          "You already have an active request for counselor support. Our care team has your details and will reach out to you shortly."
        );
      } else if (outcome && typeof outcome === "object" && outcome.deliveryStatus === "no_active_staff") {
        Alert.alert(
          "Support Request Received",
          `Your request has been recorded. Our counselors are currently offline. If you need urgent support right now, please call ${CRISIS_RESOURCES.helplineName} on ${CRISIS_RESOURCES.helplineNumber} or emergency services on ${CRISIS_RESOURCES.emergencyNumber}.`
        );
      } else {
        Alert.alert("Request Sent", "A counselor has been notified and will reach out to you shortly.");
      }
    } catch (err: any) {
      Alert.alert("Request Error", err.message || "Failed to submit request.");
    }
  };

  if (isEmergency) {
    // Safety screen keeps the base palette; the decorative mood theme never applies here.
    const safetyColors = Colors;
    return (
      <View style={[styles.container, { backgroundColor: '#FDF1E7' }]}>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={() => {
            setDismissedEmergency(true);
            // Counsellors can see that the student closed the safety screen.
            recordEmergencyDismissal({}).catch((err) => console.warn("Failed to record dismissal:", err));
          }}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <Ionicons name="close" size={24} color={safetyColors.textSecondary} />
        </TouchableOpacity>
        <ScrollView contentContainerStyle={styles.safetyContent} bounces={false} overScrollMode="never">
          <EmotyPresence presence={{ ...getEmotyPresence({ scene: "safety" }), line: null }} layout="stacked" size="lg" />
          <Text style={[styles.emergencyTitle, { color: safetyColors.text }]} accessibilityRole="header">
            {t("screening.result.immediateSafety.heading")}
          </Text>
          <Text style={[styles.emergencyText, { color: safetyColors.textSecondary }]}>
            If you're in danger now, call 112.
          </Text>

          <View style={styles.safetyActions}>
            <Button
              title={`Call Emergency (${CRISIS_RESOURCES.emergencyNumber})`}
              onPress={() => Linking.openURL(EMERGENCY_DIAL_URL)}
            />
            <View style={styles.safetyRow}>
              <Button
                title={`${CRISIS_RESOURCES.helplineName} ${CRISIS_RESOURCES.helplineNumber}`}
                onPress={() => Linking.openURL(HELPLINE_DIAL_URL)}
                variant="outline"
                size="sm"
                style={[styles.safetyHalf, styles.tintBlue]}
              />
              {appUser?.emergencyContactPhone && (
                <Button
                  title={`Call ${appUser.emergencyContactName || 'Contact'}`}
                  onPress={() => Linking.openURL(`tel:${appUser.emergencyContactPhone}`)}
                  variant="outline"
                  size="sm"
                  style={[styles.safetyHalf, styles.tintCream]}
                />
              )}
            </View>
            <Button title="Talk to Counsellor Now" onPress={handleTalkToCounselor} variant="outline" style={styles.tintLilac} />
          </View>

          <TouchableOpacity
            style={styles.groundingLink}
            accessibilityRole="button"
            onPress={() => router.push({
              pathname: "/(auth)/tools/grounding",
              // The server links the latest triage to crisis-blocker sessions.
              params: { sourceType: "crisis_blocker" }
            } as any)}
          >
            <Text style={[styles.groundingText, { color: safetyColors.text }]}>Try a grounding exercise</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  const isScreeningComplete = (!!appUser?.screeningComplete) && !safetyStatus?.forceRetest;

  // A real pager: the next page comes into view under the finger
  return (
    <TopTabs tabBarPosition="bottom" tabBar={(props) => <LiquidTabBar {...props} />}>
      <TopTabs.Screen
        name="index"
        options={{
          title: t("nav.home"),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="home" color={color} focused={focused} />
          ),
        }}
      />
      {/* Out of reach (bar and swipe) until screening is done */}
      <TopTabs.Protected guard={isScreeningComplete}>
        <TopTabs.Screen
        name="tools"
        options={{
          title: t("nav.tools"),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="apps" color={color} focused={focused} />
          ),
        }}
      />
        <TopTabs.Screen
        name="insights"
        options={{
          title: t("nav.insights"),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="stats-chart" color={color} focused={focused} />
          ),
        }}
      />
      </TopTabs.Protected>
      <TopTabs.Screen
        name="profile"
        options={{
          title: t("nav.profile"),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="person" color={color} focused={focused} />
          ),
        }}
      />
    </TopTabs>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  emergencyTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 20,
    textAlign: 'center',
    marginTop: 16,
  },
  emergencyText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 24,
  },
  safetyContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  safetyActions: { width: '100%', maxWidth: 360, gap: 10 },
  safetyRow: { flexDirection: 'row', gap: 10 },
  safetyHalf: { flex: 1, minHeight: 44, paddingHorizontal: 8 },
  groundingLink: { minHeight: 44, justifyContent: 'center', marginTop: 16, paddingHorizontal: 20, borderRadius: 22, backgroundColor: '#DCEBD3' },
  tintBlue: { backgroundColor: '#D6EAF5', borderWidth: 0 },
  tintCream: { backgroundColor: '#FBE7B5', borderWidth: 0 },
  tintLilac: { backgroundColor: '#E2DEF8', borderWidth: 0 },
  groundingText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 13,
  },
  closeButton: {
    position: 'absolute',
    top: 44,
    right: 14,
    padding: 10,
    zIndex: 10,
  }
});
