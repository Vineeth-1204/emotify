import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator, Dimensions, Platform, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { useAppAuth } from "@/utils/auth";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Colors } from "@/constants/Colors";
import { Theme } from "@/constants/Theme";
import { Button } from "@/components/ui/Button";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Circle } from "react-native-svg";
import Reanimated, { SlideInDown } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAvatar } from "@/context/AvatarContext";
import { EmotyAvatar } from "@/components/avatar/EmotyAvatar";
import { EmotyPresence } from "@/components/avatar/EmotyPresence";
import { getEmotyPresence } from "@/common/emotyPresence";
import { CalmPointToken } from "@/components/svg/system";
import {
  HappyEmotionIcon,
  CalmEmotionIcon,
  SadEmotionIcon,
  WorriedEmotionIcon,
  AngryEmotionIcon,
  TiredEmotionIcon,
} from "@/components/svg/emotions";
import { getLocalDateString } from "@/utils/date";
import { initialWindowMetrics } from "react-native-safe-area-context";
import { PopupModal, Sheet } from "@/components/ui/PopupModal";

const { width } = Dimensions.get('window');

const MOODS = [
  { label: "Great", value: "great", Icon: HappyEmotionIcon },
  { label: "Good", value: "good", Icon: CalmEmotionIcon },
  { label: "Okay", value: "okay", Icon: CalmEmotionIcon },
  { label: "Low", value: "low", Icon: SadEmotionIcon },
  { label: "Stressed", value: "stressed", Icon: WorriedEmotionIcon },
  { label: "Tired", value: "tired", Icon: TiredEmotionIcon },
  { label: "Frustrated", value: "frustrated", Icon: AngryEmotionIcon }
];

const COMPLETED_CONGRATS = [
  "Nice! Small wins stack up.",
  "You did it. Your brain likes routine.",
  "Every tiny step matters.",
  "Great job showing up for yourself.",
  "You've just trained your mind to choose calm."
];

const FELT = {
  better: { label: "Better", icon: "happy-outline", ink: "#2F6B2A" },
  same: { label: "Same", icon: "remove-circle-outline", ink: "#7A5600" },
  worse: { label: "Worse", icon: "sad-outline", ink: "#4C3FA3" },
} as const;

/** A progress ring with an icon inside, and the count underneath. */
function Ring({ value, target, color, icon, label }: { value: number; target: number; color: string; icon: keyof typeof Ionicons.glyphMap; label: string }) {
  const length = 2 * Math.PI * 30;
  const done = target > 0 ? Math.min(1, value / target) : 0;
  return (
    <View style={{ alignItems: 'center', flex: 1 }} accessible accessibilityLabel={`${label}: ${value} of ${target}`}>
      <View style={{ width: 72, height: 72, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={72} height={72} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
          <Circle cx={36} cy={36} r={30} stroke="#FFFFFF" strokeWidth={8} fill="none" />
          {done > 0 && <Circle cx={36} cy={36} r={30} stroke={color} strokeWidth={8} fill="none" strokeLinecap="round" strokeDasharray={`${length * done} ${length}`} />}
        </Svg>
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <Text style={{ fontFamily: Theme.fontFamily.bold, fontSize: 15, color: Colors.text, marginTop: 6 }}>{value}/{target}</Text>
      <Text style={{ fontFamily: Theme.fontFamily.medium, fontSize: 12, color: Colors.textSecondary }}>{label}</Text>
    </View>
  );
}

const BADGES_DEFINITIONS = [
  { id: "first_step", name: "First Step", desc: "Complete First Goal", icon: "footsteps-outline", color: "#10B981" },
  { id: "beginner_streak", name: "Beginner Streak", desc: "3 Day Streak", icon: "flame-outline", color: "#3B82F6" },
  { id: "consistent", name: "Consistent", desc: "7 Day Streak", icon: "flash-outline", color: "#EF4444" },
  { id: "strong_mind", name: "Strong Mind", desc: "14 Day Streak", icon: "shield-outline", color: "#EC4899" },
  { id: "habit_builder", name: "Habit Builder", desc: "30 Day Streak", icon: "heart-outline", color: "#F59E0B" },
  { id: "calm_builder", name: "Calm Builder", desc: "Earn 100 points", icon: "ribbon-outline", color: "#6B4C38" }
];

export default function MicroGoalsScreen() {
  const router = useRouter();
  const { user } = useAppAuth();
  const insets = useSafeAreaInsets();
  const { isSafetyActive } = useAvatar();

  // Convex Queries
  const todayCheckin = useQuery(api.microGoals.getTodayCheckin, { dateStr: getLocalDateString() });
  const dailyGoals = useQuery(api.microGoals.getTodayGoals, { userId: user?.id ?? "", dateStr: getLocalDateString() });
  const symptomData = useQuery(api.microGoals.getTodaySymptomGoals, { userId: user?.id ?? "", dateStr: getLocalDateString() });
  const symptomWeeklySummary = useQuery(api.microGoals.getSymptomWeeklySummary, { userId: user?.id ?? "" });
  const streakInfo = useQuery(api.microGoals.getStreak, { userId: user?.id ?? "", dateStr: getLocalDateString() });
  const gamification = useQuery(api.microGoals.getGamificationStats);
  const weeklyMission = useQuery(api.microGoals.getWeeklyMission);
  const monthlyChallenge = useQuery(api.microGoals.getMonthlyChallenge);
  const badgesEarned = useQuery(api.microGoals.getBadges, { userId: user?.id ?? "" });
  const goalHistory = useQuery(api.microGoals.getGoalHistory, { userId: user?.id ?? "" });
  const weeklySummary = useQuery(api.microGoals.getWeeklySummary, { userId: user?.id ?? "" });

  // Convex Mutations
  const submitCheckin = useMutation(api.microGoals.submitMorningCheckin);
  const completeGoalWithFeeling = useMutation(api.microGoals.completeGoalWithFeeling);
  const generateSymptomGoals = useMutation(api.microGoals.generateSymptomMicroGoals);
  const scheduleGoalRelative = useMutation(api.microGoals.scheduleGoalRelative);
  const snoozeGoal = useMutation(api.microGoals.snoozeGoal);
  const skipGoal = useMutation(api.microGoals.skipGoal);

  // States
  const [activeTab, setActiveTab] = useState<"goals" | "progress" | "history">("goals");
  const [selectedGoal, setSelectedGoal] = useState<any | null>(null);
  const [isCheckinLoading, setIsCheckinLoading] = useState(false);
  const [isMutationLoading, setIsMutationLoading] = useState(false);
  const [isDetailsVisible, setIsDetailsVisible] = useState(false);
  const [isScheduleVisible, setIsScheduleVisible] = useState(false);
  const [isFeelingVisible, setIsFeelingVisible] = useState(false);
  const [isCelebrationVisible, setIsCelebrationVisible] = useState(false);
  const [isSnoozeVisible, setIsSnoozeVisible] = useState(false);

  // Completion awards data
  const [rewardData, setRewardData] = useState<{ xp: number; coins: number; levelUp: boolean; perfectDay: boolean; newLevel: number } | null>(null);

  useEffect(() => {
    if (dailyGoals !== undefined && dailyGoals.length === 0 && symptomData && !symptomData.safetyOverride) {
      generateSymptomGoals({ dateStr: getLocalDateString() }).catch(() => {});
    }
  }, [dailyGoals, symptomData]);

  if (
    dailyGoals === undefined ||
    streakInfo === undefined ||
    gamification === undefined ||
    weeklyMission === undefined ||
    monthlyChallenge === undefined ||
    badgesEarned === undefined ||
    goalHistory === undefined
  ) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  const completedCount = dailyGoals.filter((g: any) => g.completed).length;
  const totalGoalsCount = dailyGoals.length;
  const progressPercent = totalGoalsCount > 0 ? completedCount / totalGoalsCount : 0;

  // Level computation logic
  const currentLevel = gamification?.level || 1;
  const coinsVal = gamification?.coins || 0;

  // Handler functions
  const handleMoodSelect = async (mood: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => { });
    setIsCheckinLoading(true);
    try {
      await submitCheckin({ mood });
    } catch (e: any) {
      Alert.alert("Check-in Failed", e.message || "Failed to submit check-in. Try again.");
    } finally {
      setIsCheckinLoading(false);
    }
  };

  const handleOpenGoalDetails = (goal: any) => {
    setSelectedGoal(goal);
    setIsDetailsVisible(true);
  };

  const handleOpenRelativeScheduling = () => {
    setIsDetailsVisible(false);
    setIsScheduleVisible(true);
  };

  const handleScheduleSelect = async (minutes: number) => {
    if (!selectedGoal) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
    setIsMutationLoading(true);
    try {
      await scheduleGoalRelative({ id: selectedGoal._id, offsetMinutes: minutes });
      setIsScheduleVisible(false);
      setSelectedGoal(null);
      Alert.alert("Goal Scheduled", `Goal set for relative reminder.`);
    } catch (e: any) {
      Alert.alert("Scheduling Error", e.message || "Could not schedule goal.");
    } finally {
      setIsMutationLoading(false);
    }
  };

  const handleOpenSnooze = (goal: any) => {
    setSelectedGoal(goal);
    setIsSnoozeVisible(true);
  };

  const handleSnoozeSelect = async (minutes: number) => {
    if (!selectedGoal) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
    setIsMutationLoading(true);
    try {
      await snoozeGoal({ id: selectedGoal._id, snoozeMinutes: minutes });
      setIsSnoozeVisible(false);
      setSelectedGoal(null);
      Alert.alert("Goal Snoozed", `Goal snoozed for ${minutes} minutes.`);
    } catch (e: any) {
      Alert.alert("Snooze Error", e.message || "Could not snooze goal.");
    } finally {
      setIsMutationLoading(false);
    }
  };

  const handleTriggerComplete = (goal: any) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => { });
    setSelectedGoal(goal);
    setIsFeelingVisible(true);
  };

  const handleCompleteWithFeeling = async (feeling: string) => {
    if (!selectedGoal) return;
    setIsFeelingVisible(false);
    setIsMutationLoading(true);
    try {
      const pre = selectedGoal.preIntensity ?? 6;
      const calculatedPost =
        feeling === "better"
          ? Math.max(1, pre - 2)
          : feeling === "same"
          ? pre
          : Math.min(10, pre + 1);

      const res = await completeGoalWithFeeling({
        id: selectedGoal._id,
        feelingAfter: feeling,
        postIntensity: calculatedPost,
        dateStr: getLocalDateString(),
      });
      if (res.success) {
        setRewardData({
          xp: res.xpAward || 1,
          coins: res.coinsAward || 1,
          levelUp: !!res.levelUp,
          perfectDay: !!res.perfectDayBonus,
          newLevel: res.newLevel || currentLevel
        });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
        setIsCelebrationVisible(true);
      }
    } catch (e: any) {
      Alert.alert("Error completing goal", e.message || "Something went wrong.");
    } finally {
      setIsMutationLoading(false);
      setSelectedGoal(null);
    }
  };

  const handleSkip = async (goal: any) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
    setIsMutationLoading(true);
    try {
      await skipGoal({ id: goal._id });
    } catch (e: any) {
      Alert.alert("Skip Failed", e.message || "Could not skip goal.");
    } finally {
      setIsMutationLoading(false);
    }
  };

  const renderGoalItem = (goal: any) => {
    return (
      <View
        key={goal._id}
        style={[
          styles.goalCard,
          goal.completed && styles.goalCardCompleted,
          goal.isDailyChallenge && styles.challengeGoalCard
        ]}
      >
        {/* Left checkbox */}
        <TouchableOpacity
          style={[styles.checkbox, goal.completed && styles.checkboxActive]}
          onPress={() => !goal.completed && handleTriggerComplete(goal)}
          disabled={goal.completed || goal.skipped}
        >
          {goal.completed && <Ionicons name="checkmark" size={16} color="#FFF" />}
        </TouchableOpacity>

        {/* Mid Details */}
        <TouchableOpacity
          style={{ flex: 1 }}
          onPress={() => handleOpenGoalDetails(goal)}
          disabled={goal.completed || goal.skipped}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 4 }}>
            {goal.slot === "must_do" && (
              <View style={[styles.slotBadge, { backgroundColor: "#ECFDF5", borderColor: "#A7F3D0" }]}>
                <Ionicons name="checkmark-circle" size={12} color="#065F46" />
                <Text style={[styles.slotBadgeText, { color: "#065F46" }]}>MUST DO</Text>
              </View>
            )}
            {goal.slot === "feel_better" && (
              <View style={[styles.slotBadge, { backgroundColor: "#EFF6FF", borderColor: "#BFDBFE" }]}>
                <Ionicons name="leaf" size={12} color="#1E40AF" />
                <Text style={[styles.slotBadgeText, { color: "#1E40AF" }]}>FEEL BETTER</Text>
              </View>
            )}
            {goal.slot === "grow_stronger" && (
              <View style={[styles.slotBadge, { backgroundColor: "#FBF9F8", borderColor: "#E9D5FF" }]}>
                <Ionicons name="book" size={12} color="#362215" />
                <Text style={[styles.slotBadgeText, { color: "#362215" }]}>GROW STRONGER</Text>
              </View>
            )}
            {goal.isDailyChallenge && (
              <View style={styles.challengeBadge}>
                <Text style={styles.challengeBadgeText}>TODAY'S PICK</Text>
              </View>
            )}
          </View>

          <Text style={[styles.goalTitleText, goal.completed && styles.goalTextCompleted]}>
            {goal.goalTitle}
          </Text>
          <Text style={styles.goalDescText} numberOfLines={1}>{goal.goalDescription}</Text>

          {goal.scheduledTime ? (
            <View style={styles.scheduledRow}>
              <Ionicons name="alarm-outline" size={12} color="#362215" style={{ marginRight: 4 }} />
              <Text style={styles.scheduledText}>
                Reminder set for {new Date(goal.scheduledTime).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
              </Text>
            </View>
          ) : null}
        </TouchableOpacity>

        {/* Reminder and skip actions */}
        <View style={{ alignItems: 'flex-end', justifyContent: 'center', gap: 6, marginLeft: 6 }}>
          {!goal.completed && !goal.skipped && (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity onPress={() => handleOpenGoalDetails(goal)} style={styles.smallCircleButton}>
                <Ionicons name="alarm-outline" size={16} color="#362215" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleSkip(goal)} style={styles.smallCircleButton}>
                <Ionicons name="close" size={16} color="#EF4444" />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <LinearGradient colors={['#F7F4F2', '#F1ECE9']} style={StyleSheet.absoluteFill} />

      <ScrollView bounces={false} overScrollMode="never"
        contentContainerStyle={[styles.content, { paddingTop: 16, paddingBottom: 20 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Back navigation & Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color={Colors.text} />
          </TouchableOpacity>
          <Text style={styles.title}>Your daily goals</Text>
          <Text style={styles.subtitle}>Small steps that fit into your day.</Text>
        </View>
        <EmotyPresence
          presence={getEmotyPresence({
            scene: "small_steps",
            checkedIn: !!todayCheckin,
            total: totalGoalsCount,
            completed: completedCount,
            safetyActive: isSafetyActive,
          })}
          style={{ marginBottom: 16 }}
        />

        <View style={styles.todayOverview}>
          <View style={styles.overviewArtBig} pointerEvents="none" />
          <View style={styles.overviewArtSmall} pointerEvents="none" />
          <View style={styles.todayOverviewTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.todayEyebrow}>TODAY</Text>
              <Text style={styles.todayOverviewTitle}>
                {totalGoalsCount === 0 ? "A fresh start" : completedCount === totalGoalsCount ? "You did it!" : "One step at a time"}
              </Text>
            </View>
            <View style={styles.pointsPill}>
              <CalmPointToken size={18} />
              <Text style={styles.pointsPillText}>{coinsVal} points</Text>
            </View>
          </View>
          <View style={styles.todayProgressRow}>
              <Text style={styles.todayProgressLabel}>
              {totalGoalsCount === 0
                ? todayCheckin ? "No tasks waiting for you today" : "Check in to see your steps for today"
                : `${completedCount} of ${totalGoalsCount} tasks done`}
            </Text>
            <Text style={styles.todayProgressPercent}>{Math.round(progressPercent * 100)}%</Text>
          </View>
          <View style={styles.todayProgressTrack}>
            <View style={[styles.todayProgressFill, { width: `${progressPercent * 100}%` }]} />
          </View>
          <View style={styles.streakPill}>
            <Ionicons name="flame-outline" size={15} color="#C56B25" />
            <Text style={styles.streakPillText}>
              {(streakInfo?.currentStreak ?? 0) === 1 ? "1 day in a row" : `${streakInfo?.currentStreak ?? 0} days in a row`}
            </Text>
          </View>
        </View>

        {/* Tab Selection */}
        <View style={styles.tabsRow}>
          {[
            { id: "goals", label: "Today" },
            { id: "progress", label: "Progress" },
            { id: "history", label: "History" }
          ].map(tab => (
            <TouchableOpacity
              key={tab.id}
              style={[styles.tabButton, activeTab === tab.id && styles.tabButtonActive]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
                setActiveTab(tab.id as any);
              }}
            >
              <Text style={[styles.tabButtonText, activeTab === tab.id && styles.tabButtonTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ==========================================
            TAB 1: TODAY'S GOALS & CHECK-IN
            ========================================== */}
        {activeTab === "goals" && (
          <View style={styles.tabSection}>
            <View style={{ width: '100%', gap: 12 }}>
              {/* Morning checkin check */}
              {!todayCheckin ? (
                <View style={[styles.glassCard, styles.checkinCard]}>
                  <Text style={styles.checkinTitle}>Quick check-in</Text>
                  <Text style={styles.checkinSubtitle}>How are you feeling today?</Text>

                  {isCheckinLoading ? (
                    <ActivityIndicator size="large" color={Colors.primary} style={{ marginVertical: 20 }} />
                  ) : (
                    <View style={styles.moodGrid}>
                      {MOODS.map(mood => (
                        <TouchableOpacity
                          key={mood.value}
                          style={[styles.moodBtn, styles.moodBtnOnTint]}
                          onPress={() => handleMoodSelect(mood.value)}
                        >
                          <Text style={styles.moodText}>{mood.label}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              ) : (
                <View style={styles.moodBanner}>
                  <Ionicons name="sunny-outline" size={20} color="#362215" style={{ marginRight: 8 }} />
                  <Text style={styles.moodBannerText}>
                    You checked in as <Text style={{ fontWeight: 'bold' }}>{todayCheckin.mood.toUpperCase()}</Text> today.
                  </Text>
                </View>
              )}

              {/* Safety override banner if Item 9 is active */}
              {symptomData?.safetyOverride && (
                <View style={styles.safetyCardBox}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 }}>
                    <Ionicons name="heart" size={22} color="#DC2626" />
                    <Text style={styles.safetyCardTitle}>Safety Support</Text>
                  </View>
                  <Text style={styles.safetyCardDesc}>
                    {symptomData.dialogueMessage || "Your safety and well-being are what matter most right now. Please reach out to someone who can help."}
                  </Text>
                  <TouchableOpacity
                    style={styles.safetyActionBtn}
                    onPress={() => router.push("/(auth)/tools/reframe")}
                  >
                    <Text style={styles.safetyActionBtnText}>Access Support Resources</Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Symptom empathy dialogue message */}
              {symptomData?.dialogueMessage && !symptomData?.safetyOverride ? (
                <View style={styles.dialogueBanner}>
                  <Ionicons name="sparkles" size={18} color="#362215" style={{ marginRight: 8, marginTop: 2 }} />
                  <Text style={styles.dialogueBannerText}>{symptomData.dialogueMessage}</Text>
                </View>
              ) : null}

              <View style={styles.todayTasksHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.todayTasksTitle}>Your tasks</Text>
                  <Text style={styles.todayTasksSubtitle}>Choose one to get started. Small steps count.</Text>
                </View>
                {totalGoalsCount > 0 && <Text style={styles.taskCountPill}>{totalGoalsCount} today</Text>}
              </View>

              {totalGoalsCount === 0 ? (
                <View style={styles.emptyCardBox}>
                  <Ionicons name="leaf-outline" size={24} color="#7B8CA8" style={{ marginBottom: 4 }} />
                  <Text style={styles.emptyCardTitle}>Nothing on your list yet</Text>
                  <Text style={styles.emptyCardDesc}>
                    Your small steps for today will appear here. You can also take a moment to check in above.
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  {(dailyGoals || []).map((goal) => renderGoalItem(goal))}
                </View>
              )}
            </View>
          </View>
        )}

        {/* ==========================================
            TAB 2: MISSIONS & BADGES
            ========================================== */}
        {activeTab === "progress" && (
          <View style={styles.tabSection}>
            {/* This week, at a glance */}
            {symptomWeeklySummary && (
              <View style={styles.statRow}>
                {[
                  { num: symptomWeeklySummary.goalsCompleted, label: "Done", tint: "#D9EFCB" },
                  { num: symptomWeeklySummary.goalsSkipped, label: "Skipped", tint: "#ECEAF8" },
                  { num: `+${symptomWeeklySummary.calmPointsEarned}`, label: "Points", tint: "#FCE9AE" },
                  { num: symptomWeeklySummary.avgIntensityDrop > 0 ? `-${symptomWeeklySummary.avgIntensityDrop}` : "0", label: "Intensity", tint: "#FDE0C4" },
                ].map((stat) => (
                  <View key={stat.label} style={[styles.statTile, { backgroundColor: stat.tint }]}>
                    <Text style={styles.statSummaryNum}>{stat.num}</Text>
                    <Text style={styles.statSummaryLabel}>{stat.label}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Weekly Missions */}
            <View style={[styles.glassCard, styles.weekCard]}>
              <View style={styles.ringHeader}>
                <Text style={[styles.sectionTitle, styles.ringTitle]}>This week</Text>
                <View style={styles.rewardChip}>
                  <Ionicons name={weeklyMission?.completed ? "checkmark-circle" : "gift"} size={13} color="#8B6518" />
                  <Text style={styles.rewardChipText}>{weeklyMission?.completed ? "Claimed" : "100 points"}</Text>
                </View>
              </View>
              {weeklyMission ? (
                <View style={styles.ringRow}>
                  <Ring value={weeklyMission.goalCountCurrent} target={weeklyMission.goalCountTarget} color="#6D5BD0" icon="footsteps" label="Steps" />
                  <Ring value={weeklyMission.jpmrCurrent} target={weeklyMission.jpmrTarget} color="#2F8F6B" icon="leaf" label="Relax" />
                  <Ring value={weeklyMission.journalCurrent} target={weeklyMission.journalTarget} color="#D9702B" icon="create" label="Journal" />
                </View>
              ) : (
                <ActivityIndicator size="small" color={Colors.primary} />
              )}
            </View>

            {/* Monthly Challenge */}
            <View style={[styles.glassCard, styles.monthCard]}>
              <View style={styles.ringHeader}>
                <Text style={[styles.sectionTitle, styles.ringTitle]}>This month</Text>
                {monthlyChallenge && (
                  <View style={styles.rewardChip}>
                    <Ionicons name={monthlyChallenge.completed ? "checkmark-circle" : "ribbon"} size={13} color="#8B6518" />
                    <Text style={styles.rewardChipText}>{monthlyChallenge.badgeRewardName}</Text>
                  </View>
                )}
              </View>
              {monthlyChallenge ? (
                <View style={styles.ringRow}>
                  <Ring value={monthlyChallenge.goalCountCurrent} target={monthlyChallenge.goalCountTarget} color="#6D5BD0" icon="footsteps" label="Steps" />
                  <Ring value={monthlyChallenge.streakCurrent} target={monthlyChallenge.streakTarget} color="#D9702B" icon="flame" label="Day streak" />
                </View>
              ) : (
                <ActivityIndicator size="small" color={Colors.primary} />
              )}
            </View>

            {/* Badges Cabinet */}
            <View style={styles.glassCard}>
              <Text style={styles.sectionTitle}>Milestones</Text>
              <View style={styles.badgesGrid}>
                {BADGES_DEFINITIONS.map(badge => {
                  const isEarned = badgesEarned.some(b => b.badgeId === badge.id);
                  return (
                    <View
                      key={badge.id}
                      style={[styles.badgeItemBox, styles.badgeCell, !isEarned && styles.badgeLocked]}
                      accessible
                      accessibilityLabel={`${badge.name}: ${badge.desc}, ${isEarned ? "earned" : "locked"}`}
                    >
                      <View style={[styles.badgeIcon, { backgroundColor: badge.color + "22" }]}>
                        <Ionicons name={badge.icon as any} size={24} color={badge.color} />
                      </View>
                      <Text style={styles.badgeNameText}>{badge.name}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </View>
        )}

        {/* ==========================================
            TAB 3: ANALYTICS & GOAL HISTORY
            ========================================== */}
        {activeTab === "history" && (
          <View style={styles.tabSection}>
            <View style={styles.statRow}>
              <View style={[styles.statTile, { backgroundColor: "#ECEAF8" }]}>
                <Text style={styles.analyticVal}>{(weeklySummary as any)?.completionRate ? `${Math.round((weeklySummary as any).completionRate)}%` : "0%"}</Text>
                <Text style={styles.statSummaryLabel}>Completion rate</Text>
              </View>
              <View style={[styles.statTile, { backgroundColor: "#D9EFCB" }]}>
                <Text style={styles.analyticVal}>{(goalHistory ?? []).filter(g => g.completed).length}</Text>
                <Text style={styles.statSummaryLabel}>All completed</Text>
              </View>
            </View>

            {/* How finished steps felt */}
            <View style={[styles.glassCard, styles.feltCard]}>
              <Text style={styles.sectionTitle}>How they felt</Text>
              <View style={styles.statRow}>
                {Object.entries(FELT).map(([key, felt]) => (
                  <View key={key} style={[styles.statTile, { backgroundColor: "#FFFFFF" }]} accessible accessibilityLabel={`${felt.label}: ${goalHistory.filter(g => g.completed && g.feelingAfter === key).length}`}>
                    <Ionicons name={felt.icon} size={28} color={felt.ink} />
                    <Text style={styles.statSummaryNum}>{goalHistory.filter(g => g.completed && g.feelingAfter === key).length}</Text>
                    <Text style={styles.statSummaryLabel}>{felt.label}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Recent steps */}
            <Text style={styles.sectionTitle}>Recent</Text>
            {goalHistory.length === 0 ? (
              <View style={styles.emptyHistory}>
                <Ionicons name="leaf-outline" size={28} color="#7B8CA8" />
                <Text style={styles.statSummaryLabel}>No steps yet</Text>
              </View>
            ) : (
              <View style={{ gap: 8, width: '100%' }}>
                {goalHistory.slice(0, 15).map(g => {
                  const status = g.completed
                    ? { label: "completed", icon: "checkmark" as const, tint: "#D9EFCB", ink: "#2F6B2A" }
                    : g.skipped
                    ? { label: "skipped", icon: "close" as const, tint: "#EDEAE6", ink: "#736B66" }
                    : { label: "pending", icon: "time-outline" as const, tint: "#FCE9AE", ink: "#7A5600" };
                  const felt = g.completed ? FELT[g.feelingAfter as keyof typeof FELT] : undefined;
                  return (
                    <View key={g._id} style={styles.recentRow} accessible accessibilityLabel={`${g.goalTitle}, ${status.label}${felt ? `, felt ${felt.label.toLowerCase()}` : ""}`}>
                      <View style={[styles.recentIcon, { backgroundColor: status.tint }]}>
                        <Ionicons name={status.icon} size={18} color={status.ink} />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={[styles.historyGoalName, g.skipped && { color: '#8A817A' }]} numberOfLines={1}>{g.goalTitle}</Text>
                        <Text style={styles.historyGoalDate}>
                          {new Date(g.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                        </Text>
                      </View>
                      {felt && <Ionicons name={felt.icon} size={22} color={felt.ink} />}
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Goal details */}
      <PopupModal visible={isDetailsVisible} onRequestClose={() => setIsDetailsVisible(false)}>
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setIsDetailsVisible(false)} accessibilityLabel="Close" />
          <Sheet style={styles.modalContent}>
            {selectedGoal && (
              <View style={{ width: '100%' }}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>About this task</Text>
                  <TouchableOpacity onPress={() => setIsDetailsVisible(false)}>
                    <Ionicons name="close" size={24} color={Colors.text} />
                  </TouchableOpacity>
                </View>

                <Text style={styles.detailsTitle}>{selectedGoal.goalTitle}</Text>
                <Text style={styles.detailsDesc}>{selectedGoal.goalDescription}</Text>

                <View style={styles.modalActions}>
                  <Button
                    title="Set a reminder"
                    onPress={handleOpenRelativeScheduling}
                    style={styles.actionBtn}
                    variant="primary"
                  />
                  <Button
                    title="Mark as done"
                    onPress={() => {
                      setIsDetailsVisible(false);
                      handleTriggerComplete(selectedGoal);
                    }}
                    style={styles.actionBtnOutline}
                    variant="outline"
                  />
                </View>
              </View>
            )}
          </Sheet>
        </View>
      </PopupModal>

      {/* Reminder scheduling */}
      <PopupModal visible={isScheduleVisible} onRequestClose={() => setIsScheduleVisible(false)}>
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setIsScheduleVisible(false)} accessibilityLabel="Close" />
          <Sheet style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Set a reminder</Text>
              <TouchableOpacity onPress={() => setIsScheduleVisible(false)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </TouchableOpacity>
            </View>

            <Text style={styles.checkinSubtitle}>When would you like a reminder?</Text>

            <View style={styles.relativeGrid}>
              {[
                { label: "Start Now", min: 1 },
                { label: "In 10 Minutes", min: 10 },
                { label: "In 30 Minutes", min: 30 },
                { label: "In 1 Hour", min: 60 },
                { label: "This Evening", min: 180 },
                { label: "Before Bed", min: 300 }
              ].map(opt => (
                <TouchableOpacity
                  key={opt.label}
                  style={styles.relativeBtn}
                  onPress={() => handleScheduleSelect(opt.min)}
                >
                  <Text style={styles.relativeBtnText}>{opt.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </Sheet>
        </View>
      </PopupModal>

      {/* SNOOZE PANEL */}
      <PopupModal visible={isSnoozeVisible} onRequestClose={() => setIsSnoozeVisible(false)}>
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setIsSnoozeVisible(false)} accessibilityLabel="Close" />
          <Sheet style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Snooze Reminder</Text>
              <TouchableOpacity onPress={() => setIsSnoozeVisible(false)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </TouchableOpacity>
            </View>

            <Text style={styles.checkinSubtitle}>Delay this action for a short break:</Text>

            <View style={styles.relativeGrid}>
              {[
                { label: "Snooze 10m", min: 10 },
                { label: "Snooze 30m", min: 30 },
                { label: "Snooze 1h", min: 60 }
              ].map(opt => (
                <TouchableOpacity
                  key={opt.label}
                  style={styles.relativeBtn}
                  onPress={() => handleSnoozeSelect(opt.min)}
                >
                  <Text style={styles.relativeBtnText}>{opt.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </Sheet>
        </View>
      </PopupModal>

      {/* Quick post-task check-in */}
      <PopupModal visible={isFeelingVisible} onRequestClose={() => setIsFeelingVisible(false)}>
        <View style={styles.feelingOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setIsFeelingVisible(false)} accessibilityLabel="Close" />
          <View style={styles.feelingModalContent}>
            <View style={styles.feelingArtTop} pointerEvents="none" />
            <View style={styles.feelingArtSide} pointerEvents="none" />
            <Text style={styles.feelingPromptTitle}>How did that feel?</Text>
            <Text style={styles.feelingPromptDesc}>There’s no right answer. Just choose what feels closest.</Text>

            <View style={styles.feelingActionRow}>
              {([
                { label: "Better", val: "better", icon: "happy-outline", tint: "#D9EFCB" },
                { label: "Same", val: "same", icon: "remove-circle-outline", tint: "#FCE9AE" },
                { label: "Worse", val: "worse", icon: "sad-outline", tint: "#DDD8FA" }
              ] as const).map(opt => (
                <TouchableOpacity
                  key={opt.val}
                  style={[styles.feelingCardOption, { backgroundColor: opt.tint }]}
                  accessibilityRole="button"
                  onPress={() => handleCompleteWithFeeling(opt.val)}
                >
                  <Ionicons name={opt.icon} size={28} color={Colors.text} />
                  <Text style={styles.feelingCardOptionText}>{opt.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </PopupModal>

      {/* CELEBRATION MODAL */}
      <PopupModal visible={isCelebrationVisible} onRequestClose={() => setIsCelebrationVisible(false)}>
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setIsCelebrationVisible(false)} accessibilityLabel="Close" />
          <Sheet style={styles.celebrationContent}>
            <View style={{ alignItems: 'center', marginBottom: 12 }}>
              <EmotyAvatar state="celebrating" size="md" />
            </View>
            <Text style={styles.celebrationTitle}>Nice work!</Text>
            <Text style={styles.celebrationMessage}>
              You earned <Text style={{ fontWeight: 'bold', color: '#D97706' }}>{rewardData?.coins} Calm Points</Text> for completing this task.
            </Text>

            {rewardData?.levelUp && (
              <View style={styles.levelUpNotice}>
                <Ionicons name="trophy" size={24} color="#F59E0B" style={{ marginRight: 8 }} />
                <Text style={styles.levelUpText}>A new milestone is within reach.</Text>
              </View>
            )}

            {rewardData?.perfectDay && (
              <View style={styles.perfectDayNotice}>
                <Ionicons name="star" size={24} color="#10B981" style={{ marginRight: 8 }} />
                <Text style={styles.perfectDayText}>You earned a bonus for completing today’s goals.</Text>
              </View>
            )}

            <Button
              title="Awesome"
              onPress={() => setIsCelebrationVisible(false)}
              style={[styles.actionBtn, { marginTop: 20 }]}
            />
          </Sheet>
        </View>
      </PopupModal>

      {isMutationLoading && (
        <View style={StyleSheet.absoluteFill} pointerEvents="auto">
          <View style={{ flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.3)', justifyContent: 'center', alignItems: 'center' }}>
            <ActivityIndicator size="large" color={Colors.primary} />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F7F4F2',
  },
  content: {
    padding: Theme.spacing.lg,
    alignItems: 'center',
  },
  header: {
    width: '100%',
    marginBottom: Theme.spacing.md,
  },
  backBtn: {
    alignSelf: 'flex-start',
    marginBottom: Theme.spacing.xs,
  },
  title: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: Theme.fontSize.xl,
    color: Colors.text,
  },
  subtitle: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: Theme.fontSize.sm,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  todayOverview: {
    width: '100%',
    backgroundColor: '#FDE0C4',
    overflow: 'hidden',
    borderRadius: 24,
    padding: Theme.spacing.lg,
    borderWidth: 1,
    borderColor: '#F8CDA6',
    marginBottom: Theme.spacing.md,
    ...Theme.shadows.tertiary,
  },
  overviewArtBig: { position: 'absolute', width: 150, height: 150, borderRadius: 75, right: -40, bottom: -70, backgroundColor: '#FBC9A0', opacity: 0.55 },
  overviewArtSmall: { position: 'absolute', width: 70, height: 70, borderRadius: 35, right: 80, bottom: -34, backgroundColor: '#FCD5B5' },
  todayOverviewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  todayEyebrow: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 10,
    letterSpacing: 1.2,
    color: '#8A4B25',
    marginBottom: 3,
  },
  todayOverviewTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 20,
    color: Colors.text,
  },
  pointsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
  },
  pointsPillText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 11,
    color: '#8B6518',
  },
  todayProgressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 7,
  },
  todayProgressLabel: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  todayProgressPercent: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 12,
    color: Colors.primary,
  },
  todayProgressTrack: {
    height: 8,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  todayProgressFill: {
    height: '100%',
    borderRadius: 8,
    backgroundColor: Colors.primary,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    marginTop: 13,
  },
  streakPillText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 11,
    color: '#7D6857',
  },
  todayTasksHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
    marginBottom: 2,
  },
  todayTasksTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 18,
    color: Colors.text,
  },
  todayTasksSubtitle: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  taskCountPill: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 10,
    color: '#54627A',
    backgroundColor: '#EEF2F8',
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 12,
  },
  verticalDivider: {
    width: 1,
    height: '70%',
    backgroundColor: '#E8E1DD',
    alignSelf: 'center',
  },
  tabsRow: {
    flexDirection: 'row',
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 4,
    marginBottom: Theme.spacing.md,
    borderWidth: 1.5,
    borderColor: '#CDBFAF',
  },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 38,
  },
  tabButtonActive: {
    backgroundColor: Colors.primary,
  },
  tabButtonText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 11,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  tabButtonTextActive: {
    color: Colors.white,
  },
  tabSection: {
    width: '100%',
    gap: Theme.spacing.md,
  },
  glassCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 24,
    padding: Theme.spacing.lg,
    width: '100%',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.7)',
    ...Theme.shadows.tertiary,
    marginBottom: Theme.spacing.md,
  },
  checkinCard: { backgroundColor: '#ECEAF8', borderColor: '#D9D4F3' },
  moodBtnOnTint: { backgroundColor: '#FFFFFF', borderColor: '#D9D4F3' },
  statRow: { flexDirection: 'row', gap: 8, width: '100%' },
  statTile: { flex: 1, borderRadius: 18, paddingVertical: 12, alignItems: 'center' },
  weekCard: { backgroundColor: '#ECEAF8', borderColor: '#D9D4F3', marginBottom: 0 },
  monthCard: { backgroundColor: '#FDE0C4', borderColor: '#F8CDA6', marginBottom: 0 },
  ringHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  ringTitle: { width: undefined, flex: 1, marginBottom: 0 },
  ringRow: { flexDirection: 'row', justifyContent: 'space-around' },
  rewardChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#FFFFFF', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 },
  rewardChipText: { fontFamily: Theme.fontFamily.bold, fontSize: 11, color: '#8B6518' },
  badgeCell: { width: '31%' },
  feltCard: { backgroundColor: '#FDE0C4', borderColor: '#F8CDA6', marginBottom: 0, gap: 10 },
  recentRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 12, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#ECE7DD' },
  recentIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  emptyHistory: { alignItems: 'center', gap: 6, paddingVertical: 28 },
  checkinTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 16,
    color: Colors.text,
    marginBottom: 4,
  },
  checkinSubtitle: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginBottom: Theme.spacing.md,
  },
  moodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  moodBtn: {
    backgroundColor: '#FBF9F8',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#E8DFFA',
    paddingVertical: Theme.spacing.xs + 2,
    paddingHorizontal: Theme.spacing.sm,
  },
  moodText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 12,
    color: Colors.text,
  },
  moodBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FBF9F8',
    borderWidth: 1.5,
    borderColor: '#E8DFFA',
    padding: Theme.spacing.md,
    borderRadius: 18,
    width: '100%',
  },
  moodBannerText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 12,
    color: Colors.text,
  },
  sectionTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 15,
    color: Colors.text,
    width: '100%',
    marginBottom: 4,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
  },
  goalCard: {
    flexDirection: 'row',
    backgroundColor: Colors.white,
    padding: Theme.spacing.md + 2,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E5EAF2',
    ...Theme.shadows.tertiary,
    alignItems: 'center',
  },
  goalCardCompleted: {
    opacity: 0.6,
    backgroundColor: '#FBF9F8',
  },
  challengeGoalCard: {
    borderColor: '#F59E0B',
    borderWidth: 1.8,
  },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: '#D6CFCB',
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  challengeBadge: {
    backgroundColor: '#D97706',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginRight: 6,
  },
  challengeBadgeText: {
    color: '#FFF',
    fontSize: 8,
    fontFamily: Theme.fontFamily.bold,
  },
  goalTitleText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 15,
    color: Colors.text,
    marginTop: 2,
  },
  goalTextCompleted: {
    textDecorationLine: 'line-through',
  },
  goalDescText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 17,
    marginTop: 4,
  },
  scheduledRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  scheduledText: {
    fontSize: 11,
    color: '#68758A',
    fontFamily: Theme.fontFamily.medium,
  },
  smallCircleButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FBF9F8',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8DFFA',
  },
  missionProgressBox: {
    width: '100%',
    marginBottom: 8,
  },
  missionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  missionLabelText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 11,
    color: Colors.text,
  },
  missionProgressVal: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 11,
    color: Colors.primary,
  },
  missionTrack: {
    height: 6,
    backgroundColor: '#FAF9FF',
    borderRadius: 3,
    overflow: 'hidden',
  },
  missionBar: {
    height: '100%',
    backgroundColor: Colors.primary,
  },
  missionRewardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#E8E1DD',
    paddingTop: Theme.spacing.xs + 2,
    marginTop: 4,
  },
  rewardText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 11,
    color: '#D97706',
  },
  completedMissionTag: {
    backgroundColor: '#10B981',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  completedTagText: {
    color: '#FFF',
    fontSize: 8,
    fontFamily: Theme.fontFamily.bold,
  },
  monthlyRewardBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#E8E1DD',
    paddingTop: Theme.spacing.xs + 2,
    marginTop: 4,
  },
  badgesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Theme.spacing.sm,
    justifyContent: 'space-between',
  },
  badgeItemBox: {
    width: (width - 76) / 3,
    alignItems: 'center',
    marginVertical: 4,
  },
  badgeLocked: {
    opacity: 0.4,
  },
  badgeIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  badgeNameText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 9,
    color: Colors.text,
    textAlign: 'center',
  },
  badgeDescText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 7,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 1,
  },
  analyticsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
  },
  analyticBlock: {
    alignItems: 'center',
    flex: 1,
  },
  analyticVal: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 20,
    color: Colors.primary,
  },
  analyticLbl: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 10,
    color: Colors.textSecondary,
  },
  historyRowItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Theme.spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: '#FAF9FF',
  },
  historyRowTitle: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 11,
    color: Colors.text,
  },
  feelingBadge: {
    backgroundColor: '#FBF9F8',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#E8DFFA',
  },
  feelingBadgeText: {
    fontSize: 9,
    fontFamily: Theme.fontFamily.bold,
    color: Colors.primary,
  },
  historyTimelineCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FBF9F8',
    borderRadius: 14,
    padding: Theme.spacing.md,
  },
  historyGoalName: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 11,
    color: Colors.text,
  },
  historyGoalDate: {
    fontSize: 9,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  statusTag: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusTagText: {
    fontSize: 8,
    fontFamily: Theme.fontFamily.bold,
  },
  modalOverlay: {
    flex: 1,

    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: Theme.spacing.lg,

    width: '100%', paddingBottom: 8 + (initialWindowMetrics?.insets.bottom ?? 0) },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: Theme.spacing.md,
  },
  modalTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 16,
    color: Colors.text,
  },
  detailsTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 18,
    color: Colors.primary,
    marginBottom: Theme.spacing.xs,
  },
  detailsDesc: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginBottom: Theme.spacing.md,
  },
  detailCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9F8FF',
    borderRadius: 16,
    padding: Theme.spacing.md,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#EEF1E4',
  },
  detailLabel: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 9,
    color: Colors.textSecondary,
  },
  detailVal: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 11,
    color: Colors.text,
    marginTop: 2,
  },
  modalActions: {
    marginTop: Theme.spacing.md,
    gap: 8,
  },
  relativeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Theme.spacing.sm,
    marginTop: Theme.spacing.xs,
  },
  relativeBtn: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#F9F8FF',
    borderWidth: 1.5,
    borderColor: '#EEF1E4',
    borderRadius: 18,
    paddingVertical: Theme.spacing.md,
    alignItems: 'center',
  },
  relativeBtnText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 11,
    color: Colors.text,
  },
  feelingOverlay: {
    flex: 1,

    justifyContent: 'center',
    alignItems: 'center',
  },
  feelingModalContent: {
    backgroundColor: '#FFF3E8',
    overflow: 'hidden',
    borderRadius: 24,
    padding: Theme.spacing.lg,
    width: width - 48,
    alignItems: 'center',
  },
  feelingArtTop: { position: 'absolute', width: 130, height: 130, borderRadius: 65, top: -70, right: -35, backgroundColor: '#FBC9A0', opacity: 0.6 },
  feelingArtSide: { position: 'absolute', width: 60, height: 60, borderRadius: 30, top: -18, left: -20, backgroundColor: '#FCD9BB' },
  feelingPromptTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 18,
    color: Colors.primary,
    marginBottom: 6,
  },
  feelingPromptDesc: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Theme.spacing.lg,
  },
  feelingActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    gap: Theme.spacing.xs,
  },
  feelingCardOption: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: Theme.spacing.md,
    alignItems: 'center',
    gap: 6,
  },
  feelingCardOptionText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 12,
    color: Colors.text,
  },
  celebrationContent: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: Theme.spacing.lg,
    width: '100%',
    alignItems: 'center',
  },
  celebrationTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 20,
    color: '#D97706',
    marginBottom: Theme.spacing.xs,
  },
  celebrationMessage: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  levelUpNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FBF9F8',
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    padding: Theme.spacing.md,
    borderRadius: 18,
    marginTop: Theme.spacing.md,
  },
  levelUpText: {
    color: '#D97706',
    fontFamily: Theme.fontFamily.bold,
    fontSize: 12,
  },
  perfectDayNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1.5,
    borderColor: '#10B981',
    padding: Theme.spacing.md,
    borderRadius: 18,
    marginTop: Theme.spacing.sm,
  },
  perfectDayText: {
    color: '#065F46',
    fontFamily: Theme.fontFamily.bold,
    fontSize: 12,
  },
  actionBtn: {
    width: '100%',
  },
  actionBtnOutline: {
    width: '100%',
  },
  sectionHeaderContainer: {
    marginTop: 6,
    marginBottom: 4,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitleText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 15,
    color: Colors.text,
  },
  sectionBadgeCbt: {
    backgroundColor: '#EEF1E4',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5EAD7',
  },
  sectionBadgeCbtText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 10,
    color: '#362215',
  },
  sectionBadgeAssigned: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  sectionBadgeAssignedText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 10,
    color: '#047857',
  },
  sectionSubtext: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
    marginBottom: 6,
  },
  cbtGoalCardBorder: {
    borderColor: '#E5EAD7',
    backgroundColor: '#FBF9F8',
  },
  conditionGoalCardBorder: {
    borderColor: '#E8E1DD',
  },
  cbtBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF1E4',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  cbtBadgeText: {
    fontSize: 9,
    fontFamily: Theme.fontFamily.bold,
    color: '#362215',
  },
  assignedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  assignedBadgeText: {
    fontSize: 9,
    fontFamily: Theme.fontFamily.bold,
    color: '#047857',
  },
  emptyCardBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.75)',
    borderRadius: 16,
    padding: Theme.spacing.md,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#D6CFCB',
    borderStyle: 'dashed',
    marginVertical: 4,
  },
  emptyCardTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 13,
    color: Colors.text,
    marginTop: 2,
  },
  emptyCardDesc: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 11,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 2,
  },
  aiReasonBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(47, 107, 102, 0.08)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 4,
  },
  aiReasonText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 11,
    color: '#362215',
    flex: 1,
  },
  slotBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  slotBadgeText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.5,
  },
  dialogueBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F7F4F2',
    borderWidth: 1,
    borderColor: '#E5EAD7',
    borderRadius: 16,
    padding: 12,
    marginVertical: 4,
  },
  dialogueBannerText: {
    flex: 1,
    fontFamily: Theme.fontFamily.medium,
    fontSize: 12,
    lineHeight: 18,
    color: '#362215',
  },
  safetyCardBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 16,
    padding: 14,
    marginVertical: 4,
  },
  safetyCardTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 15,
    color: '#DC2626',
  },
  safetyCardDesc: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 12,
    lineHeight: 18,
    color: '#991B1B',
    marginBottom: 10,
  },
  safetyActionBtn: {
    backgroundColor: '#DC2626',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignSelf: 'flex-start',
  },
  safetyActionBtnText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  statsSummaryGrid: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 12,
  },
  statSummaryBox: {
    flex: 1,
    backgroundColor: '#FBF9F8',
    borderWidth: 1,
    borderColor: '#E8E1DD',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statSummaryNum: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 16,
    color: Colors.text,
  },
  statSummaryLabel: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 10,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  modelingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F7F4F2',
    borderRadius: 10,
    padding: 10,
    marginTop: 4,
  },
  modelingText: {
    flex: 1,
    fontFamily: Theme.fontFamily.medium,
    fontSize: 11,
    fontStyle: 'italic',
    color: '#362215',
  },
});
