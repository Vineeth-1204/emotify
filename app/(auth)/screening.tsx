import React, { useState, useEffect, useRef } from "react";
import { View, StyleSheet, ActivityIndicator, Text, ScrollView, TouchableOpacity, Linking, BackHandler, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Decor } from "@/components/svg/Decor";
import { PressScale } from "@/components/ui/PressScale";
import { ONBOARDING as C } from "@/components/ui/OnboardingShell";
import { useRouter } from "expo-router";
import { useAppAuth } from "@/utils/auth";
import { useMutation, useQuery, useConvexConnectionState } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Colors } from "@/constants/Colors";
import { Theme } from "@/constants/Theme";
import { Questionnaire } from "@/components/screening/Questionnaire";
import { Ionicons } from "@expo/vector-icons";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import { getOrCreateSubmissionKey, clearSubmissionKey } from "@/common/screeningSubmissionKey";
import { useLanguage } from "@/context/LanguageContext";
import { useAvatar } from "@/context/AvatarContext";
import { getEmotyPresence } from "@/common/emotyPresence";
import { EmotyPresence } from "@/components/avatar/EmotyPresence";
import { CRISIS_RESOURCES, HELPLINE_DIAL_URL } from "@/common/crisisResources";
import {
  PHQ9_QUESTIONS,
  PHQ9_OPTIONS,
  PHQ9_INSTRUCTION,
  GAD7_QUESTIONS,
  GAD7_OPTIONS,
  GAD7_INSTRUCTION,
  PQ16_QUESTIONS,
  PQ16_OPTIONS,
  PQ16_INSTRUCTION,
} from "@/constants/Screening";
import {
  scorePHQ9,
  scoreGAD7,
  scorePQ16,
} from "@/utils/scoring";

const INSTRUMENTS = [
  {
    id: "phq9",
    title: "Mood & Energy Check",
    desc: "Reflect on feelings of low mood, sleep patterns, and daily vitality.",
    questions: PHQ9_QUESTIONS,
    options: PHQ9_OPTIONS,
    instruction: PHQ9_INSTRUCTION,
    scoring: scorePHQ9,
  },
  {
    id: "gad7",
    title: "Calm & Focus Check",
    desc: "Reflect on feelings of worry, tension, and daily peace of mind.",
    questions: GAD7_QUESTIONS,
    options: GAD7_OPTIONS,
    instruction: GAD7_INSTRUCTION,
    scoring: scoreGAD7,
  },
  {
    id: "pq16",
    title: "Perception & Thoughts Check",
    desc: "Reflect on sensory experiences, unusual thoughts, and perceptions.",
    questions: PQ16_QUESTIONS,
    options: PQ16_OPTIONS,
    instruction: PQ16_INSTRUCTION,
    scoring: scorePQ16,
  },
];

// Each check-in has its own colour, so they can be told apart at a glance
const LOOKS = {
  phq9: { icon: "sunny-outline", tint: "#FBF0D6" },
  gad7: { icon: "leaf-outline", tint: "#FDE8DC" },
  pq16: { icon: "eye-outline", tint: "#ECEAF8" },
} as const;

type ScreeningState = Record<string, (number | null)[]>;

const SCREENING_STORE_KEY = "screening_progress";

export default function ScreeningScreen() {
  const router = useRouter();
  const { user } = useAppAuth();
  const { t } = useLanguage();
  const { isSafetyActive } = useAvatar();
  const [selectedInstrument, setSelectedInstrument] = useState<string | null>(null);
  const [screeningStartTime] = useState<number>(() => Date.now());
  const [answers, setAnswers] = useState<ScreeningState>({
    phq9: new Array(PHQ9_QUESTIONS.length).fill(null),
    gad7: new Array(GAD7_QUESTIONS.length).fill(null),
    pq16: new Array(PQ16_QUESTIONS.length).fill(null),
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(false);
  // Synchronous guard: a second tap before React re-renders must not submit twice.
  const submittingRef = useRef(false);
  const connection = useConvexConnectionState();
  const insets = useSafeAreaInsets();
  const width = Math.min(useWindowDimensions().width, 420);

  const safetyStatus = useQuery(api.triage.getMySafetyStatus, user?.id ? {} : "skip");

  const isForceRetest = !!safetyStatus?.forceRetest;

  useEffect(() => {
    const onBackPress = () => {
      if (selectedInstrument !== null) {
        setSelectedInstrument(null);
        return true;
      }
      return true; // prevent hardware back from popping back into completed onboarding
    };
    const sub = BackHandler.addEventListener("hardwareBackPress", onBackPress);
    return () => sub.remove();
  }, [selectedInstrument]);

  // Load persisted progress on mount/user change
  useEffect(() => {
    async function loadProgress() {
      if (!user?.id) return;
      try {
        const key = `${SCREENING_STORE_KEY}_${user.id}`;
        const saved = await SecureStore.getItemAsync(key);
        if (saved) {
          const parsed = JSON.parse(saved) as ScreeningState;
          // Ensure all active instruments have answer arrays initialized
          setAnswers({
            phq9: parsed.phq9 && parsed.phq9.length === PHQ9_QUESTIONS.length ? parsed.phq9 : new Array(PHQ9_QUESTIONS.length).fill(null),
            gad7: parsed.gad7 && parsed.gad7.length === GAD7_QUESTIONS.length ? parsed.gad7 : new Array(GAD7_QUESTIONS.length).fill(null),
            pq16: parsed.pq16 && parsed.pq16.length === PQ16_QUESTIONS.length ? parsed.pq16 : new Array(PQ16_QUESTIONS.length).fill(null),
          });
        } else {
          // Reset answers to default if no draft saved for this user
          setAnswers({
            phq9: new Array(PHQ9_QUESTIONS.length).fill(null),
            gad7: new Array(GAD7_QUESTIONS.length).fill(null),
            pq16: new Array(PQ16_QUESTIONS.length).fill(null),
          });
        }
      } catch (e) {
        console.warn("[Screening] Failed to load persisted progress:", e);
      }
    }
    loadProgress();
  }, [user?.id]);

  async function persistAnswers(nextAnswers: ScreeningState) {
    if (!user?.id) return;
    // Different answers are a different submission: drop any pending idempotency key.
    await clearSubmissionKey(SecureStore, user.id);
    try {
      const key = `${SCREENING_STORE_KEY}_${user.id}`;
      await SecureStore.setItemAsync(key, JSON.stringify(nextAnswers));
    } catch (e) {
      console.warn("[Screening] Failed to persist answers:", e);
    }
  }

  const submitScreeningAttempt = useMutation(api.screening.submitScreeningAttempt);

  async function finishScreening() {
    if (!user || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitError(false);
    setIsSubmitting(true);

    try {
      // 1. Convert responses into structured item-level answer maps
      const phq9Responses: Record<string, number> = {};
      (answers.phq9 as number[]).forEach((val, idx) => {
        phq9Responses[`phq9_q${idx + 1}`] = val;
      });

      const gad7Responses: Record<string, number> = {};
      (answers.gad7 as number[]).forEach((val, idx) => {
        gad7Responses[`gad7_q${idx + 1}`] = val;
      });

      const pq16Responses: Record<string, number> = {};
      (answers.pq16 as number[]).forEach((val, idx) => {
        pq16Responses[`pq16_q${idx + 1}`] = val;
      });

      // 2. Idempotency key for this submission: reused on every retry (including after an app
      //    restart), so a submission the server already committed is never recorded twice.
      const submissionKey = await getOrCreateSubmissionKey(SecureStore, user.id, () => Crypto.randomUUID());

      // 3. Authoritative server-side scoring, triage, alerts, follow-up and completion (one transaction)
      await submitScreeningAttempt({
        userId: user.id,
        startedAt: screeningStartTime,
        submissionKey,
        responses: {
          phq9: phq9Responses,
          gad7: gad7Responses,
          pq16: pq16Responses,
        },
      });

      // 4. Confirmed: delete the draft and its key. The next check-in is a new submission.
      try {
        const key = `${SCREENING_STORE_KEY}_${user.id}`;
        await SecureStore.deleteItemAsync(key);
      } catch (e) {}
      await clearSubmissionKey(SecureStore, user.id);

      // 5. Show the calm results summary. Alerts and notifications were already created by the
      //    mutation above; the results screen only reads the student's presentation outcome.
      router.replace("/(auth)/screening-result" as any);
    } catch (error) {
      console.error("Failed to submit screening attempt", error);
      // Answers stay in state and in the saved draft, so the student can simply try again.
      submittingRef.current = false;
      setIsSubmitting(false);
      setSubmitError(true);
    }
  }

  const getProgress = (instId: string, questionsLength: number) => {
    const instAnswers = answers[instId] || [];
    const answered = instAnswers.filter((a) => a !== null).length;
    const percent = Math.round((answered / questionsLength) * 100);
    return { answered, percent };
  };

  const allCompleted = INSTRUMENTS.every((inst) => {
    const instAnswers = answers[inst.id] || [];
    return instAnswers.every((a) => a !== null);
  });

  const isDone = (id: string) => (answers[id] || []).every((a) => a !== null);
  const doneCount = INSTRUMENTS.filter((inst) => isDone(inst.id)).length;
  const nextId = INSTRUMENTS.find((inst) => !isDone(inst.id))?.id;

  if (isSubmitting) {
    return (
      <View style={styles.loadingContainer}>
        <EmotyPresence
          presence={getEmotyPresence({ scene: "screening_submitting", safetyActive: isSafetyActive })}
          layout="stacked"
          size="lg"
        />
        <ActivityIndicator size="small" color={Colors.primary} style={{ marginTop: 16 }} />
        {!connection.isWebSocketConnected && (connection.hasEverConnected || connection.connectionRetries > 0) && (
          <View style={{ alignItems: "center", paddingHorizontal: 24, marginTop: 12 }}>
            <Text style={styles.waitingText} accessibilityLiveRegion="polite">{t("screening.submit.waiting")}</Text>
            <TouchableOpacity
              onPress={() => Linking.openURL(HELPLINE_DIAL_URL)}
              accessibilityRole="link"
              style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 16 }}
            >
              <Ionicons name="call-outline" size={14} color={Colors.textSecondary} />
              <Text style={{ fontFamily: Theme.fontFamily.medium, fontSize: 13, color: Colors.textSecondary, textAlign: "center" }}>
                {t("screening.result.safetyFooter", {
                  helplineName: CRISIS_RESOURCES.helplineName,
                  helplineNumber: CRISIS_RESOURCES.helplineNumber,
                  emergencyNumber: CRISIS_RESOURCES.emergencyNumber,
                })}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }

  if (selectedInstrument) {
    const instrument = INSTRUMENTS.find((inst) => inst.id === selectedInstrument);
    if (!instrument) return null;

    return (
      <View style={styles.container}>
        <Questionnaire
          title={instrument.title}
          instruction={instrument.instruction}
          questions={instrument.questions}
          options={instrument.options}
          initialAnswers={answers[selectedInstrument]}
          onAnswerChange={(newAnswers) => {
            const nextAnswers = { ...answers, [selectedInstrument]: newAnswers };
            setAnswers(nextAnswers);
            persistAnswers(nextAnswers);
          }}
          onComplete={(completedAnswers) => {
            const nextAnswers = { ...answers, [selectedInstrument]: completedAnswers };
            setAnswers(nextAnswers);
            persistAnswers(nextAnswers);
            setSelectedInstrument(null);
          }}
          onBack={() => setSelectedInstrument(null)}
        />
      </View>
    );
  }



  return (
    <View style={styles.container}>
      <View style={[styles.column, { paddingTop: insets.top }]}>
        <Decor width={width} sunburst={false} leafScale={0.65} mirror />

        <ScrollView bounces={false} overScrollMode="never" contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {isForceRetest ? (
            <View style={styles.forcedBanner}>
              <Ionicons name="alert-circle" size={24} color="#DC2626" />
              <Text style={styles.forcedBannerText}>
                Your counselor or doctor has requested a required re-screening test. Please complete the assessments below.
              </Text>
            </View>
          ) : (
            <>
              <Text style={styles.headerTitle}>{t("screening.title")}</Text>
              <Text style={styles.headerSubtitle}>{t("screening.subtitle")}</Text>
            </>
          )}

          <View style={styles.overall} accessibilityLabel={`${doneCount} of ${INSTRUMENTS.length} done`}>
            {INSTRUMENTS.map((inst, n) => (
              <View key={inst.id} style={[styles.segment, n < doneCount && styles.segmentOn]} />
            ))}
            <Text style={styles.overallText}>{doneCount}/{INSTRUMENTS.length}</Text>
          </View>

          <EmotyPresence
            presence={getEmotyPresence({
              scene: "screening_intro",
              answered: INSTRUMENTS.reduce((sum, inst) => sum + getProgress(inst.id, inst.questions.length).answered, 0),
              total: INSTRUMENTS.reduce((sum, inst) => sum + inst.questions.length, 0),
              forcedRetest: isForceRetest,
              safetyActive: isSafetyActive,
            })}
            style={{ marginBottom: 16 }}
          />

          {INSTRUMENTS.map((inst) => {
            const { answered, percent } = getProgress(inst.id, inst.questions.length);
            const isFinished = percent === 100;
            const look = LOOKS[inst.id as keyof typeof LOOKS];
            const instTitle =
              inst.id === "phq9"
                ? t("screening.phq9Title")
                : inst.id === "gad7"
                ? t("screening.gad7Title")
                : inst.id === "pq16"
                ? t("screening.pq16Title")
                : inst.title;
            const instDesc =
              inst.id === "phq9"
                ? t("screening.phq9Desc")
                : inst.id === "gad7"
                ? t("screening.gad7Desc")
                : inst.id === "pq16"
                ? t("screening.pq16Desc")
                : inst.desc;

            return (
              <TouchableOpacity
                key={inst.id}
                style={[styles.card, { backgroundColor: look.tint }, inst.id === nextId && styles.cardNext]}
                onPress={() => setSelectedInstrument(inst.id)}
                activeOpacity={0.8}
                accessibilityRole="button"
              >
                <View style={[styles.icon, isFinished && styles.iconDone]}>
                  <Ionicons name={isFinished ? "checkmark" : look.icon} size={22} color={isFinished ? "#FFFFFF" : C.ink} />
                </View>
                <View style={styles.cardInfo}>
                  <Text style={styles.cardTitle}>{instTitle}</Text>
                  <Text style={styles.cardDesc}>{instDesc}</Text>
                  <View style={styles.progressRow}>
                    <View style={styles.progressBarBg}>
                      <View style={[styles.progressBarFill, { width: `${percent}%` }]} />
                    </View>
                    <Text style={styles.progressText}>{isFinished ? t("common.done") : `${answered}/${inst.questions.length}`}</Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={20} color={C.muted} />
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(16, insets.bottom + 8) }]}>
        {submitError && (
          <View style={styles.submitError} accessibilityLiveRegion="polite" accessibilityRole="alert">
            <Ionicons name="information-circle-outline" size={20} color={Colors.textSecondary} />
            <Text style={styles.submitErrorText}>{t("screening.submit.error")}</Text>
            <TouchableOpacity
              onPress={() => Linking.openURL(HELPLINE_DIAL_URL)}
              accessibilityRole="link"
              style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 }}
            >
              <Ionicons name="call-outline" size={14} color={Colors.textSecondary} />
              <Text style={{ fontFamily: Theme.fontFamily.medium, fontSize: 13, color: Colors.textSecondary }}>
                {t("screening.result.safetyFooter", {
                  helplineName: CRISIS_RESOURCES.helplineName,
                  helplineNumber: CRISIS_RESOURCES.helplineNumber,
                  emergencyNumber: CRISIS_RESOURCES.emergencyNumber,
                })}
              </Text>
            </TouchableOpacity>
          </View>
        )}
          <PressScale
            style={[styles.submitButton, !allCompleted && styles.submitButtonDisabled]}
            onPress={() => finishScreening()}
            disabled={!allCompleted}
            accessibilityRole="button"
          >
            <Text style={styles.submitButtonText}>{submitError ? t("screening.submit.retry") : t("common.submit")}</Text>
          </PressScale>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  column: { flex: 1, width: "100%", maxWidth: 420, alignSelf: "center" },
  loadingContainer: {
    flex: 1,
    backgroundColor: C.bg,
    justifyContent: "center",
    alignItems: "center",
  },
  scrollContent: { paddingHorizontal: 24, paddingTop: 56, paddingBottom: 16 },
  headerTitle: { fontFamily: Theme.fontFamily.bold, fontSize: 32, lineHeight: 40, color: C.ink, marginBottom: 8 },
  headerSubtitle: { fontFamily: Theme.fontFamily.medium, fontSize: 16, lineHeight: 24, color: C.muted },
  overall: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 20, marginBottom: 20 },
  segment: { flex: 1, height: 6, borderRadius: 3, backgroundColor: "rgba(31, 42, 36, 0.12)" },
  segmentOn: { backgroundColor: C.green },
  overallText: { fontFamily: Theme.fontFamily.bold, fontSize: 13, color: C.muted },
  card: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, marginBottom: 12, borderRadius: 32, borderCurve: "continuous", borderWidth: 2, borderColor: "transparent" },
  // The one to do next stands out
  cardNext: { borderColor: C.charcoal },
  icon: { width: 48, height: 48, borderRadius: 24, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  iconDone: { backgroundColor: C.green },
  cardInfo: { flex: 1, minWidth: 0 },
  cardTitle: { fontFamily: Theme.fontFamily.bold, fontSize: 17, color: C.ink, marginBottom: 2 },
  cardDesc: { fontFamily: Theme.fontFamily.medium, fontSize: 13, lineHeight: 18, color: C.muted },
  progressRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10 },
  progressBarBg: { flex: 1, height: 6, borderRadius: 3, backgroundColor: "#FFFFFF", overflow: "hidden" },
  progressBarFill: { height: "100%", backgroundColor: C.green, borderRadius: 3 },
  progressText: { fontFamily: Theme.fontFamily.bold, fontSize: 12, color: C.ink },
  footer: { paddingHorizontal: 24, paddingTop: 8 },
  submitButton: { minHeight: 56, borderRadius: 999, backgroundColor: C.charcoal, alignItems: "center", justifyContent: "center" },
  submitButtonDisabled: { opacity: 0.45 },
  submitButtonText: { fontFamily: Theme.fontFamily.bold, fontSize: 16, color: "#FFFFFF" },
  waitingText: {
    marginTop: 16,
    marginHorizontal: Theme.spacing.xl,
    fontFamily: Theme.fontFamily.medium,
    fontSize: 14,
    lineHeight: 20,
    color: '#736B66',
    textAlign: 'center',
  },
  submitError: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 12,
  },
  submitErrorText: {
    flex: 1,
    fontFamily: Theme.fontFamily.medium,
    fontSize: 14,
    lineHeight: 20,
    color: '#5F4A3C',
  },
  forcedBanner: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 16,
    padding: Theme.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: Theme.spacing.sm,
  },
  forcedBannerText: {
    flex: 1,
    fontFamily: Theme.fontFamily.medium,
    fontSize: 14,
    color: '#991B1B',
    lineHeight: 20,
  },
});
