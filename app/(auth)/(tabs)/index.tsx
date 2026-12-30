import React from "react";
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Alert, Dimensions, Animated, TextInput, Image, Linking } from "react-native";
import Reanimated, { FadeInLeft, ZoomIn } from "react-native-reanimated";
import { useRouter, useFocusEffect, useLocalSearchParams } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";
import { useAppAuth } from "@/utils/auth";
import { useQuery, useMutation, useConvexAuth } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Theme } from "@/constants/Theme";
import { EMOTIONS } from "@/constants/Screening";
import {
  getDailyCheckinNextStep,
  getEmotionMapPrimaryForDailyMood,
} from "@/common/phase6EmotionEntry";
import { getEmotyNextStep, EMOTY_STEP_ROUTES, type EmotyNextActionType } from "@/common/homeEmotyAction";
import { getEmotyPresence, type CheckinMood } from "@/common/emotyPresence";
import { EmotyPresence } from "@/components/avatar/EmotyPresence";
import { useThemeColors, useStyles } from "@/context/MoodThemeContext";
import { Button } from "@/components/ui/Button";
import { generateInsightMessage } from "@/utils/insights";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as SecureStore from "expo-secure-store";
import { useAvatar } from "@/context/AvatarContext";
import { useLanguage } from "@/context/LanguageContext";
import { MoodDial } from "@/components/ui/MoodDial";
import { EmotyAvatar } from "@/components/avatar/EmotyAvatar";
import { HELPLINE_DIAL_URL } from "@/common/crisisResources";
import { resolveAvatarPresentationState } from "@/common/avatarPresentation";
import { CalmPointToken, PlantProgress } from "@/components/svg/system";
import { MindfulnessActivityIcon, MuscleRelaxActivityIcon, JournalActivityIcon, HabitMicrogoalIcon, BreathingIcon, GroundingIcon } from "@/components/svg/activities";
import { ACTIVE_SCREENING_QUESTIONS_COUNT } from "@/constants/Screening";
import { getLocalDateString } from "@/utils/date";
import { badgeLabel } from "@/common/notificationCentre";

const { width } = Dimensions.get('window');

const TOTAL_QUESTIONS = ACTIVE_SCREENING_QUESTIONS_COUNT;
const SCREENING_STORE_KEY = "screening_progress";

function getAppointmentTimeLeft(startTime: number, endTime: number, now: number): string | null {
  if (now > endTime) return null; // already passed

  if (now >= startTime && now <= endTime) {
    const diffMs = endTime - now;
    const mins = Math.floor(diffMs / (60 * 1000));
    const secs = Math.floor((diffMs % (60 * 1000)) / 1000);
    return `Ongoing (${mins} mins ${secs} sec left)`;
  }

  const diffMs = startTime - now;
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHrs = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHrs / 24);

  if (diffSecs < 60) {
    return `${diffSecs} sec left`;
  }

  if (diffMins < 60) {
    const secs = diffSecs % 60;
    return `${diffMins} mins ${secs} sec left`;
  }

  if (diffHrs < 24) {
    const mins = diffMins % 60;
    return `${diffHrs} hrs ${mins} mins left`;
  }

  const hrs = diffHrs % 24;
  return `${diffDays} days ${hrs} hrs left`;
}

function AppointmentCountdown({
  startTime,
  endTime,
  colors,
}: {
  startTime: number;
  endTime: number;
  colors: any;
}) {
  const [timeLeft, setTimeLeft] = React.useState<string | null>(() =>
    getAppointmentTimeLeft(startTime, endTime, Date.now())
  );
  const [isOngoing, setIsOngoing] = React.useState(() => {
    const now = Date.now();
    return now >= startTime && now <= endTime;
  });

  React.useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      const left = getAppointmentTimeLeft(startTime, endTime, now);
      setTimeLeft(left);
      setIsOngoing(now >= startTime && now <= endTime);
    }, 1000);

    return () => clearInterval(timer);
  }, [startTime, endTime]);

  if (!timeLeft) return null;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
      <Ionicons
        name="time-outline"
        size={14}
        color={isOngoing ? '#EF4444' : colors.primary}
      />
      <Text style={{
        fontFamily: Theme.fontFamily.bold,
        fontSize: 13,
        color: isOngoing ? '#EF4444' : colors.primary
      }}>
        {timeLeft}
      </Text>
    </View>
  );
}

function ToolCard({
  tool,
  colors,
  styles,
  onPress,
  isFullWidth
}: {
  tool: any;
  colors: any;
  styles: any;
  onPress: () => void;
  isFullWidth: boolean;
}) {
  const scale = React.useRef(new Animated.Value(1)).current;
  const { width } = Dimensions.get('window');

  const handlePressIn = () => {
    Animated.spring(scale, {
      toValue: 0.96,
      useNativeDriver: true,
      tension: 100,
      friction: 6
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      tension: 100,
      friction: 6
    }).start();
  };

  const toolColor = ({
    breathing: { bg: '#E3F0F6', border: '#E3F0F6', accent: '#22607A' },
    grounding: { bg: '#FBF0D6', border: '#FBF0D6', accent: '#7A5600' },
    'emotion-map': { bg: '#E7EFE2', border: '#E7EFE2', accent: '#2C5140' },
    jpmr: { bg: '#FDE8DC', border: '#FDE8DC', accent: '#9A4A20' },
    reframe: { bg: '#ECEAF8', border: '#ECEAF8', accent: '#4B4490' },
    microgoals: { bg: '#FBF0D6', border: '#FBF0D6', accent: '#7A5600' },
  } as Record<string, { bg: string; border: string; accent: string }>)[tool.id] ?? { bg: '#FFFFFF', border: '#E8E1DD', accent: colors.primary };

  // Grid card: picture and arrow on top, words underneath, all left aligned.
  if (!isFullWidth) {
    return (
      <Animated.View style={{ transform: [{ scale }], width: '100%' }}>
        <TouchableOpacity
          style={[styles.toolCard, { backgroundColor: toolColor.bg }, tool.locked && { opacity: 0.6 }]}
          activeOpacity={0.9}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${tool.title}, ${tool.sub}`}
        >
          <View style={styles.toolTop}>
            <View style={styles.toolPicture}>
              <View style={{ transform: [{ scale: 0.8 }] }}>
                {tool.renderIcon ? tool.renderIcon(toolColor.accent) : <Ionicons name="apps-outline" size={24} color={toolColor.accent} />}
              </View>
              {tool.locked && (
                <View style={styles.lockOverlay}>
                  <Ionicons name="lock-closed" size={12} color="#5F4A3C" />
                </View>
              )}
            </View>
            <View style={[styles.toolGo, { backgroundColor: toolColor.accent }]}>
              <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
            </View>
          </View>
          <View>
            <Text style={[styles.toolTitle, { color: colors.text }]} numberOfLines={1}>{tool.title}</Text>
            <Text style={[styles.toolSub, { color: toolColor.accent }]} numberOfLines={1}>{tool.sub}</Text>
          </View>
        </TouchableOpacity>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={{ transform: [{ scale }], width: '100%' }}>
      <TouchableOpacity
        style={[
          styles.toolCard,
          isFullWidth && { width: width - Theme.spacing.lg * 2, backgroundColor: '#FFFFFF' },
          { backgroundColor: toolColor.bg, borderColor: toolColor.border, borderWidth: 1.5 },
          tool.locked && { opacity: 0.6 }
        ]}
        activeOpacity={0.9}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={onPress}
      >
        <View style={[{ alignItems: 'center', width: '100%' }, isFullWidth && { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 }]}>
          <View style={[isFullWidth ? { flexDirection: 'row', alignItems: 'center', gap: 16 } : { alignItems: 'center' }]}>
            <View style={[
              styles.toolIconContainer,
              { backgroundColor: 'transparent', borderWidth: 0, width: 64, height: 64 },
              isFullWidth && { marginBottom: 0, width: 52, height: 52 }
            ]}>
              {tool.renderIcon ? tool.renderIcon(toolColor.accent) : <Ionicons name="apps-outline" size={24} color={toolColor.accent} />}
              {tool.locked && (
                <View style={styles.lockOverlay}>
                  <Ionicons name="lock-closed" size={12} color="#5F4A3C" />
                </View>
              )}
            </View>
            <View style={[isFullWidth ? { alignItems: 'flex-start' } : { alignItems: 'center' }]}>
              <Text style={[styles.toolTitle, { color: colors.text }, isFullWidth && { textAlign: 'left', fontSize: 18 }]}>{tool.title}</Text>
              <Text style={[styles.toolSub, { color: toolColor.accent }, isFullWidth && { textAlign: 'left', marginTop: 2 }]}>{tool.sub}</Text>
            </View>
          </View>
          {isFullWidth ? (
            <Ionicons name="chevron-forward" size={22} color={colors.primary} />
          ) : (
            <View style={[styles.toolAccessBadge, { backgroundColor: toolColor.accent + '12' }]}>
              <Ionicons name="chevron-forward" size={12} color={toolColor.accent} />
            </View>
          )}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

import { Decor } from "@/components/svg/Decor";
import { HeaderArt } from "@/components/svg/HeaderArt";
import { AllDone } from "@/components/ui/AllDone";
import { Doodle } from "@/components/svg/Doodle";
import { useSystemBarShade } from "@/components/ui/useSystemBarShade";
import { useAccount } from "@/utils/useAccount";
import { PopupModal } from "@/components/ui/PopupModal";

// Picture for a habit, guessed from its title; anything unrecognised gets a sparkle.
const HABIT_LOOKS = [
  { words: /friend|message|call|talk|family/i, icon: 'chatbubble-ellipses', tint: '#E4E0FB', ink: '#4C3FA3' },
  { words: /stretch|yoga|exercise/i, icon: 'body', tint: '#FDE1D2', ink: '#A0471D' },
  { words: /walk|step|run/i, icon: 'walk', tint: '#FDE1D2', ink: '#A0471D' },
  { words: /window|outside|sun|fresh air/i, icon: 'sunny', tint: '#FCEBB5', ink: '#7A5600' },
  { words: /water|drink/i, icon: 'water', tint: '#D8ECF7', ink: '#1F5F7E' },
  { words: /sleep|bed|rest/i, icon: 'moon', tint: '#E4E0FB', ink: '#4C3FA3' },
  { words: /write|journal|note/i, icon: 'create', tint: '#D8ECF7', ink: '#1F5F7E' },
  { words: /read|book|study/i, icon: 'book', tint: '#FCEBB5', ink: '#7A5600' },
  { words: /music|song/i, icon: 'musical-notes', tint: '#FDE1D2', ink: '#A0471D' },
  { words: /breath|meditat|calm/i, icon: 'leaf', tint: '#DCEFD0', ink: '#2F6B2A' },
] as const;
const habitLook = (title: string) =>
  HABIT_LOOKS.find((l) => l.words.test(title)) ?? { icon: 'sparkles' as const, tint: '#DCEFD0', ink: '#2F6B2A' };

export default function DashboardScreen() {
  const bars = useSystemBarShade();
  const router = useRouter();
  const { user } = useAppAuth();
  const scaleAnim = React.useRef(new Animated.Value(1)).current;
  const [overallProgress, setOverallProgress] = React.useState(0);
  const colors = useThemeColors();
  const styles = useStyles(stylesFactory as any) as any;
  const [supportOpen, setSupportOpen] = React.useState(false);
  const scrollY = React.useRef(0);
  useFocusEffect(
    React.useCallback(() => {
      setStatusBarStyle(scrollY.current > 200 ? "dark" : "light");
      return () => setStatusBarStyle("dark");
    }, [])
  );
  const { setAvatarState, ageCohort, getDialogue, avatarName, avatarGender, isSafetyActive } = useAvatar();
  const { t } = useLanguage();
  // Set when the student arrives here straight from finishing the screening.
  const { from: arrivedFrom } = useLocalSearchParams<{ from?: string }>();

  const todayCheckin = useQuery(api.microGoals.getTodayCheckin, { dateStr: getLocalDateString() });
  const suggestedGoal = useQuery(api.microGoals.getEmotySuggestedGoal, { dateStr: getLocalDateString() });
  const submitMorningCheckin = useMutation(api.microGoals.submitMorningCheckin);

  // Phase 5: Local session dismissal state for guided follow-ups (respects user agency without database clutter)
  const [dismissedEmotionFollowup, setDismissedEmotionFollowup] = React.useState(false);
  const [dismissedGoalFollowup, setDismissedGoalFollowup] = React.useState(false);

  const [hasCheckedInToday, setHasCheckedInToday] = React.useState(true);
  const [isEditingCheckIn, setIsEditingCheckIn] = React.useState(false);
  const [selectedEmotionId, setSelectedEmotionId] = React.useState<string | null>(null);
  const [selectedHomeCard, setSelectedHomeCard] = React.useState<string | null>(null);
  const [isSubmittingCheckIn, setIsSubmittingCheckIn] = React.useState(false);

  // Form State - Attendance Auto-prompt
  const [showAttendancePrompt, setShowAttendancePrompt] = React.useState(false);
  const [attendanceAppt, setAttendanceAppt] = React.useState<any>(null);
  const [attendanceYes, setAttendanceYes] = React.useState<boolean | null>(null);
  const [thankYou, setThankYou] = React.useState(false);
  const [rating, setRating] = React.useState("5");
  const [feedback, setFeedback] = React.useState("");
  const [reason, setReason] = React.useState("");
  const completeAppointment = useMutation(api.appointments.completeAppointment);

  // Reload screening progress every time this tab is focused
  useFocusEffect(
    React.useCallback(() => {
      async function loadProgress() {
        if (!user?.id) return;
        try {
          const key = `${SCREENING_STORE_KEY}_${user.id}`;
          const saved = await SecureStore.getItemAsync(key);
          if (saved) {
            const parsed = JSON.parse(saved) as Record<string, (number | null)[]>;
            const totalAnswered = Object.values(parsed).reduce(
              (sum, arr) => sum + arr.filter((a) => a !== null).length,
              0
            );
            setOverallProgress(Math.round((totalAnswered / TOTAL_QUESTIONS) * 100));
          } else {
            setOverallProgress(0);
          }
        } catch (e) {
          setOverallProgress(0);
        }
      }
      loadProgress();
    }, [user?.id])
  );

  const { isAuthenticated } = useAppAuth();
  const { isAuthenticated: isConvexAuthed } = useConvexAuth();
  const isReady = Boolean(isAuthenticated && isConvexAuthed && user?.id);

  const appUser = useAccount(isReady ? {
    clerkId: user!.id,
  } : "skip");

  // Server-derived, minimal views: no raw scores, triage records or ids reach the app.
  const wellbeing = useQuery(api.screening.getMyWellbeingIndicators, isReady ? {} : "skip");
  const safetyStatus = useQuery(api.triage.getMySafetyStatus, isReady ? {} : "skip");

  const recentEmotions = useQuery(api.emotionLogs.getRecent, isReady ? {
    userId: user!.id,
  } : "skip");

  const recentJpmr = useQuery(api.jpmrLogs.getRecent, isReady ? {
    userId: user!.id,
  } : "skip");

  const reinforcement = useQuery(api.reinforcement.generatePositiveMessage, isReady ? {
    userId: user!.id,
  } : "skip");

  const appointments = useQuery(api.appointments.getTwoWayAppointmentsForPatient, isReady ? { userId: user!.id } : "skip");
  const streakInfo = useQuery(api.microGoals.getStreak, isReady ? { userId: user!.id, dateStr: getLocalDateString() } : "skip");
  const gamification = useQuery(api.microGoals.getGamificationStats, isReady ? {} : "skip");
  const dailyGoals = useQuery(api.microGoals.getTodayGoals, isReady ? { userId: user!.id, dateStr: getLocalDateString() } : "skip");
  const completeGoalMutation = useMutation(api.microGoals.completeGoal);

  const handleToggleHabit = async (habit: any) => {
    if (habit.completed || habit.skipped) return;
    try {
      await completeGoalMutation({ id: habit._id, dateStr: getLocalDateString() });
    } catch (err: any) {
      console.warn("Could not complete habit:", err?.message || err);
    }
  };

  // Phase 5: Determine single primary Emoty next action derived from existing state
  const todayDateStr = getLocalDateString();
  const hasLoggedEmotionToday = React.useMemo(() => {
    if (!recentEmotions || recentEmotions.length === 0) return false;
    const latest = recentEmotions[0];
    if (!latest?.createdAt) return false;
    const latestDateStr = new Date(latest.createdAt).toISOString().split("T")[0];
    return latestDateStr === todayDateStr;
  }, [recentEmotions, todayDateStr]);

  // Emoty's guide: server signals (exercise done today, recent reframes, upcoming appointment,
  // "Not now" choices) feed the same one-suggestion-at-a-time rules (common/homeEmotyAction.ts).
  const guideSignals = useQuery(
    api.emotyGuide.getMyGuideSignals,
    isReady ? { dateStr: todayDateStr, tzOffsetMinutes: new Date().getTimezoneOffset() } : "skip"
  );
  const dismissNextStep = useMutation(api.emotyGuide.dismissNextStep);
  const [dismissedToday, setDismissedToday] = React.useState<string[]>([]);
  const putOffStep = React.useCallback(
    (action: EmotyNextActionType) => {
      setDismissedToday((prev) => (prev.includes(action) ? prev : [...prev, action]));
      dismissNextStep({ action, dateStr: todayDateStr }).catch((err) => console.warn("Could not save Not now:", err?.message || err));
    },
    [dismissNextStep, todayDateStr]
  );

  const currentEmotyStep = React.useMemo(() => {
    return getEmotyNextStep({
      hasCheckedInToday,
      hasLoggedEmotionToday,
      dismissedEmotionFollowup,
      suggestedGoalStatus: suggestedGoal?.status,
      dismissedGoalFollowup,
      guide: guideSignals ? { ...guideSignals, dismissed: [...guideSignals.dismissed, ...dismissedToday] } : null,
      safetyElevated: !!safetyStatus?.crisis || !!safetyStatus?.elevatedSupport,
    });
  }, [hasCheckedInToday, hasLoggedEmotionToday, dismissedEmotionFollowup, suggestedGoal, dismissedGoalFollowup, guideSignals, dismissedToday, safetyStatus]);
  const currentEmotyAction = currentEmotyStep.action;

  const updateWellness = useMutation(api.wellness.updateProfile);

  React.useEffect(() => {
    if (user?.id) {
      updateWellness({ userId: user.id, timezoneOffsetMinutes: new Date().getTimezoneOffset() });
    }
  }, [user?.id]);

  const isScreeningComplete = (appUser ? !!appUser.screeningComplete : false) && !safetyStatus?.forceRetest;

  // Mount detection for daily check-in (synced with Convex dailyCheckins & SecureStore)
  React.useEffect(() => {
    if (todayCheckin !== undefined) {
      setHasCheckedInToday(Boolean(todayCheckin));
      if (todayCheckin?.mood) {
        const moodToCard: Record<string, { cardId: string; backendCode: string }> = {
          good: { cardId: "good", backendCode: "happy" },
          happy: { cardId: "good", backendCode: "happy" },
          calm: { cardId: "calm", backendCode: "calm" },
          low: { cardId: "low", backendCode: "sad" },
          sad: { cardId: "low", backendCode: "sad" },
          heavy: { cardId: "heavy", backendCode: "worried" },
          worried: { cardId: "heavy", backendCode: "worried" },
        };
        const mapped = moodToCard[todayCheckin.mood];
        if (mapped) {
          setSelectedHomeCard(mapped.cardId);
          setSelectedEmotionId(mapped.backendCode);
        }
      }
      return;
    }
    async function checkTodayCheckIn() {
      if (!user?.id || !isScreeningComplete) return;
      try {
        const todayStr = getLocalDateString();
        const key = `last_checkin_date_${user.id}`;
        const lastCheckin = await SecureStore.getItemAsync(key);
        if (lastCheckin !== todayStr) {
          setHasCheckedInToday(false);
        } else {
          setHasCheckedInToday(true);
        }
      } catch (e) {
        console.error(e);
      }
    }
    checkTodayCheckIn();
  }, [user?.id, isScreeningComplete, todayCheckin]);

  // Mount detection for attendance prompt
  React.useEffect(() => {
    if (!appointments) return;
    const now = Date.now();
    for (const appt of appointments) {
      // Check if accepted and NOT yet feedback completed
      if (appt.status === 'accepted' && !appt.isFeedbackCompleted && appt.date && appt.time) {
        try {
          // Parse using same logic
          const match = appt.time.match(/(\d+):(\d+)\s*(AM|PM)/i);
          let timeMs = 0;
          if (match) {
            let [_, hours, mins, modifier] = match;
            let h = parseInt(hours, 10);
            if (modifier.toUpperCase() === 'PM' && h < 12) h += 12;
            if (modifier.toUpperCase() === 'AM' && h === 12) h = 0;
            const d = new Date(`${appt.date}T${h.toString().padStart(2, '0')}:${mins}:00`);
            timeMs = d.getTime();
          } else {
            timeMs = new Date(`${appt.date} ${appt.time}`).getTime();
          }

          if (now > timeMs) {
            setAttendanceAppt(appt);
            setShowAttendancePrompt(true);
            break;
          }
        } catch (e) { }
      }
    }
  }, [appointments]);

  const handleAttendanceSubmit = async (attendedVal: "yes" | "no") => {
    try {
      await completeAppointment({
        appointmentId: attendanceAppt._id,
        attended: attendedVal,
        rating: attendedVal === "yes" ? parseInt(rating) : undefined,
        feedback: attendedVal === "yes" ? feedback : undefined,
        reason: attendedVal === "no" ? reason : undefined
      });
      setShowAttendancePrompt(false);
      setAttendanceYes(null);
      setThankYou(true);

      Animated.sequence([
        Animated.spring(scaleAnim, { toValue: 1.2, useNativeDriver: true }),
        Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true })
      ]).start();

      setTimeout(() => {
        setThankYou(false);
      }, 2000);
    } catch (e: any) {
      Alert.alert("Error", e.message);
    }
  };

  if (appUser === undefined || wellbeing === undefined || safetyStatus === undefined || appointments === undefined) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const alias = appUser?.alias || "there";

  const { recommendation } = isScreeningComplete
    ? generateInsightMessage({
      triage_level: safetyStatus?.elevatedSupport ? 'severe' : 'mild',
      alias,
      recentEmotions: recentEmotions ?? [],
      recentTools: recentJpmr ?? [],
    })
    : {
      recommendation: "Welcome to Emotify! Please complete your initial screening test to assess your wellbeing and unlock personalized therapeutic tools."
    };

  const isSevere = !!safetyStatus?.elevatedSupport;

  const guideButtonLabel =
    currentEmotyAction === "calm_tool"
      ? t(currentEmotyStep.tool === "grounding" ? "emotyGuide.groundingButton" : "emotyGuide.breathingButton")
      : currentEmotyAction === "reframe"
      ? t("emotyGuide.reframeButton")
      : t("emotyGuide.appointmentButton");

  const homePresence = getEmotyPresence({
    scene: "home",
    action: currentEmotyAction,
    highRisk: !!isSevere,
    justScreened: arrivedFrom === "screening" && currentEmotyAction === "checkin",
    safetyActive: isSafetyActive,
  });
  const checkinPresence = getEmotyPresence({
    scene: "checkin",
    selectedMood: selectedHomeCard as CheckinMood | null,
    safetyActive: isSafetyActive,
  });

  // Active emotion mapping for display
  const activeEmotion = recentEmotions && recentEmotions.length > 0 ? recentEmotions[0].emotion : null;
  const activeEmotionObj = EMOTIONS.find(e => e.id === activeEmotion);

  const tools = [
    { 
      id: 'emotion-map', 
      title: t("tools.howImFeelingTitle"),
      sub: t("tools.howImFeelingTag"),
      renderIcon: () => <Doodle name="head" size={64} wash="#A18FFF" />, 
      route: '/(auth)/tools/emotion-map', 
      locked: !isScreeningComplete 
    },
    { 
      id: 'breathing', 
      title: 'Breathing', 
      sub: 'Mindfulness', 
      renderIcon: () => <Doodle name="wind" size={64} wash="#8EC5D6" />, 
      route: '/(auth)/tools/breathing', 
      locked: !isScreeningComplete 
    },
    { 
      id: 'grounding', 
      title: 'Grounding', 
      sub: 'Sensory', 
      renderIcon: () => <Doodle name="pebbles" size={64} wash="#9BB168" />, 
      route: '/(auth)/tools/grounding', 
      locked: !isScreeningComplete 
    },
    { 
      id: 'jpmr', 
      title: 'Relax Now', 
      sub: 'Relaxation', 
      renderIcon: () => <Doodle name="lotus" size={64} wash="#FF8A5B" />, 
      route: '/(auth)/tools/jpmr', 
      locked: !isScreeningComplete 
    },
    { 
      id: 'reframe', 
      title: 'Think Differently', 
      sub: 'Thoughts', 
      renderIcon: () => <Doodle name="notebook" size={64} wash="#A18FFF" />, 
      route: '/(auth)/tools/reframe', 
      restricted: isSevere, 
      locked: !isScreeningComplete 
    },
    { 
      id: 'microgoals', 
      title: 'Small Steps', 
      sub: 'Habits', 
      renderIcon: () => <Doodle name="sprout" size={64} wash="#9BB168" />, 
      route: '/(auth)/tools/emoty-goal', 
      locked: !isScreeningComplete 
    }
  ];

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.98,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
    }).start();
  };

  const handleInlineCheckIn = async (emotionId: string) => {
    if (!user?.id) return;
    const wasEditingCheckIn = isEditingCheckIn;
    setIsSubmittingCheckIn(true);
    try {
      // Priority 7: Clean domain boundary - inline check-in writes strictly to dailyCheckins (no shadow write to emotionLogs)
      const todayStr = getLocalDateString();
      const moodMap: Record<string, string> = {
        happy: "good",
        calm: "calm",
        sad: "low",
        worried: "heavy",
      };
      const dailyMood = moodMap[emotionId] || "calm";
      await submitMorningCheckin({
        mood: dailyMood,
        dateStr: todayStr,
        allowUpdate: true,
      });

      // Update Emoty Avatar state using authoritative presentation resolver
      setAvatarState(resolveAvatarPresentationState({ userEmotion: emotionId, defaultState: "listening" }));

      await SecureStore.setItemAsync(`last_checkin_date_${user.id}`, todayStr);
      setHasCheckedInToday(true);
      setIsEditingCheckIn(false);

      setSelectedEmotionId(emotionId);
      const nextStep = getDailyCheckinNextStep(dailyMood, wasEditingCheckIn);
      if (nextStep.kind === "open_emotion_flow") {
        router.push({
          pathname: "/(auth)/tools/emotion-map",
          params: { primaryEmotion: nextStep.primaryEmotion },
        } as any);
      }
    } catch (e) {
      console.error(e);
      Alert.alert(t("common.error"), "Could not save your check-in. Please try again.");
    } finally {
      setIsSubmittingCheckIn(false);
    }
  };

  const getGreeting = () => {
    const hours = new Date().getHours();
    if (hours >= 5 && hours < 12) return t("home.greetingMorning");
    if (hours >= 12 && hours < 17) return t("home.greetingAfternoon");
    if (hours >= 17 && hours < 22) return t("home.greetingEvening");
    return t("home.greetingNight");
  };

  const currentMoodCode = hasCheckedInToday
    ? (selectedEmotionId || todayCheckin?.mood || "calm")
    : (todayCheckin?.mood || "calm");
  const loggedMoodLabel = currentMoodCode === "good" || currentMoodCode === "happy"
    ? t("home.moodGood") 
    : currentMoodCode === "calm"
    ? t("home.moodCalm") 
    : currentMoodCode === "low" || currentMoodCode === "sad"
    ? t("home.moodLow") 
    : currentMoodCode === "heavy" || currentMoodCode === "worried"
    ? t("home.moodHeavy") 
    : t("home.moodCalm");

  const acknowledgedMood = ({ happy: "good", calm: "calm", sad: "low", worried: "heavy" } as Record<string, string>)[selectedEmotionId ?? ""] ?? todayCheckin?.mood;
  const emotionMapPrimary = getEmotionMapPrimaryForDailyMood(acknowledgedMood);
  const emotionFollowupCopy = acknowledgedMood === "good" || acknowledgedMood === "happy"
    ? "Good to hear. What helped today?"
    : acknowledgedMood === "calm"
      ? "Calm is good. Want to stay with it a minute?"
      : acknowledgedMood === "low" || acknowledgedMood === "sad"
        ? "Sorry it's a low one. Want to talk?"
        : acknowledgedMood === "heavy" || acknowledgedMood === "worried"
          ? "That sounds like a lot. I'm here if you want to talk."
          : "How's today going?";

  return (
    <View style={styles.container}>
      <Decor width={Math.min(Dimensions.get("window").width, 420)} leaves={false} sunburst={false} />

      <ScrollView bounces={false} overScrollMode="never" contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={(e) => {
                bars.onScroll(e);
          scrollY.current = e.nativeEvent.contentOffset.y;
          setStatusBarStyle(scrollY.current > 200 ? "dark" : "light");
        }}
      >
        <View style={styles.header}>
          <HeaderArt />
          <View style={styles.headerTopRow}>
            <View style={styles.headerDateRow}>
              <Text style={styles.date}>{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</Text>
            </View>
            <NotificationBell />
          </View>
          <View style={styles.headerGreetingRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.greeting}>{getGreeting()},</Text>
              <Text style={styles.headerName} numberOfLines={1}>{alias}</Text>
            </View>
          </View>
          <View style={styles.companionRow}>
            <Reanimated.View entering={ZoomIn.springify()}>
            <TouchableOpacity
              style={styles.emotyAvatarCol}
              activeOpacity={0.8}
              onPress={() => router.push('/(auth)/tools/companion' as any)}
              accessibilityRole="button"
              accessibilityLabel={`Chat with ${avatarName}`}
            >
              <EmotyAvatar gender={avatarGender} state={homePresence.avatarState} size={64} live />
            </TouchableOpacity>
            </Reanimated.View>
            <Reanimated.View style={styles.bubbleCard} entering={FadeInLeft.delay(350).springify()}>
              <View style={styles.emotySpeechBubble}>
                <TouchableOpacity
                  style={styles.bubbleLink}
                  activeOpacity={0.7}
                  onPress={() => router.push('/(auth)/tools/companion' as any)}
                  accessibilityRole="button"
                  accessibilityHint={`Chat with ${avatarName}`}
                >
                {/* Contextual Speech Text */}
                <Text style={[styles.emotySpeechText, { flex: 1 }]}>
                  {homePresence.line
                    ? homePresence.line
                    : currentEmotyAction === "checkin"
                    ? `How are you today, ${alias}?`
                    : currentEmotyAction === "emotion_followup"
                    ? emotionFollowupCopy
                    : currentEmotyAction === "calm_tool"
                    ? t(currentEmotyStep.tool === "grounding" ? "emotyGuide.groundingCopy" : "emotyGuide.breathingCopy")
                    : currentEmotyAction === "reframe"
                    ? t("emotyGuide.reframeCopy")
                    : currentEmotyAction === "appointment_reminder"
                    ? t(guideSignals?.appointmentSoon === "today" ? "emotyGuide.appointmentTodayCopy" : "emotyGuide.appointmentTomorrowCopy")
                    : currentEmotyAction === "goal_suggestion"
                    ? t("home.goalSuggestedCopy", { companionName: avatarName })
                    : "Nothing you need to do right now."}
                </Text>
                  <View style={styles.bubbleGo}>
                    <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
                  </View>
                </TouchableOpacity>

                {/* Primary Emoty Next Action (At most ONE at a time) */}
                {currentEmotyAction === "emotion_followup" && (
                  <View style={styles.emotyContextualActionRow}>
                    <TouchableOpacity
                      style={[styles.emotyActionBtnPrimary, { backgroundColor: colors.primary }]}
                      activeOpacity={0.85}
                      onPress={() => router.push({
                        pathname: '/(auth)/tools/emotion-map',
                        params: emotionMapPrimary ? { primaryEmotion: emotionMapPrimary } : {},
                      } as any)}
                      accessibilityRole="button"
                      accessibilityLabel="Talk to me about how you feel"
                    >
                      <Ionicons name="chatbubbles" size={13} color="#FFFFFF" />
                      <Text style={styles.emotyActionBtnTextPrimary}>Talk to me</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.emotyActionBtnSecondary}
                      activeOpacity={0.7}
                      onPress={() => {
                        setDismissedEmotionFollowup(true);
                        putOffStep("emotion_followup");
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Maybe later"
                    >
                      <Text style={[styles.emotyActionBtnTextSecondary, { color: colors.textSecondary }]}>Maybe later</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {currentEmotyAction === "goal_suggestion" && suggestedGoal && (
                  <View style={styles.emotyGoalContainer}>
                    <View style={styles.emotyGoalTitleRow}>
                      <Ionicons name="sparkles" size={13} color="#16A34A" />
                      <Text style={[styles.emotyGoalPillTitle, { color: '#15803D' }]} numberOfLines={2}>
                        {suggestedGoal.goalTitle}
                      </Text>
                    </View>
                    {!!suggestedGoal.goalDescription && (
                      <Text style={styles.emotyGoalDescription} numberOfLines={2}>
                        {suggestedGoal.goalDescription}
                      </Text>
                    )}
                    <View style={styles.emotyContextualActionRow}>
                      <TouchableOpacity
                        style={[styles.emotyActionBtnPrimary, { backgroundColor: '#33302D' }]}
                        activeOpacity={0.85}
                        onPress={() => router.push({
                          pathname: '/(auth)/tools/emoty-goal',
                          params: { start: '1' },
                        } as any)}
                        accessibilityRole="button"
                        accessibilityLabel={`Start: ${suggestedGoal.goalTitle}`}
                      >
                        <Text style={styles.emotyActionBtnTextPrimary}>Start</Text>
                        <Ionicons name="arrow-forward" size={12} color="#FFFFFF" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.emotyActionBtnSecondary}
                        activeOpacity={0.7}
                        onPress={() => {
                          setDismissedGoalFollowup(true);
                          putOffStep("goal_suggestion");
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="Not now"
                      >
                        <Text style={[styles.emotyActionBtnTextSecondary, { color: colors.textSecondary }]}>Not now</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {(currentEmotyAction === "calm_tool" || currentEmotyAction === "reframe" || currentEmotyAction === "appointment_reminder") && (
                  <View style={styles.emotyContextualActionRow}>
                    <TouchableOpacity
                      style={[styles.emotyActionBtnPrimary, { backgroundColor: colors.primary }]}
                      activeOpacity={0.85}
                      onPress={() =>
                        router.push(
                          (currentEmotyAction === "calm_tool"
                            ? EMOTY_STEP_ROUTES[currentEmotyStep.tool ?? "breathing"]
                            : currentEmotyAction === "reframe"
                            ? EMOTY_STEP_ROUTES.reframe
                            : EMOTY_STEP_ROUTES.appointments) as any
                        )
                      }
                      accessibilityRole="button"
                      accessibilityLabel={guideButtonLabel}
                    >
                      <Ionicons
                        name={currentEmotyAction === "appointment_reminder" ? "calendar" : currentEmotyAction === "reframe" ? "bulb" : "leaf"}
                        size={13}
                        color="#FFFFFF"
                      />
                      <Text style={styles.emotyActionBtnTextPrimary}>{guideButtonLabel}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.emotyActionBtnSecondary}
                      activeOpacity={0.7}
                      onPress={() => putOffStep(currentEmotyAction)}
                      accessibilityRole="button"
                      accessibilityLabel={t("emotyGuide.notNow")}
                    >
                      <Text style={[styles.emotyActionBtnTextSecondary, { color: colors.textSecondary }]}>{t("emotyGuide.notNow")}</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {currentEmotyAction === "all_caught_up" && (
                  <View style={[styles.emotyGoalPill, {
                    backgroundColor: '#F0FDF4',
                    borderColor: '#BBF7D0',
                    borderWidth: 1,
                  }]}>
                    <Ionicons name="checkmark-circle" size={12} color="#16A34A" />
                    <Text style={[styles.emotyGoalPillTitle, { color: '#15803D' }]}>
                      {suggestedGoal?.status === "all_completed"
                        ? "Today's activity complete. Nice work!"
                        : "You're all caught up for today."}
                    </Text>
                  </View>
                )}

                {/* Only when there is no other suggestion, so the card never shows two buttons. */}
                {currentEmotyAction === "all_caught_up" && (
                <TouchableOpacity
                  style={[styles.chatCtaPill, { backgroundColor: colors.primary + '12' }]}
                  activeOpacity={0.8}
                  onPress={() => router.push('/(auth)/tools/companion' as any)}
                  accessibilityRole="button"
                  accessibilityLabel={`Chat with ${avatarName}`}
                >
                  <Ionicons name="chatbubble-ellipses" size={13} color={colors.primary} />
                  <Text style={[styles.chatCtaText, { color: colors.primary }]}>
                    {t("home.companionCta", { companionName: avatarName })}
                  </Text>
                  <Ionicons name="chevron-forward" size={13} color={colors.primary} />
                </TouchableOpacity>
                )}
              </View>
            </Reanimated.View>
          </View>
        </View>
        <View style={styles.headerSheet} />

        {/* Safety & Crisis Support Card when triage indicates high distress */}
        {isSevere && (
          <View style={styles.safetyCard}>
            <TouchableOpacity
              style={styles.safetyToggle}
              onPress={() => setSupportOpen(!supportOpen)}
              accessibilityRole="button"
              accessibilityState={{ expanded: supportOpen }}
            >
              <Ionicons name="shield-checkmark" size={18} color="#C62828" />
              <Text style={styles.safetyTitle}>{t("home.safetyEmergencyTitle")}</Text>
              <Ionicons name={supportOpen ? "chevron-up" : "chevron-down"} size={18} color="#991B1B" />
            </TouchableOpacity>
            {supportOpen && (
            <View style={styles.safetyActionsRow}>
              <TouchableOpacity
                style={styles.safetyActionBtnPrimary}
                onPress={() => Linking.openURL(HELPLINE_DIAL_URL)}
                accessibilityRole="button"
                accessibilityLabel={t("home.helplineCallAction")}
                activeOpacity={0.85}
              >
                <Ionicons name="call" size={15} color="#FFFFFF" />
                <Text style={styles.safetyActionTextPrimary}>{t("home.helplineCallAction")}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.safetyActionBtnSecondary}
                onPress={() => router.push('/(auth)/tools/appointments' as any)}
                accessibilityRole="button"
                accessibilityLabel={t("home.counselorConnectAction")}
                activeOpacity={0.85}
              >
                <Text style={styles.safetyActionTextSecondary}>{t("home.counselorConnectAction")}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.safetyActionBtnSecondary}
                onPress={() => router.push('/(auth)/tools/jpmr' as any)}
                accessibilityRole="button"
                accessibilityLabel={t("home.calmResetAction")}
                activeOpacity={0.85}
              >
                <Text style={styles.safetyActionTextSecondary}>{t("home.calmResetAction")}</Text>
              </TouchableOpacity>
            </View>
            )}
          </View>
        )}

        {/* PRIMARY COMPANION INTERACTION: DAILY CHECK-IN SECTION */}
        {isScreeningComplete && (!hasCheckedInToday || isEditingCheckIn) && (
          <View style={styles.inlineCheckInContainer}>
            <Text style={styles.inlineCheckInTitle}>{t("home.moodPrompt")}</Text>

            <MoodDial
              selected={selectedHomeCard}
              moods={[
                { id: "good", title: t("home.moodGood"), sub: t("home.moodDescGood") },
                { id: "calm", title: t("home.moodCalm"), sub: t("home.moodDescCalm") },
                { id: "low", title: t("home.moodLow"), sub: t("home.moodDescLow") },
                { id: "heavy", title: t("home.moodHeavy"), sub: t("home.moodDescHeavy") },
              ]}
              onSelect={(id) => {
                const backendCode = { good: "happy", calm: "calm", low: "sad", heavy: "worried" }[id];
                setSelectedHomeCard(id);
                setSelectedEmotionId(backendCode);
                setAvatarState(resolveAvatarPresentationState({ userEmotion: backendCode, defaultState: "listening" }));
              }}
            />

            {/* Daily mood confirmation */}
            {selectedHomeCard && (
              <View style={styles.intensityContainer}>
                <EmotyPresence presence={checkinPresence} size="xs" style={{ marginTop: 14 }} />
                <Button
                  title={isSubmittingCheckIn ? t("common.saving") : t("common.confirm")}
                  onPress={() => {
                    if (selectedEmotionId) {
                      handleInlineCheckIn(selectedEmotionId);
                    }
                  }}
                  loading={isSubmittingCheckIn}
                  disabled={!selectedEmotionId || isSubmittingCheckIn}
                  style={{ marginTop: 14, minHeight: 48 }}
                />

                {isEditingCheckIn && (
                  <TouchableOpacity
                    onPress={() => setIsEditingCheckIn(false)}
                    style={{ marginTop: 10, alignItems: 'center', padding: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel={t("common.cancel")}
                  >
                    <Text style={{ fontFamily: Theme.fontFamily.medium, fontSize: 13, color: colors.textSecondary }}>
                      {t("common.cancel")}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
        )}

        {/* DAILY CHECK-IN — ALREADY COMPLETED STATE */}
        {isScreeningComplete && hasCheckedInToday && !isEditingCheckIn && (
          <View style={styles.completedCheckInContainer}>
            <View style={styles.completedCheckInRow}>
              <View style={{ flex: 1, minWidth: 0, marginRight: 8 }}>
                <View style={styles.completedBadgeRow}>
                  <View style={styles.completedBadge}>
                    <Ionicons name="checkmark-circle" size={13} color="#10B981" />
                    <Text style={styles.completedBadgeText}>{t("home.checkInCompactTitle")}</Text>
                  </View>
                </View>
                <Text style={styles.completedMoodTitle} numberOfLines={1}>
                  {t("home.checkInMoodToday", { mood: loggedMoodLabel })}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setIsEditingCheckIn(true)}
                style={[styles.updateCheckInBtn, { backgroundColor: colors.primary + '14' }]}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={t("home.updateCheckIn")}
              >
                <Ionicons name="create-outline" size={14} color={colors.primary} />
                <Text style={[styles.updateCheckInBtnText, { color: colors.primary }]}>
                  {t("home.updateCheckIn")}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Onboarding Banner Card (If screening not complete) */}
        {!isScreeningComplete && (
          <TouchableOpacity
            style={styles.onboardingCard}
            activeOpacity={0.9}
            onPress={() => router.push('/(auth)/screening' as any)}
          >
            <LinearGradient
              colors={['#33302D', '#33302D']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.onboardingGradient}
            >
              <View style={styles.onboardingHeader}>
                <View style={styles.onboardingIconContainer}>
                  <Ionicons name="sparkles" size={24} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.onboardingTitle}>Unlock Your Wellbeing Path</Text>
                  <Text style={styles.onboardingProgressText}>Screening {overallProgress}% Complete</Text>
                </View>
              </View>

              <Text style={styles.onboardingDesc}>
                {recommendation}
              </Text>

              <View style={styles.onboardingProgressBg}>
                <View style={[styles.onboardingProgressBar, { width: `${overallProgress}%` }]} />
              </View>

              <View style={styles.onboardingBtn}>
                <Text style={styles.onboardingBtnText}>
                  {overallProgress > 0 ? "Resume Assessment" : "Start Assessment"}
                </Text>
                <Ionicons name="arrow-forward" size={16} color="#33302D" />
              </View>
            </LinearGradient>
            <View style={[styles.heroGlow, { backgroundColor: '#33302D' }]} />
          </TouchableOpacity>
        )}

        {/* 4. TODAY'S HABITS SECTION (Replaces legacy wellbeing companion card) */}
        {isScreeningComplete && (
          <View style={styles.habitsSection}>
            <View style={styles.habitsHeaderRow}>
              <View style={styles.habitsTitleRow}>
                <Text style={styles.habitsTitle}>Today's Habits</Text>
                {Array.isArray(dailyGoals) && dailyGoals.length > 0 && (
                  <View style={styles.habitsBadge}>
                    <Text style={styles.habitsBadgeText}>
                      {dailyGoals.filter((g: any) => g.completed).length}/{dailyGoals.length}
                    </Text>
                  </View>
                )}
              </View>
              <TouchableOpacity
                onPress={() => router.push('/(auth)/tools/microgoals' as any)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="View all habits"
              >
                <Text style={styles.habitsViewAllText}>View All</Text>
              </TouchableOpacity>
            </View>

            {/* Habit Cards or Empty State */}
            {dailyGoals && dailyGoals.length > 0 ? (
              <View style={styles.habitsList}>
                {dailyGoals.every((g: any) => g.completed) && <AllDone />}
                {dailyGoals.slice(0, 3).map((habit: any) => {
                  const isCompleted = habit.completed;
                  const look = habitLook(habit.goalTitle);
                  return (
                    <TouchableOpacity
                      key={habit._id}
                      style={[
                        styles.habitItemCard,
                        isCompleted && styles.habitItemCardCompleted,
                      ]}
                      activeOpacity={0.8}
                      onPress={() => router.push('/(auth)/tools/microgoals' as any)}
                      accessibilityRole="button"
                      accessibilityLabel={`${habit.goalTitle}, ${isCompleted ? 'completed' : 'not completed'}`}
                    >
                      <View style={[styles.habitIcon, { backgroundColor: look.tint }]}>
                        <Ionicons name={look.icon} size={20} color={look.ink} />
                      </View>

                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text
                          style={[
                            styles.habitTitle,
                            isCompleted && styles.habitTitleCompleted,
                          ]}
                          numberOfLines={1}
                        >
                          {habit.goalTitle}
                        </Text>
                      </View>

                      {/* Interactive checkbox */}
                      <TouchableOpacity
                        style={[
                          styles.habitCheckbox,
                          isCompleted && styles.habitCheckboxCompleted,
                        ]}
                        onPress={() => handleToggleHabit(habit)}
                        disabled={isCompleted || habit.skipped}
                        hitSlop={10}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: isCompleted }}
                        accessibilityLabel={`Mark ${habit.goalTitle} as ${isCompleted ? 'completed' : 'done'}`}
                      >
                        {isCompleted && <Ionicons name="checkmark" size={15} color="#FFFFFF" />}
                      </TouchableOpacity>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              <TouchableOpacity
                style={styles.habitsEmptyCard}
                activeOpacity={0.85}
                onPress={() => router.push('/(auth)/tools/emoty-goal' as any)}
                accessibilityRole="button"
                accessibilityLabel="Start a small step today"
              >
                <View style={styles.habitsEmptyContent}>
                  <View style={[styles.habitsEmptyIconCircle, { backgroundColor: colors.primary + '15' }]}>
                    <HabitMicrogoalIcon size={22} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={styles.habitsEmptyTitle}>No habits scheduled yet</Text>
                    <Text style={styles.habitsEmptySubtitle}>Build routine with a gentle small step today.</Text>
                  </View>
                  <View style={[styles.habitsEmptyBtn, { backgroundColor: colors.primary }]}>
                    <Text style={styles.habitsEmptyBtnText}>Add</Text>
                    <Ionicons name="add" size={14} color="#FFFFFF" />
                  </View>
                </View>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* 5. SMALL STEPS & ACTIONABLE WELLBEING TOOLS */}
        <Text style={styles.sectionTitle}>{t("home.quickToolsTitle")}</Text>

        {/* Tools Grid */}
        <View style={styles.toolsGrid}>
          {tools.slice(0, 4).map((tool) => (
            <View key={tool.id} style={{ width: '48%', flexGrow: 1 }}>
              <ToolCard
                tool={tool}
                colors={colors}
                styles={styles}
                isFullWidth={false}
                onPress={() => {
                  if (tool.locked) {
                    Alert.alert("Locked Module", "Please complete your initial Screening Test first to unlock therapeutic tools.");
                  } else if (tool.restricted) {
                    Alert.alert("Counselor Recommended", "This tool is best used with professional guidance during high distress.");
                  } else {
                    router.push(tool.route as any);
                  }
                }}
              />
            </View>
          ))}
        </View>

        {/* 6. EXISTING SECONDARY CONTENT: APPOINTMENTS & METRICS */}
        {/* Clinical Appointments Section */}
        {isScreeningComplete && appointments?.some((a: any) => a.date === getLocalDateString() && (a.status === "accepted" || a.status === "pending")) && (
          <View style={styles.appointmentSection}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Theme.spacing.md, marginTop: 8 }}>
              <Text style={{ fontFamily: Theme.fontFamily.bold, fontSize: 20, color: colors.text }}>Today's Appointments</Text>
              <TouchableOpacity onPress={() => router.push('/(auth)/tools/appointments' as any)}>
                <Text style={{ color: colors.primary, fontWeight: '600' }}>View More</Text>
              </TouchableOpacity>
            </View>
            {(() => {
              const todayStr = getLocalDateString();
              const todaysAppts = appointments?.filter((appt: any) => appt.date === todayStr && (appt.status === "accepted" || appt.status === "pending")) || [];

              if (todaysAppts.length === 0) {
                return (
                  <TouchableOpacity
                    style={styles.appointmentPromoCard}
                    activeOpacity={0.9}
                    onPress={() => router.push('/(auth)/tools/appointments' as any)}
                  >
                    <View style={styles.appointmentPromoRow}>
                      <View style={[styles.appointmentIconCircle, { backgroundColor: colors.primary + '15' }]}>
                        <Ionicons name="calendar-outline" size={20} color={colors.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.appointmentPromoTitle}>No sessions scheduled today</Text>
                        <Text style={styles.appointmentPromoSub}>Connect with your counselor for personal guidance.</Text>
                      </View>
                      <View style={styles.appointmentPromoBtn}>
                        <Text style={styles.appointmentPromoBtnText}>Schedule</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              }

              return (
                <View style={{ gap: 12 }}>
                  {todaysAppts.map((appt: any) => {
                    return (
                      <View key={appt._id} style={styles.appointmentCard}>
                        <View style={styles.appointmentRow}>
                          <View style={[styles.appointmentIconCircle, { backgroundColor: colors.primary + '15' }]}>
                            <Ionicons name="calendar" size={22} color={colors.primary} />
                          </View>
                          <View style={styles.appointmentContent}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                              <Text style={styles.appointmentDate}>{appt.title}</Text>
                              <View style={styles.liveBadge}>
                                <Text style={styles.liveBadgeText}>{appt.status.toUpperCase()}</Text>
                              </View>
                            </View>
                            <Text style={styles.appointmentTime}>{appt.time}</Text>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              );
            })()}
          </View>
        )}

      </ScrollView>
      {bars.shade("#FDE0C4", "#FDFBF6")}

      {/* 6. ATTENDANCE PROMPT MODAL */}
      <PopupModal visible={showAttendancePrompt}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <TouchableOpacity onPress={() => setShowAttendancePrompt(false)} style={{ position: 'absolute', top: 12, right: 12, zIndex: 10, padding: 8 }}>
              <Ionicons name="close" size={24} color="#736B66" />
            </TouchableOpacity>
            <Text style={[styles.modalTitle, { textAlign: 'center', marginBottom: 8 }]}>Did you attend appointment today?</Text>
            {attendanceAppt && (
              <Text style={{ color: '#736B66', textAlign: 'center', marginBottom: 20 }}>{attendanceAppt.title}</Text>
            )}

            {attendanceYes === null ? (
              <View style={{ flexDirection: 'row', gap: 16, justifyContent: 'center' }}>
                <TouchableOpacity onPress={() => setAttendanceYes(true)} style={[{ padding: 12, borderRadius: 8, alignItems: 'center' }, { backgroundColor: '#10b981', flex: 1 }]}><Text style={{ color: '#fff', fontWeight: 'bold' }}>Yes</Text></TouchableOpacity>
                <TouchableOpacity onPress={() => setAttendanceYes(false)} style={[{ padding: 12, borderRadius: 8, alignItems: 'center' }, { backgroundColor: '#ef4444', flex: 1 }]}><Text style={{ color: '#fff', fontWeight: 'bold' }}>No</Text></TouchableOpacity>
              </View>
            ) : attendanceYes === true ? (
              <View>
                <Text style={{ color: colors.text, marginBottom: 8, fontFamily: Theme.fontFamily.bold, textAlign: 'center' }}>Rate your session</Text>
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 20, justifyContent: 'center' }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <TouchableOpacity key={`att-s-${star}`} onPress={() => setRating(star.toString())}>
                      <Ionicons name={parseInt(rating) >= star ? "star" : "star-outline"} size={40} color="#F59E0B" />
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput placeholder="How did it go?" value={feedback} onChangeText={setFeedback} multiline style={[{ padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#E8E1DD' }, { height: 80, backgroundColor: colors.background, color: colors.text }]} placeholderTextColor={'#A39B95'} />
                <TouchableOpacity onPress={() => handleAttendanceSubmit("yes")} style={[{ padding: 12, borderRadius: 8, alignItems: 'center' }, { backgroundColor: colors.primary, marginTop: 10 }]}><Text style={{ color: '#fff', fontWeight: 'bold' }}>Submit Feedback</Text></TouchableOpacity>
              </View>
            ) : (
              <View>
                <Text style={{ color: colors.text, marginBottom: 8, fontFamily: Theme.fontFamily.bold }}>Reason for not attending</Text>
                <TextInput placeholder="Why couldn't you make it?" value={reason} onChangeText={setReason} multiline style={[{ padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#E8E1DD' }, { height: 80, backgroundColor: colors.background, color: colors.text }]} placeholderTextColor={'#A39B95'} />
                <TouchableOpacity onPress={() => handleAttendanceSubmit("no")} style={[{ padding: 12, borderRadius: 8, alignItems: 'center' }, { backgroundColor: colors.primary, marginTop: 10 }]}><Text style={{ color: '#fff', fontWeight: 'bold' }}>Submit Reason</Text></TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </PopupModal>

      {/* THANK YOU OVERLAY */}
      {thankYou && (
        <View style={[StyleSheet.absoluteFill, { zIndex: 10000, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background + 'EE' }]}>
          <Animated.View style={{ transform: [{ scale: scaleAnim }], alignItems: 'center', backgroundColor: '#FFFFFF', padding: 32, borderRadius: 24 }}>
            <View style={{ marginBottom: 16 }}>
              <EmotyAvatar state="celebrating" size="md" />
            </View>
            <Text style={{ fontSize: 28, fontFamily: Theme.fontFamily.bold, color: colors.primary }}>Thank You!</Text>
          </Animated.View>
        </View>
      )}

    </View>
  );
}

function stylesFactory(colors: any) {
  return {
  container: { flex: 1, backgroundColor: '#FDFBF6' },
  // A very large circle: only its lower arc shows, giving the header its curve.
  glowBall: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    opacity: 0.5,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: "center",
    alignItems: "center",
  } as const,
  content: {
    padding: Theme.spacing.lg,
    paddingTop: 60,
    paddingBottom: 100, // Just clears the floating tab bar
  },
  // Full-bleed tint that takes its colour from today's mood.
  header: { marginHorizontal: -Theme.spacing.lg, marginTop: -60, paddingTop: 52, paddingBottom: 44, paddingHorizontal: Theme.spacing.lg, backgroundColor: '#FDE0C4', overflow: 'hidden' },
  // Rounded page sheet that slides up over the header art
  headerSheet: { height: 28, marginTop: -28, marginHorizontal: -Theme.spacing.lg, backgroundColor: '#FDFBF6', borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  headerTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerDateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerGreetingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  headerName: { fontFamily: Theme.fontFamily.bold, fontSize: 36, color: '#33302D'},
  headerEdge: { position: 'absolute', left: 0, right: 0, bottom: -1 },
  greeting: { fontFamily: Theme.fontFamily.medium, fontSize: 20, color: '#33302D'},
  date: { fontFamily: Theme.fontFamily.medium, fontSize: 14, color: '#6B5546' },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...Theme.shadows.tertiary,
  } as const,
  avatarText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  moodStatusBadge: {
    borderWidth: 1.5,
    borderRadius: Theme.borderRadius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'center',
  },
  moodStatusText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 12,
  },
  pointsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    ...Theme.shadows.tertiary,
  } as const,
  pointsBadgeText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 13,
  },
  emotyHeroCard: { borderRadius: 28, borderCurve: 'continuous', padding: 16, marginBottom: 14, backgroundColor: '#E7EFE2' },
  emotyHeroContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  } as const,
  emotyAvatarCol: {
    alignItems: 'center',
    justifyContent: 'center',
  } as const,
  avatarNameBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    marginTop: 6,
  } as const,
  avatarNameBadgeText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 11,
  },
  chatCtaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 8,
    alignSelf: 'flex-start',
  } as const,
  chatCtaText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 11,
  },
  emotyGoalPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    marginTop: 8,
    alignSelf: 'stretch',
  } as const,
  emotyGoalPillTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },
  emotyGoalDescription: {
    fontFamily: Theme.fontFamily.regular,
    fontSize: 12,
    lineHeight: 17,
    color: '#3F5F4B',
    marginTop: 2,
  },
  emotyGoalPillAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  } as const,
  emotyGoalPillActionText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 11,
    color: '#16A34A',
  },
  emotyBubbleCol: {
    flex: 1,
  } as const,
  emotySpeechBubble: { paddingVertical: 2 },
  emotySpeechText: { fontFamily: Theme.fontFamily.medium, fontSize: 15, color: '#1F2A24', lineHeight: 21 },
  emotyContextualActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  } as const,
  emotyActionBtnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    ...Theme.shadows.tertiary,
  } as const,
  emotyActionBtnTextPrimary: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  emotyActionBtnSecondary: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  } as const,
  emotyActionBtnTextSecondary: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 12,
  },
  emotyGoalContainer: {
    marginTop: 8,
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  } as const,
  emotyGoalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  } as const,
  growthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  } as const,
  growthText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 11,
    color: colors.textSecondary,
  },
  intensityContainer: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#E8E1DD',
  } as const,
  // Completed checkin styles
  completedCheckInContainer: { borderRadius: 28, borderCurve: 'continuous', padding: 16, marginBottom: 14, backgroundColor: '#FDE8DC' },
  completedCheckInRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  } as const,
  completedBadgeRow: {
    marginBottom: 4,
  } as const,
  completedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    alignSelf: 'flex-start',
  } as const,
  completedBadgeText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 10,
    color: '#059669',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  } as const,
  completedMoodTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 14,
    color: colors.text,
  } as const,
  updateCheckInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    flexShrink: 0,
  } as const,
  updateCheckInBtnText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 12,
  } as const,
  // Inline mood checkin styles
  inlineCheckInContainer: { borderRadius: 28, borderCurve: 'continuous', padding: 16, marginBottom: 14, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#E7EFE2' },
  inlineCheckInHeaderRow: {
    marginBottom: 6,
  },
  sparkleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(47, 107, 102, 0.08)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  sparkleBadgeText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 10,
    color: colors.primary,
    letterSpacing: 0.8,
  },
  inlineCheckInTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 18,
    color: colors.text,
    marginBottom: 4,
    marginTop: 4,
  },
  inlineCheckInSubtitle: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: Theme.spacing.md,
    lineHeight: 18,
  },
  inlineMoodScroll: {
    paddingVertical: 4,
    gap: 10,
    flexDirection: 'row',
  } as const,
  inlineMoodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1.5,
    ...Theme.shadows.tertiary,
  } as const,
  inlineEmojiBubble: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  } as const,
  inlineMoodEmoji: {
    fontSize: 18,
  },
  inlineMoodText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 13,
    color: colors.text,
    textAlign: 'left',
  },
  // Onboarding styles (when screening not complete)
  onboardingCard: {
    marginBottom: Theme.spacing.xl,
    borderRadius: Theme.borderRadius.xl,
    overflow: 'hidden',
    ...Theme.shadows.primary,
  } as const,
  onboardingGradient: {
    padding: Theme.spacing.xl,
  } as const,
  onboardingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  } as const,
  onboardingIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  } as const,
  onboardingTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
  },
  onboardingProgressText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 2,
  },
  onboardingDesc: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 13,
    color: 'rgba(255,255,255,0.9)',
    lineHeight: 18,
    marginBottom: 16,
  },
  onboardingProgressBg: {
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 3,
    marginBottom: 16,
    overflow: 'hidden',
  } as const,
  onboardingProgressBar: {
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 3,
  },
  onboardingBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: Theme.borderRadius.md,
    paddingVertical: 10,
    ...Theme.shadows.tertiary,
  } as const,
  onboardingBtnText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 13,
    color: '#33302D',
  },
  // Today's Habits Section styles (Phase 1)
  habitsSection: {
    marginBottom: Theme.spacing.xl,
  } as const,
  habitsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Theme.spacing.sm,
  } as const,
  habitsTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  } as const,
  habitsTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 18,
    color: colors.text,
  },
  habitsBadge: {
    backgroundColor: colors.primary + '15',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  } as const,
  habitsBadgeText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 12,
    color: colors.primary,
  },
  habitsViewAllText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 13,
    color: colors.primary,
  },
  habitsList: {
    gap: 10,
  } as const,
  habitItemCard: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 12, borderRadius: 22, borderCurve: 'continuous', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#ECE7DD' },
  habitItemCardCompleted: {
    backgroundColor: '#FBF9F8',
    borderColor: '#E8E1DD',
    opacity: 0.7,
  } as const,
  habitIcon: { width: 42, height: 42, borderRadius: 14, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  habitCheckbox: {
    width: 28,
    height: 28,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#D6CFCB',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  } as const,
  habitCheckboxCompleted: {
    backgroundColor: colors.success || '#10B981',
    borderColor: colors.success || '#10B981',
  } as const,
  habitTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 14,
    color: colors.text,
  },
  habitTitleCompleted: {
    textDecorationLine: 'line-through',
    color: colors.textSecondary,
  },
  habitDesc: {
    fontFamily: Theme.fontFamily.regular,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  habitPointsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1ECE9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  } as const,
  habitPointsText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 11,
    color: colors.textSecondary,
  },
  habitsEmptyCard: { borderRadius: 28, borderCurve: 'continuous', padding: 16, backgroundColor: '#ECEAF8' },
  habitsEmptyContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
  } as const,
  habitsEmptyIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  } as const,
  habitsEmptyTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 14,
    color: colors.text,
  },
  habitsEmptySubtitle: {
    fontFamily: Theme.fontFamily.regular,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  habitsEmptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  } as const,
  habitsEmptyBtnText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  // Stats Section
  scoreRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: Theme.spacing.xl,
  } as const,
  scoreCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: Theme.borderRadius.lg,
    padding: 14,
    alignItems: 'flex-start',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.04)',
    ...Theme.shadows.tertiary,
  } as const,
  scoreHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    alignItems: 'center',
    marginBottom: 6,
  } as const,
  scoreBadgeMini: {
    backgroundColor: '#F1ECE9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  scoreBadgeMiniText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 9,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  } as const,
  scoreValue: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 22,
    color: colors.text,
  },
  scoreMax: {
    fontSize: 11,
    fontFamily: Theme.fontFamily.medium,
    color: colors.textMuted,
  },
  scoreLabel: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 9,
    color: colors.textMuted,
    letterSpacing: 0.5,
    marginTop: 2,
    textTransform: 'uppercase',
  } as const,
  metricTrack: {
    height: 4,
    backgroundColor: '#E8E1DD',
    borderRadius: 2,
    width: '100%',
    marginTop: 8,
    marginBottom: 4,
    overflow: 'hidden',
  } as const,
  metricFill: {
    height: '100%',
    borderRadius: 2,
  },
  metricDesc: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 8,
    color: colors.textMuted,
  },
  // Clinical Appointments Section
  appointmentSection: {
    marginBottom: Theme.spacing.xl,
  },
  appointmentCard: { borderRadius: 24, borderCurve: 'continuous', padding: 16, backgroundColor: '#ECEAF8' },
  appointmentRow: {
    flexDirection: 'row',
    padding: Theme.spacing.lg,
    alignItems: 'center',
    gap: 14,
    zIndex: 1,
  } as const,
  appointmentIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  } as const,
  appointmentContent: {
    flex: 1,
  },
  appointmentDate: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 16,
    color: colors.text,
  },
  appointmentTime: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 2,
  },
  liveBadge: {
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  liveBadgeText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 9,
    color: '#22C55E',
    letterSpacing: 0.5,
  },
  // Appointments promo styles
  appointmentPromoCard: { borderRadius: 24, borderCurve: 'continuous', padding: 16, backgroundColor: '#ECEAF8' },
  appointmentPromoRow: {
    flexDirection: 'row',
    padding: 14,
    alignItems: 'center',
    gap: 12,
    zIndex: 1,
  } as const,
  appointmentPromoTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 14,
    color: colors.text,
  },
  appointmentPromoSub: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  appointmentPromoBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    ...Theme.shadows.tertiary,
  } as const,
  appointmentPromoBtnText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 11,
    color: '#FFFFFF',
  },
  // Section and Tools Grid
  sectionTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 20,
    color: colors.text,
    marginBottom: Theme.spacing.md,
    marginTop: 8,
  },
  toolsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 } as const,
  toolCard: { width: '100%', minHeight: 140, borderRadius: 26, borderCurve: 'continuous', padding: 14, justifyContent: 'space-between', gap: 12 },
  toolTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  toolPicture: { width: 60, height: 60, borderRadius: 20, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  toolGo: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  toolIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.02)',
  } as const,
  toolEmoji: {
    fontSize: 20,
  },
  toolTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 15,
    textAlign: 'left',
  },
  toolSub: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 11,
    marginTop: 2,
    textAlign: 'left',
  },
  toolAccessBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    alignSelf: 'flex-end',
  } as const,
  lockOverlay: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    backgroundColor: '#F1ECE9',
    borderRadius: 8,
    padding: 3,
    borderWidth: 1,
    borderColor: '#E8E1DD',
    justifyContent: 'center',
    alignItems: 'center',
  } as const,
  heroGlow: {
    position: 'absolute',
    bottom: -10,
    left: '10%',
    width: '80%',
    height: 20,
    opacity: 0.12,
    borderRadius: 20,
  } as const,
  // Modal overlay
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Theme.spacing.lg,

  },
  modalContent: {
    width: '100%',
    maxHeight: '80%',
    backgroundColor: '#FFFFFF',
    borderRadius: Theme.borderRadius.xl,
    padding: Theme.spacing.xl,
    ...Theme.shadows.primary,
  },
  modalTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 24,
    color: '#241509',
    textAlign: 'center',
    marginBottom: 8,
  },
  modalSubtitle: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 14,
    color: '#736B66',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },
  modalGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
    paddingBottom: 16,
  } as const,
  modalOptionCard: {
    width: '47%',
    backgroundColor: '#FBF9F8',
    borderRadius: Theme.borderRadius.md,
    padding: Theme.spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
    minHeight: 80,
  } as const,
  modalOptionEmoji: {
    fontSize: 28,
    marginBottom: 6,
  },
  modalOptionText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 13,
    color: '#4E3829',
    textAlign: 'center',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  } as const,
  // Safety Card styles
  safetyCard: { borderRadius: 20, borderCurve: 'continuous', paddingHorizontal: 10, marginBottom: 14, backgroundColor: '#FDEDEA' },
  safetyToggle: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 4 },
  safetyIconContainer: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  } as const,
  safetyTitle: { flex: 1, fontFamily: Theme.fontFamily.bold, fontSize: 14, color: '#991B1B' },
  safetySubtitle: { fontFamily: Theme.fontFamily.medium, fontSize: 12, lineHeight: 17, color: '#7A2E2E', textAlign: 'center', marginTop: 2 },
  safetyActionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingBottom: 10 },
  safetyActionBtnPrimary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 999, width: '100%', minHeight: 36, backgroundColor: '#C62828' },
  safetyActionTextPrimary: { fontFamily: Theme.fontFamily.bold, fontSize: 12, color: '#FFFFFF' },
  safetyActionBtnSecondary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 999, flex: 1, minHeight: 32, paddingHorizontal: 4, backgroundColor: '#FFFFFF' },
  safetyActionTextSecondary: { fontFamily: Theme.fontFamily.bold, fontSize: 11, color: '#1F2A24' },
  companionRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 20 },
  bubbleCard: { flex: 1, padding: 14, borderRadius: 20, borderCurve: 'continuous', backgroundColor: '#FFFFFF' },
  bubbleLink: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 32 },
  bubbleGo: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#33302D' },
  };
}

/** Header bell: opens the notification centre; the badge is the server's unread count. */
function NotificationBell() {
  const router = useRouter();
  const colors = useThemeColors();
  const { t } = useLanguage();
  const unread = useQuery(api.notificationCenter.unreadCount, {});
  const label = badgeLabel(unread);
  return (
    <TouchableOpacity
      onPress={() => router.push("/(auth)/notifications" as any)}
      accessibilityRole="button"
      accessibilityLabel={t("notifications.centre.bellLabel", { count: unread?.count ?? 0 })}
      style={{ width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF", borderWidth: 1.5, borderColor: "#33302D" }}
    >
      <Ionicons name="notifications-outline" size={20} color="#33302D" />
      {label && (
        <View style={{ position: "absolute", top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: "#FB9459", alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#33302D", fontSize: 10, fontFamily: Theme.fontFamily.bold }}>{label}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}
