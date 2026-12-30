import { Slot, useRouter, useSegments } from "expo-router";
import { ConvexProviderWithAuth, ConvexReactClient, useQuery } from "convex/react";
import { useFonts } from "expo-font";
import {
  Urbanist_500Medium,
  Urbanist_600SemiBold,
  Urbanist_800ExtraBold,
} from "@expo-google-fonts/urbanist";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import { View, ActivityIndicator, Platform } from "react-native";
import { StatusBar } from "expo-status-bar";
import { AuthProvider, useAppAuth } from "@/utils/auth";
import { api } from "@/convex/_generated/api";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { BetaNotice } from "@/components/BetaNotice";
import { MoodThemeProvider } from "@/context/MoodThemeContext";
import { AvatarProvider } from "@/context/AvatarContext";
import { LanguageProvider } from "@/context/LanguageContext";
import { VoiceProvider } from "@/context/VoiceContext";

// Web has no `bounces` prop: stop the rubber-band at the ends of the page and of lists
if (Platform.OS === "web" && typeof document !== "undefined") {
  const style = document.createElement("style");
  style.textContent = "* { overscroll-behavior: none; }";
  document.head.appendChild(style);
}

SplashScreen.preventAutoHideAsync();

const convexUrl = process.env.EXPO_PUBLIC_CONVEX_URL;
if (!convexUrl) {
  throw new Error("Missing EXPO_PUBLIC_CONVEX_URL in .env.local");
}

const convex = new ConvexReactClient(convexUrl);

function InitialLayout() {
  const { isAuthenticated, token, logout, isLoading: authLoading, isLoggingOut } = useAppAuth();
  const segments = useSegments();
  const router = useRouter();

  // Active session monitoring
  const isSessionActive = useQuery(
    api.users.checkSessionActive,
    isAuthenticated && token ? { token } : "skip"
  );

  useEffect(() => {
    if (isAuthenticated && isSessionActive === false) {
      logout();
    }
  }, [isAuthenticated, isSessionActive, logout]);

  // OS push notifications: explained permission request, token registration, tap routing.
  usePushNotifications();

  const [fontsLoaded] = useFonts({
    Urbanist_500Medium,
    Urbanist_600SemiBold,
    Urbanist_800ExtraBold,
  });

  useEffect(() => {
    if (authLoading || !fontsLoaded) return;

    const inPublicGroup = (segments as string[]).includes("(public)");
    const inAuthGroup = (segments as string[]).includes("(auth)");

    // Never redirect while logging out — prevents the loop where
    // navigation commits to /(public)/login before isAuthenticated flips to false
    if (!isLoggingOut && isAuthenticated && inPublicGroup) {
      router.replace("/");
    } else if (!isAuthenticated && inAuthGroup) {
      router.replace("/(public)/login");
    }
  }, [isAuthenticated, isLoggingOut, authLoading, segments, fontsLoaded]);

  useEffect(() => {
    if (!authLoading && fontsLoaded) {
      SplashScreen.hideAsync().catch(() => { });
    }
    const timer = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => { });
    }, 2500);
    return () => clearTimeout(timer);
  }, [authLoading, fontsLoaded]);

  if (authLoading || !fontsLoaded) {
    return (
      <View style={{ flex: 1, backgroundColor: "#F7F4F2", justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#33302D" />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <Slot />
      {/* Test builds: one-time notice with what "beta" means and the crisis numbers. */}
      <BetaNotice />
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider convex={convex}>
      <ConvexAuthWrapper />
    </AuthProvider>
  );
}

function ConvexAuthWrapper() {
  const { isLoading, isAuthenticated, token } = useAppAuth();

  const fetchAccessToken = React.useCallback(async () => {
    return token;
  }, [token]);

  const useAuth = React.useCallback(() => {
    return {
      isLoading,
      isAuthenticated,
      fetchAccessToken,
    };
  }, [isLoading, isAuthenticated, fetchAccessToken]);

  return (
    <ConvexProviderWithAuth client={convex} useAuth={useAuth}>
      <LanguageProvider>
        <MoodThemeProvider>
          <AvatarProvider>
            <VoiceProvider>
              <InitialLayout />
            </VoiceProvider>
          </AvatarProvider>
        </MoodThemeProvider>
      </LanguageProvider>
    </ConvexProviderWithAuth>
  );
}
