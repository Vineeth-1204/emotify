import React, { useState, useEffect } from "react";
import { DictationButton } from "@/components/ui/DictationButton";
import { useDictation } from "@/hooks/useDictation";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Theme } from "@/constants/Theme";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EmotyAvatar } from "@/components/avatar/EmotyAvatar";
import { getLocalDateString } from "@/utils/date";
import { EVENING_GRATITUDE_COPY } from "@/common/routinesCatalogue";
import { useSystemBarShade } from "@/components/ui/useSystemBarShade";

export default function EveningGratitudeScreen() {
  const bars = useSystemBarShade();
  // Voice-to-text for the free-text reflection (on-device; never auto-submitted).
  const dictation = useDictation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const todayStr = getLocalDateString();

  const status = useQuery(api.routines.getEveningGratitudeStatus, {
    dateStr: todayStr,
  });
  const submitGratitude = useMutation(api.routines.submitEveningGratitude);

  const [entries, setEntries] = useState<string[]>([""]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittedToday, setSubmittedToday] = useState<boolean>(false);

  const isModerateSevere = status?.branch === "moderate_severe";
  const requiredCount = isModerateSevere ? 1 : 3;
  const copyBranch = isModerateSevere
    ? EVENING_GRATITUDE_COPY.moderateSevere
    : EVENING_GRATITUDE_COPY.minimalMild;

  useEffect(() => {
    if (status?.completed) {
      setSubmittedToday(true);
    } else if (status?.branch) {
      if (status.branch === "moderate_severe") {
        setEntries((prev) => (prev.length === 1 ? prev : [""]));
      } else {
        setEntries((prev) => (prev.length === 3 ? prev : ["", "", ""]));
      }
    }
  }, [status]);

  const handleEntryChange = (text: string, index: number) => {
    setEntries((prev) => {
      const next = [...prev];
      next[index] = text;
      return next;
    });
  };

  const handleSelectExample = (exampleText: string) => {
    Haptics.selectionAsync();
    setEntries([exampleText]);
  };

  const canSubmit =
    entries.length >= requiredCount &&
    entries.slice(0, requiredCount).every((e) => e && e.trim().length > 0);

  const handleSubmit = async () => {
    if (isSubmitting || !canSubmit) return;

    try {
      setIsSubmitting(true);
      const cleanedEntries = entries.slice(0, requiredCount).map((e) => e.trim());
      await submitGratitude({
        dateStr: todayStr,
        gratitudeEntries: cleanedEntries,
      });

      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      setSubmittedToday(true);
    } catch (err) {
      console.error("Failed to submit evening gratitude:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (status === undefined) {
    return (
      <View style={[styles.container, styles.loadingCenter]}>
        <ActivityIndicator size="large" color="#33302D" />
      </View>
    );
  }

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/(auth)/(tabs)/tools"));

  // Night sky header shared by both states of the screen
  const header = (title: string, line: string, avatar: "tired" | "calm") => (
    <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
      <View style={styles.moon} />
      <View style={styles.moonShade} />
      {STARS.map(([left, top]) => (
        <View key={`${left}-${top}`} style={[styles.star, { left: `${left}%`, top }]} />
      ))}
      <TouchableOpacity style={styles.backButton} onPress={leave} accessibilityRole="button" accessibilityLabel="Go back">
        <Ionicons name="chevron-back" size={22} color="#33302D" />
      </TouchableOpacity>
      <View style={styles.headerRow}>
        <EmotyAvatar state={avatar} size={64} />
        <View style={styles.grow}>
          <Text style={styles.headerTitle} accessibilityRole="header">{title}</Text>
          <Text style={styles.headerLine}>{line}</Text>
        </View>
      </View>
    </View>
  );

  // Already completed today or just submitted
  if (submittedToday || status.completed) {
    const savedList = (status.savedEntries && status.savedEntries.length > 0) ? status.savedEntries : entries;

    return (
      <View style={styles.container}>
        <ScrollView onScroll={bars.onScroll} scrollEventThrottle={16} bounces={false} overScrollMode="never" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
          {header("Day closed", "Here's what you noticed today.", "calm")}
          <View style={styles.sheet}>
            {savedList.map((entry: string, idx: number) => (
              <View key={idx} style={[styles.inputCard, styles.savedCard, { backgroundColor: TINTS[idx % TINTS.length] }]}>
                <Ionicons name="heart" size={16} color="#33302D" />
                <Text style={styles.savedText}>{entry}</Text>
              </View>
            ))}
            <Text style={styles.closingText}>{EVENING_GRATITUDE_COPY.closing}</Text>
            <TouchableOpacity style={styles.submitButton} onPress={() => router.push("/(auth)/(tabs)")} activeOpacity={0.85} accessibilityRole="button">
              <Text style={styles.submitButtonText}>Go to Home</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
        {bars.shade("#453C72", "#FDFBF6")}
      </View>
    );
  }

  const written = entries.slice(0, requiredCount).filter((e) => e?.trim()).length;

  return (
    <View style={styles.container}>
      <ScrollView onScroll={bars.onScroll} scrollEventThrottle={16} bounces={false} overScrollMode="never" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
        {header("Evening reflection", copyBranch.welcome, "tired")}
        <View style={styles.sheet}>
          <Text style={styles.prompt}>{copyBranch.prompt}</Text>

          {/* Gentle Examples for Moderate/Severe Branch */}
          {isModerateSevere && EVENING_GRATITUDE_COPY.moderateSevere.examples && (
            <View style={styles.examplesSection}>
              <Text style={styles.examplesTitle}>Or tap one:</Text>
              <View style={styles.examplesRow}>
                {EVENING_GRATITUDE_COPY.moderateSevere.examples.map((ex, i) => (
                  <TouchableOpacity key={i} style={styles.exampleChip} onPress={() => handleSelectExample(ex)} activeOpacity={0.7} accessibilityRole="button">
                    <Text style={styles.exampleChipText}>{ex}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Entry Inputs */}
          {copyBranch.fieldPrompts.map((fieldLabel, idx) => {
            const done = !!entries[idx]?.trim();
            return (
              <View key={idx} style={[styles.inputCard, { backgroundColor: TINTS[idx % TINTS.length] }]}>
                <View style={styles.labelRow}>
                  <View style={[styles.number, done && styles.numberDone]}>
                    {done ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : <Text style={styles.numberText}>{idx + 1}</Text>}
                  </View>
                  <Text style={styles.fieldLabel}>{fieldLabel.replace(/:$/, "")}</Text>
                </View>
                <TextInput
                  style={styles.textInput}
                  placeholder={isModerateSevere ? "e.g., I drank a glass of water..." : "Something small is fine"}
                  placeholderTextColor="#8A817A"
                  value={entries[idx] || ""}
                  onChangeText={(txt) => handleEntryChange(txt, idx)}
                  multiline
                  numberOfLines={2}
                  maxLength={200}
                />
                <DictationButton
                  dictation={dictation}
                  field={`entry${idx}`}
                  value={entries[idx] || ""}
                  onChangeText={(txt) => handleEntryChange(txt.slice(0, 200), idx)}
                />
              </View>
            );
          })}
        </View>
      </ScrollView>
      {bars.shade("#453C72", "#FDFBF6")}

      {/* Floating Bottom Bar */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
        <TouchableOpacity
          style={[styles.submitButton, !canSubmit && styles.submitButtonDisabled]}
          onPress={handleSubmit}
          disabled={!canSubmit || isSubmitting}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={[styles.submitButtonText, !canSubmit && styles.submitTextDisabled]}>
              {canSubmit ? "Save reflection" : `${written} of ${requiredCount} written`}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const INK = "#33302D";
const TINTS = ["#ECEAF8", "#FDE1D2", "#E3F0F6"];
const STARS: [number, number][] = [[22, 30], [38, 54], [52, 22], [66, 66], [92, 96]];

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FDFBF6" },
  loadingCenter: { justifyContent: "center", alignItems: "center" },
  header: { backgroundColor: "#453C72", paddingHorizontal: 20, paddingBottom: 52, overflow: "hidden" },
  moon: { position: "absolute", top: 30, right: 34, width: 42, height: 42, borderRadius: 21, backgroundColor: "#FBF0D6" },
  moonShade: { position: "absolute", top: 22, right: 24, width: 40, height: 40, borderRadius: 20, backgroundColor: "#453C72" },
  star: { position: "absolute", width: 4, height: 4, borderRadius: 2, backgroundColor: "#FBF0D6" },
  backButton: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF" },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 22 },
  grow: { flex: 1 },
  headerTitle: { fontFamily: Theme.fontFamily.bold, fontSize: 24, color: "#FFFFFF" },
  headerLine: { fontFamily: Theme.fontFamily.medium, fontSize: 13, lineHeight: 18, color: "#DFDBF4", marginTop: 2 },
  sheet: { marginTop: -28, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: "#FDFBF6", padding: 20, gap: 12 },
  prompt: { fontFamily: Theme.fontFamily.bold, fontSize: 16, lineHeight: 23, color: INK },
  examplesSection: { gap: 8 },
  examplesTitle: { fontFamily: Theme.fontFamily.medium, fontSize: 13, color: "#6B655F" },
  examplesRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  exampleChip: { minHeight: 40, justifyContent: "center", paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: "#E6E0D5", backgroundColor: "#FFFFFF" },
  exampleChipText: { fontFamily: Theme.fontFamily.medium, fontSize: 13, color: INK },
  inputCard: { borderRadius: 26, padding: 14, gap: 10 },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  number: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF" },
  numberDone: { backgroundColor: INK },
  numberText: { fontFamily: Theme.fontFamily.bold, fontSize: 12, color: INK },
  fieldLabel: { flex: 1, fontFamily: Theme.fontFamily.bold, fontSize: 14, color: INK },
  textInput: { backgroundColor: "#FFFFFF", borderRadius: 18, padding: 12, minHeight: 60, fontFamily: Theme.fontFamily.medium, fontSize: 15, color: INK, textAlignVertical: "top" },
  savedCard: { flexDirection: "row", alignItems: "center" },
  savedText: { flex: 1, fontFamily: Theme.fontFamily.medium, fontSize: 15, color: INK },
  closingText: { fontFamily: Theme.fontFamily.medium, fontSize: 14, lineHeight: 21, color: "#5B544E", textAlign: "center", paddingVertical: 6 },
  bottomBar: { position: "absolute", bottom: 0, left: 0, right: 0, paddingHorizontal: 20, paddingTop: 12, backgroundColor: "#FDFBF6", borderTopWidth: 1, borderTopColor: "#ECE7DD" },
  submitButton: { height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: INK },
  submitButtonDisabled: { backgroundColor: "#ECE7DD" },
  submitButtonText: { fontFamily: Theme.fontFamily.bold, fontSize: 15, color: "#FFFFFF" },
  submitTextDisabled: { color: "#6B655F" },
});
