import { useRouter } from "expo-router";
import { useAppAuth } from "@/utils/auth";
import { useConvexAuth, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import React, { useState, useEffect, useCallback } from "react";
import { View, ActivityIndicator, StyleSheet, AppState } from "react-native";
import { Colors } from "@/constants/Colors";
import { OpeningAnimation } from "@/components/ui/OpeningAnimation";
import * as SecureStore from "expo-secure-store";
import { getLocalDateString } from "@/utils/date";
import { useAccount } from "@/utils/useAccount";

// Module-level tracking for cold starts (resets on app process kill)
let hasPlayedThisSession = false;

export default function Index() {
  const router = useRouter();
  const { isAuthenticated, user } = useAppAuth();

  // Asking before Convex has accepted the sign-in gets "Unauthenticated" back.
  const { isAuthenticated: isConvexAuthed } = useConvexAuth();

  const dbUser = useAccount(isAuthenticated && isConvexAuthed && user?.id ? { clerkId: user.id } : "skip"
  );

  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [isCheckComplete, setIsCheckComplete] = useState(false);

  const dismissVideo = useCallback(async () => {
    setIsVideoPlaying(false);
    hasPlayedThisSession = true;
    try {
      const todayStr = getLocalDateString();
      await SecureStore.setItemAsync("last_played_video_date", todayStr);
    } catch (e) {
      console.error("Failed to store video played date:", e);
    }
  }, []);

  // Check play frequency conditions on mount
  useEffect(() => {
    async function checkVideoPlayback() {
      try {
        const todayStr = getLocalDateString();
        const lastPlayedDate = await SecureStore.getItemAsync("last_played_video_date");

        if (!hasPlayedThisSession || lastPlayedDate !== todayStr) {
          setIsVideoPlaying(true);
        }
      } catch (e) {
        console.error("Failed to check video playback conditions:", e);
      } finally {
        setIsCheckComplete(true);
      }
    }
    checkVideoPlayback();
  }, []);

  // Listen to AppState changes (play again if resuming from background on a new day)
  useEffect(() => {
    const handleAppStateChange = async (nextAppState: string) => {
      if (nextAppState === "active") {
        try {
          const todayStr = getLocalDateString();
          const lastPlayedDate = await SecureStore.getItemAsync("last_played_video_date");
          if (lastPlayedDate !== todayStr) {
            setIsVideoPlaying(true);
          }
        } catch (e) {
          console.error("Failed to check date on foreground app resume:", e);
        }
      }
    };

    const subscription = AppState.addEventListener("change", handleAppStateChange);
    return () => {
      subscription.remove();
    };
  }, []);

  // Handle redirection after video finishes/skips and dbUser finishes loading
  useEffect(() => {
    // Wait until video has finished playing and frequency check is complete
    if (isVideoPlaying || !isCheckComplete) return;

    // If authenticated, wait until dbUser loads
    if (isAuthenticated) {
      if (dbUser === undefined) return; // wait for query

      const hasDemographics = dbUser?.alias && dbUser?.age && dbUser?.campus && dbUser?.department;
      const onboardingComplete = dbUser?.onboardingComplete || !!hasDemographics;

      if (dbUser?.is_first_login) {
        router.replace("/(auth)/onboarding/change-password");
      } else if (onboardingComplete) {
        if (!dbUser?.screeningComplete) {
          router.replace("/(auth)/screening");
        } else {
          router.replace("/(auth)/(tabs)");
        }
      } else {
        router.replace("/(auth)/onboarding/welcome");
      }
    } else {
      // Signed out: the intro once, on first launch, then login
      SecureStore.getItemAsync("intro_seen")
        .catch(() => null)
        .then((seen) => router.replace(seen ? "/(public)/login" : ("/(public)/intro" as any)));
    }
  }, [isVideoPlaying, isCheckComplete, isAuthenticated, dbUser]);

  // The opening animation (tap to skip)
  if (isVideoPlaying) {
    return <OpeningAnimation onDone={dismissVideo} />;
  }

  // Loading indicator while checking status or fetching user data
  return (
    <View style={styles.loadingContainer}>
      <ActivityIndicator size="large" color={Colors.primary || "#33302D"} />
    </View>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.background || "#FFFFFF",
  },
});
