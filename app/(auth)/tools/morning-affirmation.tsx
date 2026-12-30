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
import {
  MORNING_AFFIRMATIONS,
  MORNING_ROUTINE_COPY,
  MorningAffirmationItem,
} from "@/common/routinesCatalogue";
import { useSystemBarShade } from "@/components/ui/useSystemBarShade";

export default function MorningAffirmationScreen() {
  const bars = useSystemBarShade();
  // Voice-to-text for the free-text reflection (on-device; never auto-submitted).
  const dictation = useDictation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const todayStr = getLocalDateString();

  const status = useQuery(api.routines.getMorningAffirmationStatus, {
    dateStr: todayStr,
  });
  const submitAffirmation = useMutation(api.routines.submitMorningAffirmation);

  const [selectedId, setSelectedId] = useState<string>("");
  const [customText, setCustomText] = useState<string>("");
  const [isCustomMode, setIsCustomMode] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittedToday, setSubmittedToday] = useState<boolean>(false);

  useEffect(() => {
    if (status?.completed) {
      setSubmittedToday(true);
    } else if (status?.recommendedAffirmation && !selectedId && !isCustomMode) {
      setSelectedId(status.recommendedAffirmation.id);
    }
  }, [status]);

  const handleSelectAffirmation = (item: MorningAffirmationItem) => {
    Haptics.selectionAsync();
    setIsCustomMode(false);
    setSelectedId(item.id);
  };

  const handleSelectCustom = () => {
    Haptics.selectionAsync();
    setIsCustomMode(true);
    setSelectedId("");
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;

    let affirmationId: string | undefined = undefined;
    let affirmationText = "";
    let isCustom = false;

    if (isCustomMode) {
      const trimmed = customText.trim();
      if (!trimmed) {
        if (Platform.OS !== "web") {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }
        return;
      }
      affirmationText = trimmed;
      isCustom = true;
    } else {
      const chosen = MORNING_AFFIRMATIONS.find((a) => a.id === selectedId);
      if (!chosen) {
        if (Platform.OS !== "web") {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }
        return;
      }
      affirmationId = chosen.id;
      affirmationText = chosen.text;
      isCustom = false;
    }

    try {
      setIsSubmitting(true);
      await submitAffirmation({
        dateStr: todayStr,
        affirmationId,
        affirmationText,
        isCustom,
      });

      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      setSubmittedToday(true);
    } catch (err) {
      console.error("Failed to submit morning affirmation:", err);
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

  // Sunrise header shared by both states of the screen
  const header = (title: string, line: string, avatar: "calm" | "happy") => (
    <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
      <View style={styles.sunGlow} />
      <View style={styles.sun} />
      <TouchableOpacity style={styles.backButton} onPress={leave} accessibilityRole="button" accessibilityLabel="Go back">
        <Ionicons name="chevron-back" size={22} color={INK} />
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
    const savedText =
      status.savedRecord?.affirmationText ||
      (isCustomMode
        ? customText
        : MORNING_AFFIRMATIONS.find((a) => a.id === selectedId)?.text) ||
      status.recommendedAffirmation?.text ||
      status.todayAffirmation?.text ||
      MORNING_AFFIRMATIONS[0].text;

    return (
      <View style={styles.container}>
        <ScrollView onScroll={bars.onScroll} scrollEventThrottle={16} bounces={false} overScrollMode="never" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
          {header("Intention set", "Saved to today's check-in.", "happy")}
          <View style={styles.sheet}>
            <View style={styles.quoteCard}>
              <Text style={styles.quote}>“{savedText}”</Text>
            </View>
            <Text style={styles.closingText}>{MORNING_ROUTINE_COPY.closing}</Text>
            <TouchableOpacity style={styles.submitButton} onPress={() => router.push("/(auth)/(tabs)/tools")} activeOpacity={0.85} accessibilityRole="button">
              <Text style={styles.submitButtonText}>Explore today's tools</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondaryButton} onPress={() => router.replace("/(auth)/(tabs)")} activeOpacity={0.8} accessibilityRole="button">
              <Text style={styles.secondaryText}>Return to Home</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
        {bars.shade("#FDE0C4", "#FDFBF6")}
      </View>
    );
  }

  // Today's focus first, so the easiest choice is the first one seen
  const recommendedId = status?.recommendedAffirmation?.id;
  const ordered = [...MORNING_AFFIRMATIONS].sort((a, b) => Number(b.id === recommendedId) - Number(a.id === recommendedId));
  const nothingChosen = !selectedId && (!isCustomMode || !customText.trim());

  // Active Intention Selection
  return (
    <View style={styles.container}>
      <ScrollView onScroll={bars.onScroll} scrollEventThrottle={16} bounces={false} overScrollMode="never" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
        {header("Good morning", "Set a little intention before the day gets busy.", "calm")}
        <View style={styles.sheet}>
          <Text style={styles.prompt}>Which thought will you carry today?</Text>

          {ordered.map((item, index) => {
            const isSelected = selectedId === item.id && !isCustomMode;
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.optionCard, { backgroundColor: TINTS[index % TINTS.length] }, isSelected && styles.optionCardSelected]}
                onPress={() => handleSelectAffirmation(item)}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
              >
                <View style={styles.grow}>
                  {item.id === recommendedId && <Text style={styles.badge}>Today's focus</Text>}
                  <Text style={styles.optionText}>{item.text}</Text>
                </View>
                {isSelected && (
                  <View style={styles.tick}>
                    <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                  </View>
                )}
              </TouchableOpacity>
            );
          })}

          {/* Custom Intention Option */}
          <TouchableOpacity
            style={[styles.customCard, isCustomMode && styles.optionCardSelected]}
            onPress={handleSelectCustom}
            activeOpacity={0.8}
            accessibilityRole="button"
          >
            <View style={styles.customHead}>
              <Ionicons name="pencil" size={16} color={INK} />
              <Text style={styles.optionText}>Write your own</Text>
            </View>
            {isCustomMode && (
              <TextInput
                style={styles.customInput}
                placeholder={MORNING_ROUTINE_COPY.customPlaceholder}
                placeholderTextColor="#8A817A"
                value={customText}
                onChangeText={setCustomText}
                multiline
                numberOfLines={3}
                maxLength={200}
                autoFocus
              />
            )}
            {isCustomMode && (
              <DictationButton
                dictation={dictation}
                field="customIntention"
                value={customText}
                onChangeText={(txt) => setCustomText(txt.slice(0, 200))}
              />
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
      {bars.shade("#FDE0C4", "#FDFBF6")}

      {/* Floating Bottom Action */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
        <TouchableOpacity
          style={[styles.submitButton, nothingChosen && styles.submitButtonDisabled]}
          onPress={handleSubmit}
          disabled={nothingChosen || isSubmitting}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={[styles.submitButtonText, nothingChosen && styles.submitTextDisabled]}>Carry this with me</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const INK = "#33302D";
const TINTS = ["#FCE9AE", "#FDE1D2", "#ECEAF8", "#D9EFCB", "#E3F0F6"];

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FDFBF6" },
  loadingCenter: { justifyContent: "center", alignItems: "center" },
  header: { backgroundColor: "#FDE0C4", paddingHorizontal: 20, paddingBottom: 52, overflow: "hidden" },
  sunGlow: { position: "absolute", width: 170, height: 170, borderRadius: 85, top: -55, right: -40, backgroundColor: "#FCE9AE" },
  sun: { position: "absolute", width: 74, height: 74, borderRadius: 37, top: -8, right: 8, backgroundColor: "#F9C95C" },
  backButton: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF" },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 22 },
  grow: { flex: 1 },
  headerTitle: { fontFamily: Theme.fontFamily.bold, fontSize: 26, color: INK },
  headerLine: { fontFamily: Theme.fontFamily.medium, fontSize: 13, lineHeight: 18, color: "#5B544E", marginTop: 2 },
  sheet: { marginTop: -28, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: "#FDFBF6", padding: 20, gap: 10 },
  prompt: { fontFamily: Theme.fontFamily.bold, fontSize: 16, color: INK, marginBottom: 2 },
  optionCard: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 64, borderRadius: 24, padding: 16, borderWidth: 2, borderColor: "transparent" },
  optionCardSelected: { borderColor: INK },
  optionText: { fontFamily: Theme.fontFamily.bold, fontSize: 15, lineHeight: 21, color: INK },
  badge: { alignSelf: "flex-start", overflow: "hidden", paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10, backgroundColor: "#FFFFFF", fontFamily: Theme.fontFamily.bold, fontSize: 11, color: INK, marginBottom: 6 },
  tick: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: INK },
  customCard: { gap: 10, borderRadius: 24, padding: 16, borderWidth: 1.5, borderStyle: "dashed", borderColor: "#C9C0B4", backgroundColor: "#FFFFFF" },
  customHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  customInput: { backgroundColor: "#FDFBF6", borderRadius: 18, padding: 12, borderWidth: 1, borderColor: "#E6E0D5", minHeight: 70, fontFamily: Theme.fontFamily.medium, fontSize: 14, color: INK, textAlignVertical: "top" },
  quoteCard: { borderRadius: 28, padding: 24, backgroundColor: "#FCE9AE" },
  quote: { fontFamily: Theme.fontFamily.bold, fontSize: 21, lineHeight: 30, color: INK, textAlign: "center" },
  closingText: { fontFamily: Theme.fontFamily.medium, fontSize: 14, lineHeight: 21, color: "#5B544E", textAlign: "center", paddingVertical: 6 },
  bottomBar: { position: "absolute", bottom: 0, left: 0, right: 0, paddingHorizontal: 20, paddingTop: 12, backgroundColor: "#FDFBF6", borderTopWidth: 1, borderTopColor: "#ECE7DD" },
  submitButton: { height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: INK },
  submitButtonDisabled: { backgroundColor: "#ECE7DD" },
  submitButtonText: { fontFamily: Theme.fontFamily.bold, fontSize: 15, color: "#FFFFFF" },
  submitTextDisabled: { color: "#6B655F" },
  secondaryButton: { height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: INK, backgroundColor: "#FFFFFF" },
  secondaryText: { fontFamily: Theme.fontFamily.bold, fontSize: 15, color: INK },
});
