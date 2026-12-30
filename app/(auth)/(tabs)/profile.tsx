import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Alert, TouchableOpacity, ViewStyle, TextStyle, Switch, Linking, TextInput, KeyboardAvoidingView, Platform } from "react-native";
import { useAppAuth } from "@/utils/auth";
import { useQuery, useMutation, useConvexAuth } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useThemeColors, useStyles } from "@/context/MoodThemeContext";
import { Theme } from "@/constants/Theme";
import { Ionicons } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { useRouter } from "expo-router";
import { PushStatusRow } from "@/components/PushStatusRow";
import * as SecureStore from "expo-secure-store";
import * as LocalAuthentication from "expo-local-authentication";
import { useAvatar, AvatarGender } from "@/context/AvatarContext";
import { EmotyAvatar } from "@/components/avatar/EmotyAvatar";
import { useLanguage } from "@/context/LanguageContext";
import { useVoice } from "@/context/VoiceContext";
import { VoiceSettingsModal } from "@/components/voice/VoiceSettingsModal";
import { EmotyPreferencesSection } from "@/components/profile/EmotyPreferencesSection";
import { MyCounsellorSection } from "@/components/profile/MyCounsellorSection";
import { CRISIS_RESOURCES, HELPLINE_DIAL_URL, EMERGENCY_DIAL_URL } from "@/common/crisisResources";
import { useSystemBarShade } from "@/components/ui/useSystemBarShade";
import { useAccount } from "@/utils/useAccount";
import { PopupModal } from "@/components/ui/PopupModal";

const INK = "#33302D";

export default function ProfileScreen() {
  const bars = useSystemBarShade();
  const { logout, user, isAuthenticated, biometricsEnabled, setBiometricsEnabled } = useAppAuth();
  const { isAuthenticated: isConvexAuthed } = useConvexAuth();
  const isReady = Boolean(isAuthenticated && isConvexAuthed && user?.id);
  const router = useRouter();
  const userId = user?.id;
  const colors = useThemeColors();
  const styles = useStyles(stylesFactory);

  const dbUser = useAccount(isReady && userId ? { clerkId: userId } : "skip");
  // Own questionnaire totals for the personal data export (no ids, triage or flags).
  const exportScreenings = useQuery(api.screening.exportMyScreenings, isReady ? {} : "skip");

  const { t, language, setLanguage, supportedLanguages, activeLanguageOption } = useLanguage();
  const { avatarName, avatarGender, setEmotyPreferences } = useAvatar();
  const { voiceEnabled, setVoiceEnabled, selectedVoice } = useVoice();
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [showVoiceModal, setShowVoiceModal] = useState(false);
  const [selectedGender, setSelectedGender] = useState<AvatarGender>(avatarGender || "female");
  const [newCompanionName, setNewCompanionName] = useState(avatarName);
  const [selectedLanguage, setSelectedLanguage] = useState<string>(language);
  const [isExporting, setIsExporting] = useState(false);

  // Profile Editing State
  const updateProfileMutation = useMutation(api.users.updateStudentProfile);
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [editAlias, setEditAlias] = useState("");
  const [editAge, setEditAge] = useState("");
  const [editCampus, setEditCampus] = useState("");
  const [editDepartment, setEditDepartment] = useState("");
  const [editYear, setEditYear] = useState("");
  const [editGender, setEditGender] = useState("");
  const [editEmergencyName, setEditEmergencyName] = useState("");
  const [editEmergencyPhone, setEditEmergencyPhone] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileFormError, setProfileFormError] = useState<string | null>(null);

  const handleOpenEditProfile = () => {
    if (dbUser) {
      setEditAlias(dbUser.alias || dbUser.full_name || "");
      setEditAge(dbUser.age !== undefined && dbUser.age !== null ? String(dbUser.age) : "");
      setEditCampus(dbUser.campus || "");
      setEditDepartment(dbUser.department || "");
      setEditYear(dbUser.year || "");
      setEditGender(dbUser.gender || "");
      setEditEmergencyName(dbUser.emergencyContactName || "");
      setEditEmergencyPhone(dbUser.emergencyContactPhone || "");
      setProfileFormError(null);
    }
    setShowEditProfileModal(true);
  };

  const handleSaveProfile = async () => {
    setProfileFormError(null);
    const trimmedAlias = editAlias.trim();
    if (!trimmedAlias) {
      setProfileFormError(t("profile.invalidNameError"));
      return;
    }

    let parsedAge: number | undefined = undefined;
    if (editAge.trim()) {
      const num = parseInt(editAge.trim(), 10);
      if (isNaN(num) || num < 10 || num > 120) {
        setProfileFormError(t("profile.invalidAgeError"));
        return;
      }
      parsedAge = num;
    }

    setIsSavingProfile(true);
    try {
      await updateProfileMutation({
        userId: userId,
        alias: trimmedAlias,
        age: parsedAge,
        campus: editCampus.trim() || undefined,
        department: editDepartment.trim() || undefined,
        year: editYear.trim() || undefined,
        gender: editGender.trim() || undefined,
        emergencyContactName: editEmergencyName.trim() || undefined,
        emergencyContactPhone: editEmergencyPhone.trim() || undefined,
      });
      setShowEditProfileModal(false);
      Alert.alert(t("common.success"), t("profile.profileUpdatedSuccess"));
    } catch (err: any) {
      console.error("Profile save error:", err);
      setProfileFormError(err.message || "Failed to update profile.");
    } finally {
      setIsSavingProfile(false);
    }
  };

  React.useEffect(() => {
    if (avatarGender) setSelectedGender(avatarGender);
  }, [avatarGender]);

  React.useEffect(() => {
    if (avatarName) setNewCompanionName(avatarName);
  }, [avatarName]);

  React.useEffect(() => {
    if (language) setSelectedLanguage(language);
  }, [language]);

  const handleSaveCompanionName = async () => {
    const trimmed = newCompanionName.trim();
    if (trimmed.length === 0) {
      Alert.alert(t("common.error"), t("profile.renameErrorEmpty"));
      return;
    }
    const finalGender: AvatarGender = selectedGender === "male" ? "male" : "female";
    try {
      if (selectedLanguage && selectedLanguage !== language) {
        await setLanguage(selectedLanguage);
      }
      await setEmotyPreferences({
        name: trimmed,
        avatarGender: finalGender,
      });
      setShowRenameModal(false);
      Alert.alert(t("common.success"), t("profile.renameSuccess"));
    } catch (err) {
      console.error("Failed to update companion:", err);
      Alert.alert(t("common.error"), "Failed to save changes.");
    }
  };

  const wellnessProfile = useQuery(api.wellness.getProfile, isReady && userId ? { userId } : "skip");
  const updateWellness = useMutation(api.wellness.updateProfile);
  const updateBiometric = useMutation(api.users.toggleBiometric);

  const handleToggleBiometrics = async (value: boolean) => {
    try {
      if (value) {
        const hasHardware = await LocalAuthentication.hasHardwareAsync();
        const isEnrolled = await LocalAuthentication.isEnrolledAsync();
        if (!hasHardware || !isEnrolled) {
          Alert.alert("Not Supported", "Biometric authentication is not configured or supported on this device.");
          return;
        }

        const authResult = await LocalAuthentication.authenticateAsync({
          promptMessage: "Confirm biometric credentials to enable biometric login",
          disableDeviceFallback: false,
        });

        if (!authResult.success) {
          Alert.alert("Authentication Failed", "Could not verify biometric credentials.");
          return;
        }
      }

      await SecureStore.setItemAsync("biometric_enabled", value ? "true" : "false");
      setBiometricsEnabled(value);

      if (userId) {
        await updateBiometric({ clerkId: userId, enabled: value });
      }

      Alert.alert("Success", `Biometric login has been ${value ? "enabled" : "disabled"}.`);
    } catch (err) {
      console.error("Error toggling biometrics:", err);
      Alert.alert("Error", "Failed to update biometric settings.");
    }
  };

  const handleCrisisCall = () => {
    Alert.alert(
      "Emergency Support",
      "If you are experiencing a mental health crisis or emergency, please call a support helpline immediately.",
      [
        {
          text: `Call ${CRISIS_RESOURCES.helplineName} (${CRISIS_RESOURCES.helplineNumber})`,
          onPress: () => Linking.openURL(HELPLINE_DIAL_URL).catch((err) => console.log("Linking error:", err)),
        },
        {
          text: `Emergency Services (${CRISIS_RESOURCES.emergencyNumber})`,
          onPress: () => Linking.openURL(EMERGENCY_DIAL_URL).catch((err) => console.log("Linking error:", err)),
        },
        ...(dbUser?.emergencyContactPhone
          ? [
              {
                text: `Call ${dbUser.emergencyContactName || "Emergency Contact"}`,
                onPress: () =>
                  Linking.openURL(`tel:${dbUser.emergencyContactPhone}`).catch((err) => console.log("Linking error:", err)),
              },
            ]
          : []),
        {
          text: "Cancel",
          style: "cancel",
        },
      ]
    );
  };

  React.useEffect(() => {
    if (isReady && userId) {
      updateWellness({ userId, timezoneOffsetMinutes: new Date().getTimezoneOffset() }).catch(() => {});
    }
  }, [isReady, userId]);

  const handleSignOut = async () => {
    try {
      await logout();
    } catch (err) {
      console.error("Sign out error:", err);
    }
  };

  const handleExportData = async () => {
    if (!exportScreenings || !userId) return;
    setIsExporting(true);

    try {
      const csvRows = [];
      csvRows.push("Screening Data");
      csvRows.push("UserID,PHQ9,GAD7,PQ16,Item9,Date");
      exportScreenings.forEach((s) => {
        csvRows.push(`${userId},${s.phq9Total},${s.gad7Total},${s.pq16Total},${s.phq9Item9},${new Date(s.completedAt).toISOString()}`);
      });
      csvRows.push("");

      const csvString = csvRows.join("\n");
      const fileUri = FileSystem.documentDirectory + "emotify_data_export.csv";

      await FileSystem.writeAsStringAsync(fileUri, csvString, {
        encoding: "utf8",
      });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri);
      } else {
        Alert.alert("Success", "Data exported locally to: " + fileUri);
      }
    } catch (err) {
      console.error("Export error:", err);
      Alert.alert("Error", "Failed to export data.");
    } finally {
      setIsExporting(false);
    }
  };

  if (!user) {
    return null;
  }

  if (!dbUser) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const email = dbUser.email || "No email";
  const initial = dbUser.alias ? dbUser.alias.charAt(0).toUpperCase() : "U";

  const chevron = <Ionicons name="chevron-forward" size={16} color="#8A817A" />;
  const switchColors = { trackColor: { false: "#D8D2CA", true: INK }, thumbColor: "#FFFFFF", activeThumbColor: "#FFFFFF" };

  return (
    <View style={styles.container}>
      <ScrollView onScroll={bars.onScroll} scrollEventThrottle={16} bounces={false} overScrollMode="never" contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={[styles.blob, styles.blobTop]} />
          <View style={[styles.blob, styles.blobLow]} />
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <Text style={styles.nameText} accessibilityRole="header">{dbUser.alias || "User"}</Text>
          {dbUser.email ? <Text style={styles.emailText}>{email}</Text> : null}
        </View>
        <View style={styles.sheet} />

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("profile.wellnessIdentityTitle")}</Text>
          <View style={styles.identityGrid}>
            <IdentityCard icon="leaf" tint="#D9EFCB" label={t("profile.personalStyle")} traits={wellnessProfile?.personality_traits} loading={!wellnessProfile} styles={styles} />
            <IdentityCard icon="chatbubble" tint="#ECEAF8" label={t("profile.moodPattern")} value={wellnessProfile?.mood_pattern} loading={!wellnessProfile} styles={styles} />
            <IdentityCard icon="flash" tint="#FCE9AE" label={t("profile.energyPattern")} value={wellnessProfile?.energy_pattern} loading={!wellnessProfile} styles={styles} />
            <IdentityCard icon="flag" tint="#FDE1D2" label={t("profile.wellnessGoals")} traits={wellnessProfile?.wellness_goals} loading={!wellnessProfile} styles={styles} />
          </View>
        </View>

        {/* Companion Customization Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("profile.companionTitle")}</Text>
          <View style={[styles.card, styles.cream]}>
            <View style={styles.row}>
              <View style={styles.companionFace}>
                <EmotyAvatar gender={avatarGender} state="happy" size={52} interactive={false} />
              </View>
              <View style={styles.grow}>
                <Text style={styles.companionName} numberOfLines={1}>{avatarName}</Text>
                <Text style={styles.muted} numberOfLines={1}>{activeLanguageOption.nativeName}</Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setSelectedGender(avatarGender || "female");
                  setNewCompanionName(avatarName || "Emoty");
                  setSelectedLanguage(language);
                  setShowRenameModal(true);
                }}
                style={styles.pill}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={t("profile.customizeCompanion")}
              >
                <Text style={styles.pillText}>{t("profile.customizeCompanion")}</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.row}>
              <RowIcon name="volume-high" tint="#FFFFFF" styles={styles} />
              <Text style={[styles.label, styles.grow]}>{t("voice.enableVoice")}</Text>
              <Switch value={voiceEnabled} onValueChange={setVoiceEnabled} accessibilityLabel={t("voice.enableVoice")} {...switchColors} />
            </View>
            {voiceEnabled && selectedVoice && (
              <TouchableOpacity style={styles.row} onPress={() => setShowVoiceModal(true)} activeOpacity={0.7} accessibilityRole="button">
                <RowIcon name="mic" tint="#FFFFFF" styles={styles} />
                <Text style={[styles.label, styles.grow]}>{t("voice.selectVoice")}</Text>
                <Text style={styles.value}>{t(`voice.${selectedVoice?.id}`, { defaultValue: selectedVoice?.displayName || "Voice" })}</Text>
                {chevron}
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Emoty Personalization & Preferences Section */}
        <EmotyPreferencesSection isReady={isReady} />

        {/* My Counsellor: the student's assigned counsellor (live, read-only) */}
        <MyCounsellorSection isReady={isReady} />

        {/* Account Details Section */}
        <View style={styles.section}>
          <View style={styles.titleRow}>
            <Text style={styles.sectionTitle}>{t("profile.accountDetailsTitle")}</Text>
            <TouchableOpacity onPress={handleOpenEditProfile} style={styles.pill} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={t("profile.editProfile")}>
              <Text style={styles.pillText}>{t("profile.editProfile")}</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.card}>
            <DetailRow icon="person" label={t("profile.nameLabel")} value={dbUser.alias || dbUser.full_name || "-"} styles={styles} />
            <DetailRow icon="calendar" label={t("profile.age")} value={dbUser.age?.toString() || "-"} styles={styles} />
            <DetailRow icon="school" label={t("profile.campus")} value={dbUser.campus || "-"} styles={styles} />
            <DetailRow icon="business" label={t("profile.department")} value={dbUser.department || "-"} styles={styles} />
            <DetailRow icon="ribbon" label={t("profile.yearLabel")} value={dbUser.year || "-"} styles={styles} />
            <DetailRow icon="male-female" label={t("profile.genderLabel")} value={dbUser.gender ? t(`profile.gender_${dbUser.gender}`, { defaultValue: dbUser.gender }) : "-"} styles={styles} />
            <DetailRow icon="call" label={t("profile.emergencyContact")} value={dbUser.emergencyContactName || "-"} subValue={dbUser.emergencyContactPhone || undefined} styles={styles} />
            <DetailRow icon="time" label={t("profile.lastLogin")} value={dbUser.lastLoginAt ? new Date(dbUser.lastLoginAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : t("profile.justNow")} styles={styles} />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("profile.settingsTitle")}</Text>
          <View style={styles.card}>
            <View style={styles.row}>
              <RowIcon name="finger-print" styles={styles} />
              <Text style={[styles.label, styles.grow]}>{t("profile.biometricLogin")}</Text>
              <Switch value={biometricsEnabled} onValueChange={handleToggleBiometrics} accessibilityLabel={t("profile.biometricLogin")} {...switchColors} />
            </View>
            <TouchableOpacity style={styles.row} onPress={() => setShowLanguageModal(true)} activeOpacity={0.7} accessibilityRole="button">
              <RowIcon name="globe" styles={styles} />
              <Text style={[styles.label, styles.grow]}>{t("profile.language")}</Text>
              <Text style={styles.value}>{activeLanguageOption.nativeName}</Text>
              {chevron}
            </TouchableOpacity>
            <TouchableOpacity style={styles.row} onPress={() => router.push("/(auth)/feedback" as any)} activeOpacity={0.7} accessibilityRole="button">
              <RowIcon name="chatbox-ellipses" styles={styles} />
              <Text style={[styles.label, styles.grow]}>{t("feedback.profileRow")}</Text>
              {chevron}
            </TouchableOpacity>
            <PushStatusRow />
            <TouchableOpacity style={styles.row} onPress={handleExportData} disabled={isExporting} activeOpacity={0.7} accessibilityRole="button" accessibilityHint={t("profile.exportDesc")}>
              <RowIcon name="download" styles={styles} />
              <Text style={[styles.label, styles.grow]}>{isExporting ? t("profile.exportingBtn") : t("profile.exportPersonalData")}</Text>
              {chevron}
            </TouchableOpacity>
          </View>
        </View>

        {/* Help & Support */}
        <TouchableOpacity style={styles.crisisCard} onPress={handleCrisisCall} activeOpacity={0.8} accessibilityRole="button" accessibilityHint={t("profile.crisisDesc")}>
          <RowIcon name="call" tint="#FFFFFF" styles={styles} />
          <Text style={[styles.label, styles.grow]}>{t("profile.crisisTitle")}</Text>
          <View style={styles.pill}>
            <Text style={styles.pillText}>{t("profile.getHelpNow")}</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity style={styles.signOut} onPress={handleSignOut} activeOpacity={0.7} accessibilityRole="button">
          <Ionicons name="log-out-outline" size={18} color="#B4432F" />
          <Text style={styles.signOutText}>{t("profile.signOutBtn")}</Text>
        </TouchableOpacity>
      </ScrollView>
      {bars.shade("#D9EFCB", "#FDFBF6")}

      {/* CUSTOMIZE COMPANION MODAL */}
      <PopupModal
        visible={showRenameModal}


        onRequestClose={() => setShowRenameModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.renameModalOverlay}
        >
          <View style={styles.renameModalCard}>
            <ScrollView bounces={false} overScrollMode="never" showsVerticalScrollIndicator={false} style={{ maxHeight: 540 }} contentContainerStyle={{ paddingBottom: 4 }}>
              <View style={{ alignItems: 'center', marginBottom: 16 }}>
                <EmotyAvatar gender={selectedGender} state="happy" size="md" />
              </View>
              <Text style={styles.renameModalTitle}>{t("profile.customizeModalTitle")}</Text>
              <Text style={styles.renameModalSubtitle}>
                {t("profile.customizeModalSubtitle")}
              </Text>

              {/* Avatar Gender Selection */}
              <Text style={{ fontFamily: Theme.fontFamily.medium, fontSize: 11, color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
                {t("profile.chooseAvatar")}
              </Text>
              <View style={{ flexDirection: 'row', gap: 12, marginBottom: 16 }}>
                <TouchableOpacity
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    paddingVertical: 10,
                    paddingHorizontal: 8,
                    borderRadius: 12,
                    borderWidth: 2,
                    borderColor: selectedGender === 'female' ? colors.primary : '#E8E1DD',
                    backgroundColor: selectedGender === 'female' ? colors.primary + '14' : colors.surface,
                  }}
                  onPress={() => setSelectedGender('female')}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={`${t("profile.avatarGirl")}, ${selectedGender === 'female' ? 'selected' : 'not selected'}`}
                >
                  <EmotyAvatar gender="female" size="xs" state="happy" />
                  <Text style={{
                    fontFamily: selectedGender === 'female' ? Theme.fontFamily.bold : Theme.fontFamily.medium,
                    fontSize: 14,
                    color: selectedGender === 'female' ? colors.primary : colors.textSecondary,
                  }}>
                    {t("profile.avatarGirl")}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    paddingVertical: 10,
                    paddingHorizontal: 8,
                    borderRadius: 12,
                    borderWidth: 2,
                    borderColor: selectedGender === 'male' ? colors.primary : '#E8E1DD',
                    backgroundColor: selectedGender === 'male' ? colors.primary + '14' : colors.surface,
                  }}
                  onPress={() => setSelectedGender('male')}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={`${t("profile.avatarBoy")}, ${selectedGender === 'male' ? 'selected' : 'not selected'}`}
                >
                  <EmotyAvatar gender="male" size="xs" state="happy" />
                  <Text style={{
                    fontFamily: selectedGender === 'male' ? Theme.fontFamily.bold : Theme.fontFamily.medium,
                    fontSize: 14,
                    color: selectedGender === 'male' ? colors.primary : colors.textSecondary,
                  }}>
                    {t("profile.avatarBoy")}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Companion Name */}
              <Text style={{ fontFamily: Theme.fontFamily.medium, fontSize: 11, color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
                {t("profile.companionNameLabel")}
              </Text>
              <TextInput
                style={[styles.renameInput, { borderColor: colors.primary + '40', color: colors.text, marginBottom: 16 }]}
                value={newCompanionName}
                onChangeText={setNewCompanionName}
                placeholder={t("profile.renameInputPlaceholder")}
                placeholderTextColor={colors.textSecondary}
                maxLength={30}
                accessibilityLabel={t("profile.companionNameLabel")}
              />

              {/* Language Selection */}
              <Text style={{ fontFamily: Theme.fontFamily.medium, fontSize: 11, color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
                {t("profile.selectLanguage")}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
                {supportedLanguages.map((lang) => {
                  const isSelected = (selectedLanguage || language) === lang.code;
                  return (
                    <TouchableOpacity
                      key={lang.code}
                      onPress={() => setSelectedLanguage(lang.code)}
                      style={{
                        width: '48%',
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingVertical: 10,
                        paddingHorizontal: 12,
                        borderRadius: 12,
                        borderWidth: 1.5,
                        borderColor: isSelected ? colors.primary : '#E8E1DD',
                        backgroundColor: isSelected ? colors.primary + '14' : colors.surface,
                      }}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={`${lang.nativeName}, ${isSelected ? 'selected' : 'not selected'}`}
                    >
                      <View>
                        <Text style={{
                          fontFamily: isSelected ? Theme.fontFamily.bold : Theme.fontFamily.medium,
                          fontSize: 14,
                          color: isSelected ? colors.primary : colors.text,
                        }}>
                          {lang.nativeName}
                        </Text>
                        <Text style={{
                          fontFamily: Theme.fontFamily.regular,
                          fontSize: 11,
                          color: colors.textSecondary,
                        }}>
                          {lang.name}
                        </Text>
                      </View>
                      <Ionicons
                        name={isSelected ? "checkmark-circle" : "ellipse-outline"}
                        size={18}
                        color={isSelected ? colors.primary : colors.textMuted}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.renameBtnRow}>
                <TouchableOpacity
                  style={[styles.renameCancelBtn, { borderColor: '#E8E1DD' }]}
                  onPress={() => setShowRenameModal(false)}
                >
                  <Text style={[styles.renameCancelBtnText, { color: colors.textSecondary }]}>{t("common.cancel")}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.renameSaveBtn, { backgroundColor: colors.primary }]}
                  onPress={handleSaveCompanionName}
                >
                  <Text style={styles.renameSaveBtnText}>{t("profile.renameSave")}</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </PopupModal>

      {/* LANGUAGE SELECTOR MODAL */}
      <PopupModal
        visible={showLanguageModal}


        onRequestClose={() => setShowLanguageModal(false)}
      >
        <View style={styles.renameModalOverlay}>
          <View style={styles.renameModalCard}>
            <View style={{ alignItems: 'center', marginBottom: 12 }}>
              <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary + '15', justifyContent: 'center', alignItems: 'center' }}>
                <Ionicons name="globe" size={24} color={colors.primary} />
              </View>
            </View>
            <Text style={styles.renameModalTitle}>{t("profile.selectLanguage")}</Text>
            <Text style={styles.renameModalSubtitle}>
              {t("profile.selectLanguageSubtitle")}
            </Text>

            <View style={{ gap: 8, marginBottom: 20 }}>
              {supportedLanguages.map((lang) => {
                const isSelected = lang.code === language;
                return (
                  <TouchableOpacity
                    key={lang.code}
                    onPress={async () => {
                      await setLanguage(lang.code);
                      setShowLanguageModal(false);
                    }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingVertical: 12,
                      paddingHorizontal: 16,
                      borderRadius: 14,
                      backgroundColor: isSelected ? colors.primary + '12' : '#FBF9F8',
                      borderWidth: 1.5,
                      borderColor: isSelected ? colors.primary : 'transparent',
                    }}
                    activeOpacity={0.8}
                  >
                    <View>
                      <Text style={{ fontFamily: Theme.fontFamily.bold, fontSize: 15, color: colors.text }}>
                        {lang.nativeName}
                      </Text>
                      <Text style={{ fontFamily: Theme.fontFamily.medium, fontSize: 12, color: colors.textSecondary }}>
                        {lang.name}
                      </Text>
                    </View>
                    <Ionicons
                      name={isSelected ? "checkmark-circle" : "ellipse-outline"}
                      size={20}
                      color={isSelected ? colors.primary : colors.textMuted}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              onPress={() => setShowLanguageModal(false)}
              style={[styles.renameCancelBtn, { borderColor: colors.primary + '30' }]}
              activeOpacity={0.8}
            >
              <Text style={[styles.renameCancelBtnText, { color: colors.textSecondary }]}>
                {t("common.close")}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </PopupModal>

      {/* EDIT PROFILE MODAL */}
      <PopupModal
        visible={showEditProfileModal}


        onRequestClose={() => {
          if (!isSavingProfile) setShowEditProfileModal(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.editProfileModalOverlay}
        >
          <View style={styles.editProfileModalCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.editProfileTitle}>{t("profile.editProfileTitle")}</Text>
                <Text style={styles.editProfileSubtitle}>{t("profile.editProfileSubtitle")}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowEditProfileModal(false)}
                disabled={isSavingProfile}
                style={{ padding: 4 }}
                accessibilityRole="button"
                accessibilityLabel={t("common.close")}
              >
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {profileFormError && (
              <View style={styles.editErrorBanner}>
                <Ionicons name="alert-circle" size={16} color="#DC2626" />
                <Text style={styles.editErrorBannerText}>{profileFormError}</Text>
              </View>
            )}

            <ScrollView bounces={false} overScrollMode="never" showsVerticalScrollIndicator={false} style={{ maxHeight: 380 }} contentContainerStyle={{ paddingBottom: 16 }}>
              {/* Alias / Full Name */}
              <View style={styles.editFieldGroup}>
                <Text style={styles.editFieldLabel}>{t("profile.nameLabel")} *</Text>
                <TextInput
                  style={styles.editInput}
                  value={editAlias}
                  onChangeText={setEditAlias}
                  placeholder="e.g. John Doe"
                  placeholderTextColor={colors.textSecondary}
                  maxLength={50}
                  accessibilityLabel={t("profile.nameLabel")}
                />
              </View>

              {/* Age */}
              <View style={styles.editFieldGroup}>
                <Text style={styles.editFieldLabel}>{t("profile.age")}</Text>
                <TextInput
                  style={styles.editInput}
                  value={editAge}
                  onChangeText={setEditAge}
                  placeholder="e.g. 19"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="numeric"
                  maxLength={3}
                  accessibilityLabel={t("profile.age")}
                />
              </View>

              {/* Campus */}
              <View style={styles.editFieldGroup}>
                <Text style={styles.editFieldLabel}>{t("profile.campus")}</Text>
                <TextInput
                  style={styles.editInput}
                  value={editCampus}
                  onChangeText={setEditCampus}
                  placeholder="e.g. Main Campus"
                  placeholderTextColor={colors.textSecondary}
                  maxLength={100}
                  accessibilityLabel={t("profile.campus")}
                />
              </View>

              {/* Department */}
              <View style={styles.editFieldGroup}>
                <Text style={styles.editFieldLabel}>{t("profile.department")}</Text>
                <TextInput
                  style={styles.editInput}
                  value={editDepartment}
                  onChangeText={setEditDepartment}
                  placeholder="e.g. Computer Science"
                  placeholderTextColor={colors.textSecondary}
                  maxLength={100}
                  accessibilityLabel={t("profile.department")}
                />
              </View>

              {/* Academic Year */}
              <View style={styles.editFieldGroup}>
                <Text style={styles.editFieldLabel}>{t("profile.yearLabel")}</Text>
                <TextInput
                  style={styles.editInput}
                  value={editYear}
                  onChangeText={setEditYear}
                  placeholder="e.g. 2nd Year / Sophomore"
                  placeholderTextColor={colors.textSecondary}
                  maxLength={30}
                  accessibilityLabel={t("profile.yearLabel")}
                />
              </View>

              {/* Demographic Gender Selection */}
              <View style={styles.editFieldGroup}>
                <Text style={styles.editFieldLabel}>{t("profile.genderLabel")}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                  {[
                    { key: "female", label: t("profile.gender_female") },
                    { key: "male", label: t("profile.gender_male") },
                    { key: "non-binary", label: t("profile.gender_non-binary") },
                    { key: "other", label: t("profile.gender_other") },
                    { key: "prefer-not-to-say", label: t("profile.gender_prefer-not-to-say") },
                  ].map((g) => {
                    const isSelected = editGender === g.key;
                    return (
                      <TouchableOpacity
                        key={g.key}
                        onPress={() => setEditGender(isSelected ? "" : g.key)}
                        style={[
                          styles.genderChip,
                          isSelected && { backgroundColor: colors.primary + '18', borderColor: colors.primary }
                        ]}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityLabel={g.label}
                        accessibilityState={{ selected: isSelected }}
                      >
                        <Text style={[styles.genderChipText, isSelected && { color: colors.primary, fontFamily: Theme.fontFamily.bold }]}>
                          {g.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Emergency Contact Name */}
              <View style={styles.editFieldGroup}>
                <Text style={styles.editFieldLabel}>{t("profile.emergencyContactLabel")}</Text>
                <TextInput
                  style={styles.editInput}
                  value={editEmergencyName}
                  onChangeText={setEditEmergencyName}
                  placeholder="e.g. Parent / Guardian"
                  placeholderTextColor={colors.textSecondary}
                  maxLength={100}
                  accessibilityLabel={t("profile.emergencyContactLabel")}
                />
              </View>

              {/* Emergency Contact Phone */}
              <View style={styles.editFieldGroup}>
                <Text style={styles.editFieldLabel}>{t("profile.emergencyPhoneLabel")}</Text>
                <TextInput
                  style={styles.editInput}
                  value={editEmergencyPhone}
                  onChangeText={setEditEmergencyPhone}
                  placeholder="e.g. +91 9876543210"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="phone-pad"
                  maxLength={25}
                  accessibilityLabel={t("profile.emergencyPhoneLabel")}
                />
              </View>
            </ScrollView>

            <View style={styles.editBtnRow}>
              <TouchableOpacity
                style={[styles.renameCancelBtn, { borderColor: '#E8E1DD' }]}
                onPress={() => setShowEditProfileModal(false)}
                disabled={isSavingProfile}
                accessibilityRole="button"
                accessibilityLabel={t("common.cancel")}
              >
                <Text style={[styles.renameCancelBtnText, { color: colors.textSecondary }]}>{t("common.cancel")}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.renameSaveBtn, { backgroundColor: colors.primary, opacity: isSavingProfile ? 0.7 : 1 }]}
                onPress={handleSaveProfile}
                disabled={isSavingProfile}
                accessibilityRole="button"
                accessibilityLabel={t("profile.saveProfile")}
              >
                {isSavingProfile ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.renameSaveBtnText}>{t("profile.saveProfile")}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </PopupModal>

      {/* VOICE SETTINGS MODAL */}
      <VoiceSettingsModal
        visible={showVoiceModal}
        onClose={() => setShowVoiceModal(false)}
      />
    </View>
  );
}

/** "Build daily habits" reads as "Habits" on the small card. */
const shortTrait = (trait: string) => {
  const words = trait.replace(/^(build|practice|explore|maintain)\s+(daily\s+)?/i, "");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

function IdentityCard({ icon, tint, label, traits, value, loading, styles }: any) {
  return (
    <View style={[styles.idCard, { backgroundColor: tint }]}>
      <RowIcon name={icon} tint="#FFFFFF" styles={styles} />
      <Text style={styles.idLabel}>{label}</Text>
      {loading ? (
        <ActivityIndicator size="small" color={INK} />
      ) : (
        <Text style={styles.idValue}>{traits ? traits.map(shortTrait).join("\n") : value}</Text>
      )}
    </View>
  );
}

function RowIcon({ name, tint = "#F3EFE9", styles }: { name: any; tint?: string; styles: any }) {
  return (
    <View style={[styles.rowIcon, { backgroundColor: tint }]}>
      <Ionicons name={name} size={16} color={INK} />
    </View>
  );
}

function DetailRow({ icon, label, value, subValue, styles }: { icon: any; label: string; value: string; subValue?: string; styles: any }) {
  return (
    <View style={styles.row}>
      <RowIcon name={icon} styles={styles} />
      <Text style={styles.label} numberOfLines={1}>{label}</Text>
      <View style={styles.rowRight}>
        <Text style={styles.value} numberOfLines={1}>{value}</Text>
        {subValue ? <Text style={styles.muted} numberOfLines={1}>{subValue}</Text> : null}
      </View>
    </View>
  );
}

function stylesFactory(colors: any) {
  return {
  container: {
    flex: 1,
    backgroundColor: "#FDFBF6",
  } as ViewStyle,
  content: { paddingHorizontal: 20, paddingBottom: 110 } as ViewStyle,
  header: { alignItems: "center", marginHorizontal: -20, paddingTop: 56, paddingBottom: 48, backgroundColor: "#D9EFCB", overflow: "hidden" } as ViewStyle,
  blob: { position: "absolute", borderRadius: 999 } as ViewStyle,
  blobTop: { width: 200, height: 200, top: -90, right: -60, backgroundColor: "#C6E4B2" } as ViewStyle,
  blobLow: { width: 160, height: 160, bottom: -80, left: -50, backgroundColor: "#EAF5E0" } as ViewStyle,
  sheet: { height: 28, marginTop: -28, marginBottom: 4, marginHorizontal: -20, backgroundColor: "#FDFBF6", borderTopLeftRadius: 28, borderTopRightRadius: 28 } as ViewStyle,
  avatar: { width: 84, height: 84, borderRadius: 42, alignItems: "center", justifyContent: "center", backgroundColor: INK, borderWidth: 4, borderColor: "#FFFFFF", marginBottom: 10 } as ViewStyle,
  avatarText: { fontFamily: Theme.fontFamily.bold, fontSize: 32, color: "#FFFFFF" } as TextStyle,
  nameText: { fontFamily: Theme.fontFamily.bold, fontSize: 26, color: INK } as TextStyle,
  emailText: { fontFamily: Theme.fontFamily.medium, fontSize: 13, color: "#4F5A48" } as TextStyle,
  section: { marginBottom: 24 } as ViewStyle,
  sectionTitle: { fontFamily: Theme.fontFamily.bold, fontSize: 18, color: INK, marginBottom: 10 } as TextStyle,
  titleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 } as ViewStyle,
  identityGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8 } as ViewStyle,
  idCard: { width: "48.5%", alignItems: "center", borderRadius: 20, borderCurve: "continuous", padding: 10 } as ViewStyle,
  idLabel: { fontFamily: Theme.fontFamily.medium, fontSize: 12, color: "#5B544E", marginTop: 4, textAlign: "center" } as TextStyle,
  idValue: { fontFamily: Theme.fontFamily.bold, fontSize: 13, lineHeight: 17, color: INK, textAlign: "center" } as TextStyle,
  card: { backgroundColor: "#FFFFFF", borderRadius: 26, borderCurve: "continuous", borderWidth: 1, borderColor: "#ECE7DD", paddingVertical: 6 } as ViewStyle,
  cream: { backgroundColor: "#FBF0D6", borderColor: "#F3DFA8" } as ViewStyle,
  companionFace: { width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF" } as ViewStyle,
  companionName: { fontFamily: Theme.fontFamily.bold, fontSize: 17, color: INK } as TextStyle,
  pill: { minHeight: 36, justifyContent: "center", paddingHorizontal: 14, borderRadius: 18, backgroundColor: INK } as ViewStyle,
  pillText: { fontFamily: Theme.fontFamily.bold, fontSize: 12, color: "#FFFFFF" } as TextStyle,
  row: { flexDirection: "row", alignItems: "center", minHeight: 52, paddingVertical: 8, paddingHorizontal: 14, gap: 12 } as ViewStyle,
  rowIcon: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" } as ViewStyle,
  rowRight: { flex: 1, alignItems: "flex-end" } as ViewStyle,
  grow: { flex: 1, minWidth: 0 } as const,
  label: { fontFamily: Theme.fontFamily.bold, fontSize: 14, color: INK } as TextStyle,
  value: { fontFamily: Theme.fontFamily.medium, fontSize: 14, color: "#6B655F", textAlign: "right" } as TextStyle,
  muted: { fontFamily: Theme.fontFamily.medium, fontSize: 12, color: "#6B655F" } as TextStyle,
  crisisCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: 26, backgroundColor: "#FDE1D2" } as ViewStyle,
  signOut: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 48, marginTop: 12, borderRadius: 24, borderWidth: 1.5, borderColor: "#B4432F" } as ViewStyle,
  signOutText: { fontFamily: Theme.fontFamily.bold, fontSize: 14, color: "#B4432F" } as TextStyle,
  // Rename Modal Styles
  renameModalOverlay: {
    flex: 1,

    justifyContent: 'center',
    alignItems: 'center',
    padding: Theme.spacing.xl,
  } as ViewStyle,
  renameModalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    ...Theme.shadows.primary,
  } as ViewStyle,
  renameModalTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 20,
    color: colors.text,
    textAlign: 'center',
    marginBottom: 6,
  } as TextStyle,
  renameModalSubtitle: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
    paddingHorizontal: 8,
  } as TextStyle,
  renameInput: {
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: Theme.fontFamily.medium,
    backgroundColor: '#FBF9F8',
    marginBottom: 20,
  } as TextStyle,
  renameBtnRow: {
    flexDirection: 'row',
    gap: 12,
  } as ViewStyle,
  renameCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  renameCancelBtnText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 14,
  } as TextStyle,
  renameSaveBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  renameSaveBtnText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 14,
    color: '#FFFFFF',
  } as TextStyle,
  // Edit Profile Modal Styles
  editProfileModalOverlay: {
    flex: 1,

    justifyContent: 'center',
    alignItems: 'center',
    padding: Theme.spacing.md,
  } as ViewStyle,
  editProfileModalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    ...Theme.shadows.primary,
  } as ViewStyle,
  editProfileTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 18,
    color: colors.text,
  } as TextStyle,
  editProfileSubtitle: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  } as TextStyle,
  editErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEE2E2',
    borderColor: '#FCA5A5',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    marginBottom: 12,
  } as ViewStyle,
  editErrorBannerText: {
    flex: 1,
    fontFamily: Theme.fontFamily.medium,
    fontSize: 12,
    color: '#B91C1C',
  } as TextStyle,
  editFieldGroup: {
    marginBottom: 14,
  } as ViewStyle,
  editFieldLabel: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 11,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 6,
  } as TextStyle,
  editInput: {
    borderWidth: 1,
    borderColor: '#E8E1DD',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: Theme.fontFamily.medium,
    backgroundColor: '#FBF9F8',
    color: colors.text,
  } as TextStyle,
  genderChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8E1DD',
    backgroundColor: '#FBF9F8',
  } as ViewStyle,
  genderChipText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 12,
    color: colors.textSecondary,
  } as TextStyle,
  editBtnRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1ECE9',
  } as ViewStyle,
  };
}

