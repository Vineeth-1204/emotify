import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { Theme } from "@/constants/Theme";
import { useAppAuth } from "@/utils/auth";
import { useQuery, useConvexAuth } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useLanguage } from "@/context/LanguageContext";
import { useAvatar, AvatarGender } from "@/context/AvatarContext";

import { EmotyAvatar } from "@/components/avatar/EmotyAvatar";
import { Ionicons } from "@expo/vector-icons";
import { OnboardingShell, Card, Field, ONBOARDING as C } from "@/components/ui/OnboardingShell";
import { LanguageMenu } from "@/components/ui/LanguageMenu";
import { useAccount } from "@/utils/useAccount";

export default function WelcomeScreen() {
  const router = useRouter();
  const { user, isAuthenticated } = useAppAuth();
  const { isAuthenticated: isConvexAuthed } = useConvexAuth();
  const isReady = Boolean(isAuthenticated && isConvexAuthed && user?.id);

  const { t } = useLanguage();
  const { avatarName, avatarGender, setEmotyPreferences } = useAvatar();
  const dbUser = useAccount(isReady ? { clerkId: user!.id } : "skip");

  const [selectedGender, setSelectedGender] = useState<AvatarGender>(avatarGender || "female");
  const [customName, setCustomName] = useState<string>(avatarName || "Emoty");

  useEffect(() => {
    if (avatarGender) setSelectedGender(avatarGender);
  }, [avatarGender]);

  useEffect(() => {
    if (avatarName) setCustomName(avatarName);
  }, [avatarName]);

  useEffect(() => {
    if (dbUser === undefined) return;
    const hasDemographics = dbUser?.alias && dbUser?.age && dbUser?.campus && dbUser?.department;
    if (dbUser?.onboardingComplete || hasDemographics) {
      router.replace("/(auth)/(tabs)");
    }
  }, [dbUser]);

  const handleContinue = async () => {
    const finalName = customName.trim() || "Emoty";
    const finalGender: AvatarGender = selectedGender === "male" ? "male" : "female";
    try {
      await setEmotyPreferences({
        name: finalName,
        avatarGender: finalGender,
      });
    } catch (e) {
      console.warn("Failed to save Emoty preferences during welcome:", e);
    }
    router.replace("/(auth)/onboarding/consent");
  };

  return (
    <OnboardingShell
      step={1}
      center
      decor
      title={t("onboarding.welcomeTitle")}
      subtitle={t("onboarding.welcomeSubtitle", { name: customName.trim() || "Emoty" })}
      corner={<LanguageMenu />}
      button={{ title: t("onboarding.getStarted"), onPress: handleContinue }}
    >
      {/* The two companions are the choice itself */}
      <Text style={styles.pick}>{t("profile.chooseAvatar")}</Text>
      <View style={styles.choices}>
        {(["female", "male"] as const).map((gender) => {
          const selected = selectedGender === gender;
          const name = t(gender === "female" ? "profile.avatarGirl" : "profile.avatarBoy");
          return (
            <TouchableOpacity
              key={gender}
              style={[styles.choice, { backgroundColor: gender === "female" ? "#FDE8DC" : "#FBF0D6" }, selected && styles.choiceOn]}
              onPress={() => setSelectedGender(gender)}
              accessibilityRole="button"
              accessibilityLabel={`${name}, ${selected ? "selected" : "not selected"}`}
              accessibilityState={{ selected }}
              activeOpacity={0.8}
            >
              <EmotyAvatar gender={gender} size={104} state={selected ? "happy" : "idle"} />
              <View style={styles.choiceLabel}>
                <Text style={styles.choiceText}>{name}</Text>
                {selected && <Ionicons name="checkmark-circle" size={18} color={C.charcoal} />}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      <Card>
        <Field first icon="chatbubble-outline" label={t("profile.companionNameLabel")} value={customName} onChangeText={setCustomName} placeholder="Emoty" maxLength={30} />
      </Card>

      <Card style={styles.before}>
        <Text style={styles.heading}>{t("onboarding.beforeWeBegin")}</Text>
        <Text style={styles.disclaimer}>{t("onboarding.disclaimerCrisis")}</Text>
        <Text style={styles.disclaimer}>{t("onboarding.disclaimerMedical")}</Text>
        <Text style={styles.disclaimer}>{t("onboarding.disclaimerConfidential")}</Text>
      </Card>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  pick: { fontFamily: Theme.fontFamily.bold, fontSize: 16, color: C.ink, textAlign: "center", marginTop: -8, marginBottom: 12 },
  choices: { flexDirection: "row", gap: 12, marginBottom: 16 },
  choice: { flex: 1, alignItems: "center", gap: 12, paddingTop: 20, paddingBottom: 14, borderTopLeftRadius: 100, borderTopRightRadius: 100, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, borderCurve: "continuous", borderWidth: 3, borderColor: "transparent" },
  choiceOn: { borderColor: C.charcoal },
  choiceLabel: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 20 },
  choiceText: { fontFamily: Theme.fontFamily.bold, fontSize: 16, color: C.ink },
  before: { backgroundColor: "#FDE8DC", paddingVertical: 16, marginBottom: 0 },
  heading: { fontFamily: Theme.fontFamily.bold, fontSize: 16, color: C.ink },
  disclaimer: { fontFamily: Theme.fontFamily.medium, fontSize: 13, lineHeight: 20, color: C.ink, marginTop: 8 },
});
