import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Animated,
  } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Reanimated from "react-native-reanimated";
import { useKeyboardLift } from "@/components/ui/useKeyboardLift";
import { CHECKIN_POST_SESSION_HREF, CHECKIN_RETURN_TO, isCheckinReturn } from "@/common/checkinReturn";
import { useAppAuth } from "@/utils/auth";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Colors } from "@/constants/Colors";
import { Theme } from "@/constants/Theme";
import { Button } from "@/components/ui/Button";
import { DictationButton } from "@/components/ui/DictationButton";
import { useDictation } from "@/hooks/useDictation";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAvatar } from "@/context/AvatarContext";
import { EmotyAvatar } from "@/components/avatar/EmotyAvatar";
import { EmotyPresence } from "@/components/avatar/EmotyPresence";
import { getEmotyPresence } from "@/common/emotyPresence";
import { BreathingPlayer } from "@/components/breathing/BreathingPlayer";
import { BREATHING_PROTOCOLS } from "@/constants/BreathingProtocols";
import { SensoryGroundingPlayer } from "@/components/grounding/SensoryGroundingPlayer";
import { CounsellorBadgeIcon, CalmPointToken } from "@/components/svg/system";
import { CRISIS_RESOURCES } from "@/common/crisisResources";
import { ElasticNumber } from "@/components/ui/ElasticNumber";
import {
  SightSensoryIcon,
  TouchSensoryIcon,
  SoundSensoryIcon,
  SmellSensoryIcon,
  TasteSensoryIcon,
} from "@/components/svg/activities/SensoryIcons";
import {
  HappyEmotionIcon,
  CalmEmotionIcon,
  SadEmotionIcon,
  WorriedEmotionIcon,
  AngryEmotionIcon,
  EmbarrassedEmotionIcon,
  GuiltyEmotionIcon,
  TiredEmotionIcon,
} from "@/components/svg/emotions";
import { useSystemBarShade } from "@/components/ui/useSystemBarShade";
import { initialWindowMetrics } from "react-native-safe-area-context";
import { PopupModal, Sheet, SheetScroll } from "@/components/ui/PopupModal";

const { width } = Dimensions.get("window");

// Helper to translate step keys to user-friendly progress values
const getProgressPercent = (step: string) => {
  switch (step) {
    case "understanding": return 15;
    case "clarification": return 35;
    case "guided_discovery": return 55;
    case "reflection": return 75;
    case "balanced_thought": return 85;
    case "belief": return 90;
    case "emotion_after": return 95;
    case "recovery_coach": return 100;
    default: return 0;
  }
};

// Custom Stepper/Grid Selector for Belief (0% to 100%)
interface BeliefSelectorProps {
  value: number;
  onChange: (val: number) => void;
}
function BeliefSelector({ value, onChange }: BeliefSelectorProps) {
  const percentageOptions = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  
  const handleSelect = (n: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    onChange(n);
  };

  const getLabel = (v: number) => {
    if (v <= 20) return "Skeptical";
    if (v <= 50) return "Somewhat doubtful";
    if (v <= 80) return "Believable & helpful";
    return "Fully believe this thought";
  };

  return (
    <View style={styles.selectorContainer}>
      <View style={styles.valueDisplay}>
        <ElasticNumber value={`${value}%`} style={[styles.intensityNum, { color: Colors.primary }]} />
        <View style={[styles.badgeContainer, { backgroundColor: Colors.primary }]}>
          <Text style={styles.badgeText}>{getLabel(value)}</Text>
        </View>
      </View>

      <ScrollView bounces={false} overScrollMode="never" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalScroll}>
        {percentageOptions.map((n) => {
          const isSelected = value === n;
          return (
            <TouchableOpacity
              key={n}
              onPress={() => handleSelect(n)}
              style={[
                styles.gridCircle,
                { width: 56, height: 56, borderRadius: 28 },
                isSelected
                  ? { backgroundColor: Colors.primary, borderColor: Colors.primary }
                  : styles.gridCircleUnselected
              ]}
            >
              <Text style={[styles.gridCircleText, { fontSize: 13, color: isSelected ? Colors.white : Colors.textSecondary }]}>
                {n}%
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

// Custom Stepper/Grid Selector for Emotion (0 to 10)
interface IntensitySelectorProps {
  value: number;
  onChange: (val: number) => void;
}
function IntensitySelector({ value, onChange }: IntensitySelectorProps) {
  const levelLabels = [
    { text: "Minimal", color: "#10B981" },
    { text: "Minimal", color: "#10B981" },
    { text: "Mild", color: "#3B82F6" },
    { text: "Mild", color: "#3B82F6" },
    { text: "Moderate", color: "#F59E0B" },
    { text: "Moderate", color: "#F59E0B" },
    { text: "Severe", color: "#EA580C" },
    { text: "Severe", color: "#EA580C" },
    { text: "Extreme", color: "#EF4444" },
    { text: "Extreme", color: "#EF4444" },
    { text: "Extreme", color: "#EF4444" }
  ];

  const handleSelect = (n: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    onChange(n);
  };

  const level = levelLabels[value];

  return (
    <View style={styles.selectorContainer}>
      <View style={styles.valueDisplay}>
        <ElasticNumber value={value} style={[styles.intensityNum, { color: level.color }]} />
        <View style={[styles.badgeContainer, { backgroundColor: level.color }]}>
          <Text style={styles.badgeText}>{level.text}</Text>
        </View>
      </View>

      <View style={styles.intensityGrid}>
        <View style={styles.gridRow}>
          {[0, 1, 2, 3, 4, 5].map((n) => {
            const isSelected = value === n;
            return (
              <TouchableOpacity
                key={n}
                onPress={() => handleSelect(n)}
                style={[
                  styles.gridCircle,
                  isSelected ? { backgroundColor: levelLabels[n].color, borderColor: levelLabels[n].color } : styles.gridCircleUnselected
                ]}
              >
                <Text style={[styles.gridCircleText, { color: isSelected ? Colors.white : Colors.textSecondary }]}>{n}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={styles.gridRow}>
          {[6, 7, 8, 9, 10].map((n) => {
            const isSelected = value === n;
            return (
              <TouchableOpacity
                key={n}
                onPress={() => handleSelect(n)}
                style={[
                  styles.gridCircle,
                  isSelected ? { backgroundColor: levelLabels[n].color, borderColor: levelLabels[n].color } : styles.gridCircleUnselected
                ]}
              >
                <Text style={[styles.gridCircleText, { color: isSelected ? Colors.white : Colors.textSecondary }]}>{n}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
}

// Optional shortcuts on the opening screen. They only pre-fill the text box; the student
// still writes and sends their own thought through the existing flow.
const REFRAME_STARTERS = [
  { label: "Something is stressing me", prefill: "Something is stressing me: ", icon: "cloud-outline" },
  { label: "I'm being hard on myself", prefill: "I keep telling myself that ", icon: "chatbubble-ellipses-outline" },
  { label: "I'm worried about something", prefill: "I'm worried that ", icon: "help-circle-outline" },
  { label: "I'll write it myself", prefill: "", icon: "create-outline" },
] as const;

export default function ReframeScreen() {
  const bars = useSystemBarShade();
  const router = useRouter();
  // Opened by the guided check-in: finish by handing back to its "How do you feel now?" step
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const returnToCheckin = isCheckinReturn(returnTo);
  const { user } = useAppAuth();
  const insets = useSafeAreaInsets();
  const keyboardLift = useKeyboardLift(16);
  const { avatarName, avatarGender, isSafetyActive } = useAvatar();

  // Convex endpoints
  const startSession = useMutation(api.cbt.startSession);
  const selectBalancedThought = useMutation(api.cbt.selectBalancedThought);
  const submitBeliefBefore = useMutation(api.cbt.submitBeliefBeforeRating);
  const submitBeliefRating = useMutation(api.cbt.submitBeliefRating);
  const submitEmotionAfterRating = useMutation(api.cbt.submitEmotionAfterRating);
  const acceptGoal = useMutation(api.cbt.acceptGoal);
  const skipGoal = useMutation(api.cbt.skipGoal);
  const skipQuestionMutation = useMutation(api.cbt.skipQuestion);
  const endSession = useMutation(api.cbt.endSession);
  const submitMessage = useAction(api.cbt.submitMessage);
  const recommendGoal = useAction(api.cbt.recommendGoalAction);
  const savePositiveMemoryMutation = useMutation(api.positiveGrowth.savePositiveMemory);

  // States
  const [activeSession, setActiveSession] = useState<any | null>(null);
  const [showResumeModal, setShowResumeModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [inputText, setInputText] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [selectedThoughtIndex, setSelectedThoughtIndex] = useState<number | null>(null);
  const [editedBalancedThought, setEditedBalancedThought] = useState("");
  const [beliefScore, setBeliefScore] = useState(50);
  const [emotionAfter, setEmotionAfter] = useState(5);
  const [goalRec, setGoalRec] = useState<any | null>(null);
  const [goalLoading, setGoalLoading] = useState(false);
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);

  // Positive Growth states (6 Steps)
  const [showGrowthModal, setShowGrowthModal] = useState(false);
  const [growthStep, setGrowthStep] = useState(1);
  const [growthReflection, setGrowthReflection] = useState("");
  const [growthStrength, setGrowthStrength] = useState("");
  const [growthGratitude, setGrowthGratitude] = useState("");
  const [growthEmotion, setGrowthEmotion] = useState("Calm");
  const [growthTomorrow, setGrowthTomorrow] = useState("");
  const [growthSaving, setGrowthSaving] = useState(false);

  // Support mode states
  const [supportTab, setSupportTab] = useState<string | null>(null);
  // Support Mode free writing: kept on this screen only, never saved (unchanged behaviour).
  const [supportWriting, setSupportWriting] = useState("");
  // Voice-to-text for this screen's free-text fields (on-device; never auto-submitted).
  const dictation = useDictation();

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const chatInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  // Initial session fetch
  useEffect(() => {
    handleSessionInit();
  }, []);

  const handleSessionInit = async () => {
    try {
      setLoading(true);
      const res = await startSession({ forceNew: false });
      if (res.resumed) {
        setActiveSession(res.session);
        setShowResumeModal(true);
      } else {
        setActiveSession(res.session);
      }
    } catch (e) {
      console.error(e);
      Alert.alert("Authentication required", "Please sign in to access CBT counselling.");
    } finally {
      setLoading(false);
    }
  };

  const handleStartFresh = async () => {
    try {
      setShowResumeModal(false);
      setLoading(true);
      const res = await startSession({ forceNew: true });
      setActiveSession(res.session);
      setSelectedThoughtIndex(null);
      setEditedBalancedThought("");
      setSupportTab(null);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  // Scroll to bottom when conversation changes or loading state changes
  useEffect(() => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 100);
  }, [activeSession?.conversation, aiLoading]);


  // Submit dynamic user message
  const handleSendMessage = async (msgOverride?: string) => {
    const textToSend = msgOverride || inputText;
    if (!textToSend.trim() || !activeSession) return;

    setInputText("");
    setAiLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    try {
      const res: any = await submitMessage({
        sessionId: activeSession._id,
        content: textToSend
      });

      // Refetch session
      const updatedSession = await startSession({ forceNew: false });
      setActiveSession(updatedSession.session);

      // Handle custom outputs returned by the AI response payload
      if (res.thoughtsOptions) {
        setEditedBalancedThought(res.thoughtsOptions[0]);
        setSelectedThoughtIndex(0);
      }
    } catch (e) {
      console.error(e);
      Alert.alert("Connection error", "Unable to send message. Please try again.");
    } finally {
      setAiLoading(false);
    }
  };

  // Skip a challenge question in Guided Discovery without sending fake user messages
  const handleSkipQuestion = async () => {
    if (!activeSession) return;
    setAiLoading(true);
    try {
      await skipQuestionMutation({ sessionId: activeSession._id });
      const updated = await startSession({ forceNew: false });
      if (updated?.session) {
        setActiveSession(updated.session);
      }
    } catch (e) {
      console.error(e);
      Alert.alert("Unable to skip", "Could not skip this question. Please try again.");
    } finally {
      setAiLoading(false);
    }
  };

  // Select a balanced thought and edit it
  const handleSelectThought = (index: number, text: string) => {
    setSelectedThoughtIndex(index);
    setEditedBalancedThought(text);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const handleContinueBalancedThought = async () => {
    if (!editedBalancedThought.trim() || !activeSession) return;
    setAiLoading(true);
    try {
      await selectBalancedThought({
        sessionId: activeSession._id,
        thought: editedBalancedThought
      });
      const updated = await startSession({ forceNew: false });
      setActiveSession(updated.session);
    } catch (e) {
      console.error(e);
    } finally {
      setAiLoading(false);
    }
  };

  const handleContinueBelief = async () => {
    if (!activeSession) return;
    setAiLoading(true);
    try {
      await submitBeliefRating({
        sessionId: activeSession._id,
        score: beliefScore
      });
      const updated = await startSession({ forceNew: false });
      setActiveSession(updated.session);
    } catch (e) {
      console.error(e);
    } finally {
      setAiLoading(false);
    }
  };

  const handleContinueEmotionAfter = async () => {
    if (!activeSession) return;
    setAiLoading(true);
    try {
      await submitEmotionAfterRating({
        sessionId: activeSession._id,
        intensity: emotionAfter
      });
      const updated = await startSession({ forceNew: false });
      setActiveSession(updated.session);
    } catch (e) {
      console.error(e);
    } finally {
      setAiLoading(false);
    }
  };

  const handleToggleGoalSelect = (goalId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setSelectedGoals(prev => {
      if (prev.includes(goalId)) {
        return prev.filter(id => id !== goalId);
      }
      if (prev.length >= 2) {
        return [prev[1], goalId];
      }
      return [...prev, goalId];
    });
  };

  const handleAcceptGoal = async () => {
    if (!activeSession) return;
    if (selectedGoals.length !== 2) {
      Alert.alert("Select Goals", "Please select exactly 2 goals to add to your checklist.");
      return;
    }
    setLoading(true);
    try {
      await acceptGoal({ 
        sessionId: activeSession._id, 
        selectedGoalIds: selectedGoals 
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.replace("/(auth)/(tabs)/tools");
    } catch (e) {
      console.error(e);
      Alert.alert("Error", "Failed to save goals. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSkipGoal = async () => {
    if (!activeSession) return;
    setLoading(true);
    try {
      await skipGoal({ sessionId: activeSession._id });
      router.replace("/(auth)/(tabs)/tools");
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handlePauseSession = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    router.replace("/(auth)/(tabs)/tools");
  };

  const handleEndSessionEarly = () => {
    if (!activeSession) return;
    Alert.alert(
      "End CBT Session?",
      "Are you sure you want to end this session early? Your progress will be saved but the session will complete.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "End Session",
          style: "destructive",
          onPress: async () => {
            setLoading(true);
            try {
              await endSession({ sessionId: activeSession._id });
              router.replace("/(auth)/(tabs)/tools");
            } catch (e) {
              console.error(e);
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

  if (loading || !activeSession) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Connecting to clinical companion...</Text>
      </View>
    );
  }

  // BRANCH 1: Resume Active Session Prompt Modal
  if (showResumeModal) {
    return (
      <View style={styles.container}>
        <LinearGradient colors={["#F7F4F2", "#F7F4F2"]} style={StyleSheet.absoluteFill} />
        <View style={[styles.resumeContent, { paddingTop: insets.top + 40 }]}>
          <View style={styles.logoWrapper}>
            <Ionicons name="chatbubbles" size={56} color={Colors.primary} />
          </View>
          <Text style={styles.resumeTitle}>Ongoing Session Found</Text>
          <Text style={styles.resumeSub}>
            You have an active therapeutic conversation from recently. Would you like to resume it, or start a new support journey?
          </Text>

          <Button
            title="Resume Session"
            onPress={() => setShowResumeModal(false)}
            style={styles.actionBtn}
          />
          <Button
            title="Start Fresh"
            variant="outline"
            onPress={handleStartFresh}
            style={[styles.actionBtnOutline, { marginTop: Theme.spacing.md }]}
            textStyle={{ color: Colors.primary }}
          />
        </View>
      </View>
    );
  }

  const { currentStep, conversation, sessionStatus } = activeSession;
  const progress = getProgressPercent(currentStep);
  // Opening state: the student hasn't shared anything yet in this session.
  const isOpening =
    currentStep === "understanding" && !aiLoading && !conversation.some((msg: any) => msg.role === "user");
  const reframePresence = getEmotyPresence({
    scene: "reframe",
    step: sessionStatus === "safety_mode" ? "safety_mode" : currentStep,
    opening: isOpening,
    safetyActive: isSafetyActive,
  });

  // BRANCH 2: High Risk Safety Mode
  if (sessionStatus === "safety_mode") {
    return (
      <View style={styles.container}>
        <LinearGradient colors={["#FFF5F5", "#FEE2E2"]} style={StyleSheet.absoluteFill} />
        <ScrollView onScroll={bars.onScroll} scrollEventThrottle={16} bounces={false} overScrollMode="never" contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 30 }]}>
          <View style={styles.safetyHeader}>
            <EmotyPresence presence={{ ...reframePresence, line: null }} layout="stacked" size="md" />
            <Text style={styles.safetyTitle}>Crisis Safety Support</Text>
            <Text style={styles.safetySub}>
              We have paused our reflection session. Your physical and emotional safety are the absolute highest priority.
            </Text>
          </View>

          <View style={styles.safetyCard}>
            <Text style={styles.safetyCardTitle}>Emergency Helpline Contacts</Text>
            <Text style={styles.safetyText}>
              If you are in distress, feeling overwhelmed, or experiencing self-harm urges, please contact support immediately:
            </Text>
            
            <View style={styles.helplineRow}>
              <Ionicons name="call" size={20} color={Colors.severe} />
              <Text style={styles.helplineVal}>{CRISIS_RESOURCES.helplineName}: {CRISIS_RESOURCES.helplineNumber} / {CRISIS_RESOURCES.helplineTollFree} (24/7, free)</Text>
            </View>

            <View style={styles.helplineRow}>
              <Ionicons name="alert-circle" size={20} color={Colors.severe} />
              <Text style={styles.helplineVal}>Immediate danger: call {CRISIS_RESOURCES.emergencyNumber}</Text>
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 14 }}>
              <CounsellorBadgeIcon size={20} color={Colors.severe} />
              <Text style={[styles.safetyAlertDesc, { flex: 1, marginTop: 0 }]}>
                A school counselor has been alerted to reach out to you within the application to provide follow-up care.
              </Text>
            </View>
          </View>

          <Button
            title="Return to Dashboard"
            onPress={() => router.replace("/(auth)/(tabs)/tools")}
            style={[styles.actionBtn, { backgroundColor: Colors.severe }]}
          />
        </ScrollView>
        {bars.shade("#FFF5F5", "#FEE2E2")}
      </View>
    );
  }

  // BRANCH 3: Support Mode (Pause on CBT, Grounding/Mindfulness focus)
  if (sessionStatus === "support_mode") {
    return (
      <Reanimated.View style={[styles.container, keyboardLift]}>
        <LinearGradient colors={["#F0FDF4", "#DCFCE7"]} style={StyleSheet.absoluteFill} />
        <ScrollView onScroll={bars.onScroll} scrollEventThrottle={16} bounces={false} overScrollMode="never" contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 30 }]}>
          <View style={styles.safetyHeader}>
            <Ionicons name="heart-half" size={64} color="#16A34A" />
            <Text style={[styles.safetyTitle, { color: "#16A34A" }]}>Gentle Pause</Text>
            <Text style={styles.safetySub}>
              It's completely okay if you don't feel like analyzing your thoughts right now. Let's practice a grounding activity.
            </Text>
          </View>

          {!supportTab ? (
            <View style={styles.supportOptionsGrid}>
              <TouchableOpacity style={styles.supportOptionBtn} onPress={() => setSupportTab("breathing")}>
                <Ionicons name="pulse" size={28} color="#16A34A" />
                <Text style={styles.supportOptionTitle}>Calming Breathing</Text>
                <Text style={styles.supportOptionDesc}>Rhythmic 4-3-4 respiration guide.</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.supportOptionBtn} onPress={() => setSupportTab("grounding")}>
                <Ionicons name="finger-print" size={28} color="#16A34A" />
                <Text style={styles.supportOptionTitle}>Sensory Grounding</Text>
                <Text style={styles.supportOptionDesc}>5-4-3-2-1 focusing activity.</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.supportOptionBtn} onPress={() => setSupportTab("writing")}>
                <Ionicons name="document-text" size={28} color="#16A34A" />
                <Text style={styles.supportOptionTitle}>Free Writing</Text>
                <Text style={styles.supportOptionDesc}>Write with zero pressure or analysis.</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.supportOptionBtn} onPress={async () => {
                // Recommend simple goal: drink water
                setLoading(true);
                try {
                  if (activeSession) {
                    await acceptGoal({ sessionId: activeSession._id });
                  }
                  router.replace("/(auth)/(tabs)");
                } catch(e) { console.error(e) } finally { setLoading(false) }
              }}>
                <Ionicons name="water" size={28} color="#16A34A" />
                <Text style={styles.supportOptionTitle}>One Simple Action</Text>
                <Text style={styles.supportOptionDesc}>Drink a glass of water today.</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.glassCard}>
              <TouchableOpacity onPress={() => setSupportTab(null)} style={styles.backSupportBtn}>
                <Ionicons name="arrow-back" size={20} color="#16A34A" />
                <Text style={{ color: "#16A34A", fontFamily: Theme.fontFamily.bold, marginLeft: 4 }}>Other activities</Text>
              </TouchableOpacity>

              {supportTab === "breathing" && (
                <View style={{ alignItems: "center", paddingVertical: 10 }}>
                  <BreathingPlayer
                    protocol={BREATHING_PROTOCOLS.calming_434}
                    sourceType="cbt_support"
                    attemptId={activeSession?.attemptId}
                    triageId={activeSession?.triageId}
                    title="Gentle Pause Breath"
                    subtitle="Take a few moments to breathe before continuing"
                    themeColor="#16A34A"
                    onClose={() => setSupportTab(null)}
                  />
                </View>
              )}

              {supportTab === "grounding" && (
                <SensoryGroundingPlayer
                  mode="overview"
                  sourceType="cbt_support"
                  attemptId={activeSession?.attemptId}
                  triageId={activeSession?.triageId}
                  title="5-4-3-2-1 Sensory Grounding"
                  subtitle="Take a gentle pause to focus on your senses"
                  themeColor="#16A34A"
                  onComplete={() => {
                    // Grounding completion is recorded independently via groundingLogs.
                    // Keep surrounding CBT session semantically intact.
                    setSupportTab(null);
                  }}
                  onClose={() => setSupportTab(null)}
                />
              )}

              {supportTab === "writing" && (
                <View>
                  <Text style={styles.stepSub}>Jot down whatever is in your head. Nobody else will see this text.</Text>
                  <TextInput
                    style={[styles.textArea, { minHeight: 150 }]}
                    multiline
                    placeholder="Start writing here..."
                    placeholderTextColor={Colors.textMuted}
                    value={supportWriting}
                    onChangeText={setSupportWriting}
                  />
                  <DictationButton dictation={dictation} field="supportWriting" value={supportWriting} onChangeText={setSupportWriting} />
                </View>
              )}
            </View>
          )}

          <Button
            title="Complete Session"
            onPress={async () => {
              setLoading(true);
              try {
                await endSession({ sessionId: activeSession._id });
                router.replace("/(auth)/(tabs)/tools");
              } catch(e){} finally{ setLoading(false) }
            }}
            style={[styles.actionBtn, { backgroundColor: "#16A34A", marginTop: 24 }]}
          />
        </ScrollView>
        {bars.shade("#F0FDF4", "#DCFCE7")}
      </Reanimated.View>
    );
  }

  // BRANCH 4: Complete Screen (Session is successfully finished)
  if (currentStep === "completed") {
    const tensionReduced = (activeSession.emotionBefore ?? 0) - (activeSession.emotionAfter ?? 0);
    const reductionPercent = activeSession.emotionBefore ? Math.round((tensionReduced / activeSession.emotionBefore) * 100) : 0;
    
    return (
      <View style={styles.container}>
        <LinearGradient colors={["#F7F4F2", "#F7F4F2"]} style={StyleSheet.absoluteFill} />
        <ScrollView onScroll={bars.onScroll} scrollEventThrottle={16} bounces={false} overScrollMode="never" contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 40 }]}>
          <View style={styles.successIconWrapper}>
            <EmotyPresence presence={{ ...reframePresence, line: null }} layout="stacked" size="md" />
          </View>
          <Text style={styles.resumeTitle}>Session Complete</Text>
          <Text style={styles.encouragingText}>{reframePresence.line}</Text>

          <View style={styles.summaryResultCard}>
            <Text style={styles.resultPercentage}>
              {reductionPercent > 0 ? `${reductionPercent}%` : "0%"}
            </Text>
            <Text style={styles.resultLabel}>Emotional Tension Reduced</Text>

            <View style={styles.resultDetailRow}>
              <Text style={styles.resultVal}>{activeSession.emotionBefore}/10 before</Text>
              <Ionicons name="arrow-forward" size={16} color={Colors.textSecondary} />
              <Text style={styles.resultVal}>{activeSession.emotionAfter}/10 after</Text>
            </View>
          </View>

          <View style={styles.goalFeedbackCard}>
            <Text style={styles.goalFeedbackTitle}>Behavioural Goal Scheduled</Text>
            <Text style={styles.goalFeedbackText}>
              {activeSession.goalCompletion
                ? `"${activeSession.recommendedGoal?.title}" has been added to your daily win-list. Check it off when you complete it!`
                : "You skipped scheduling a micro-goal today, which is totally okay. Be gentle with yourself."}
            </Text>
          </View>

          {returnToCheckin ? (
            <Button
              title="Continue"
              onPress={() => router.replace(CHECKIN_POST_SESSION_HREF as any)}
              style={styles.actionBtn}
            />
          ) : (
            <Button
              title="Back to Dashboard"
              onPress={() => router.replace("/(auth)/(tabs)/tools")}
              style={styles.actionBtn}
            />
          )}
        </ScrollView>
        {bars.shade("#F7F4F2")}
      </View>
    );
  }

  // Helper to determine if we are in chat mode steps
  const isChatStep = ["understanding", "clarification", "guided_discovery", "reflection"].includes(currentStep);

  return (
    <View style={styles.container}>
      <LinearGradient colors={["#F7F4F2", "#F7F4F2"]} style={StyleSheet.absoluteFill} />
      
      <Reanimated.View style={[{ flex: 1 }, keyboardLift]}>
        {/* Header */}
        <View style={[styles.header, { paddingTop: Math.max(16, insets.top) }]}>
          <View style={styles.headerRow}>
            <TouchableOpacity onPress={handlePauseSession} style={styles.headerBtn}>
              <Ionicons name="chevron-back" size={24} color={Colors.text} />
              <Text style={styles.headerBtnText}>Pause</Text>
            </TouchableOpacity>

            <Text style={styles.headerTitle}>Think Differently</Text>

            <View style={styles.headerBtn} />
          </View>

          {/* Progress Bar */}
          <View style={styles.progressContainer}>
            <View style={[styles.progressBar, { width: `${progress}%` }]} />
          </View>
          {reframePresence.line && !isOpening && (
            <EmotyPresence presence={reframePresence} size="xs" style={{ marginTop: 12 }} />
          )}
        </View>

        {/* CHAT MESSAGES DISPLAY */}
        {isChatStep && (
          <ScrollView bounces={false} overScrollMode="never"
            ref={scrollRef}
            style={styles.chatScroll}
            contentContainerStyle={styles.chatContent}
            showsVerticalScrollIndicator={false}
          >
            {isOpening && (
              <View style={styles.openingContainer}>
                <EmotyPresence presence={reframePresence} layout="stacked" size="md" />
                <View style={styles.starterList}>
                  {REFRAME_STARTERS.map((starter) => (
                    <TouchableOpacity
                      key={starter.label}
                      style={styles.starterChip}
                      onPress={() => {
                        setInputText(starter.prefill);
                        setTimeout(() => chatInputRef.current?.focus(), 50);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={starter.label}
                      activeOpacity={0.8}
                    >
                      <Ionicons name={starter.icon as any} size={18} color={Colors.primary} />
                      <Text style={styles.starterChipText}>{starter.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {!isOpening && conversation.map((msg: any, i: number) => {
              const isUser = msg.role === "user";
              return (
                <View
                  key={i}
                  style={[
                    styles.messageBubble,
                    isUser ? styles.userBubble : styles.assistantBubble
                  ]}
                >
                  <Text style={[styles.messageText, isUser ? styles.userMessageText : styles.assistantMessageText]}>
                    {msg.content}
                  </Text>
                </View>
              );
            })}

            {aiLoading && (
              <View style={[styles.messageBubble, styles.assistantBubble, styles.loadingBubble]}>
                <EmotyAvatar gender={avatarGender} state="thinking" size="xs" interactive={false} />
                <Text style={styles.typingText}>{avatarName} is thinking...</Text>
              </View>
            )}
          </ScrollView>
        )}

        {/* STEP 5: Balanced Thought Option Selector */}
        {currentStep === "balanced_thought" && (
          <ScrollView bounces={false} overScrollMode="never" 
            style={styles.specialCardScroll} 
            contentContainerStyle={{ paddingBottom: 120 }} 
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.glassCard}>
              <Text style={styles.stepTitle}>Select a Balanced Thought</Text>
              <Text style={styles.stepSub}>Select the perspective that fits best. You can customize the words below:</Text>
              
              {activeSession.balancedThoughtsOptions?.map((thought: string, i: number) => {
                const isSelected = selectedThoughtIndex === i;
                return (
                  <TouchableOpacity
                    key={i}
                    style={[
                      styles.thoughtChoiceCard,
                      isSelected && styles.thoughtChoiceCardSelected
                    ]}
                    onPress={() => handleSelectThought(i, thought)}
                  >
                    <Text style={[styles.thoughtChoiceText, isSelected && { color: Colors.primary }]}>
                      {thought}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              {/* Mandatory Autonomy Option */}
              <TouchableOpacity
                style={[
                  styles.autonomyChip,
                  editedBalancedThought === "I'm not ready to change my thought yet." && styles.autonomyChipSelected
                ]}
                onPress={() => {
                  setEditedBalancedThought("I'm not ready to change my thought yet.");
                  setSelectedThoughtIndex(99);
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                }}
              >
                <Ionicons name="shield-checkmark-outline" size={16} color="#362215" style={{ marginRight: 6 }} />
                <Text style={styles.autonomyChipText}>I'm not ready to change my thought yet.</Text>
              </TouchableOpacity>

              {editedBalancedThought === "I'm not ready to change my thought yet." && (
                <View style={styles.autonomyNoteBox}>
                  <Text style={styles.autonomyNoteText}>
                    That is completely okay. You do not have to force a change today. Honoring your pace is part of healthy reflection.
                  </Text>
                </View>
              )}

              <Text style={styles.editLabel}>Edit Balanced Thought:</Text>
              <TextInput
                style={styles.textArea}
                multiline
                numberOfLines={3}
                value={editedBalancedThought}
                onChangeText={setEditedBalancedThought}
                placeholder="Edit the selected reframe here..."
                placeholderTextColor={Colors.textMuted}
                textAlignVertical="top"
              />
              <DictationButton dictation={dictation} field="balancedThought" value={editedBalancedThought} onChangeText={setEditedBalancedThought} />

              <Button
                title="Save Balanced Thought"
                onPress={handleContinueBalancedThought}
                disabled={!editedBalancedThought.trim() || aiLoading}
                style={styles.actionBtn}
              />
            </View>
          </ScrollView>
        )}

        {/* STEP 6: Belief Slider */}
        {currentStep === "belief" && (
          <ScrollView bounces={false} overScrollMode="never" 
            style={styles.specialCardScroll} 
            contentContainerStyle={{ paddingBottom: 120 }} 
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.glassCard}>
              <Text style={styles.stepTitle}>Belief in Balanced Thought</Text>
              <Text style={styles.stepSub}>How much do you believe in this new perspective right now?</Text>
              
              <View style={styles.reframeSummaryBox}>
                <Text style={styles.summaryLabel}>Your Balanced Thought:</Text>
                <Text style={styles.summaryText}>"{activeSession.balancedThought}"</Text>
              </View>

              <BeliefSelector value={beliefScore} onChange={setBeliefScore} />

              <Button
                title="Confirm & Continue"
                onPress={handleContinueBelief}
                disabled={aiLoading}
                style={styles.actionBtn}
              />
            </View>
          </ScrollView>
        )}

        {/* STEP 7: Emotion Intensity After */}
        {currentStep === "emotion_after" && (
          <ScrollView bounces={false} overScrollMode="never" 
            style={styles.specialCardScroll} 
            contentContainerStyle={{ paddingBottom: 120 }} 
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.glassCard}>
              <Text style={styles.stepTitle}>Check Emotion Level Again</Text>
              <Text style={styles.stepSub}>How strong does the emotional distress feel now?</Text>

              <IntensitySelector value={emotionAfter} onChange={setEmotionAfter} />

              <Button
                title="Continue to Recovery Coach"
                onPress={handleContinueEmotionAfter}
                disabled={aiLoading}
                style={styles.actionBtn}
              />
            </View>
          </ScrollView>
        )}

        {/* STEP 8: CBT Session Complete - Redirects to recovery plan */}
        {currentStep === "recovery_coach" && (
          <ScrollView bounces={false} overScrollMode="never" 
            style={styles.specialCardScroll} 
            contentContainerStyle={{ paddingBottom: 120, paddingTop: 20 }} 
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.glassCard}>
              <View style={{ alignItems: "center", marginVertical: 20 }}>
                <EmotyAvatar gender={avatarGender} state={reframePresence.avatarState} size="md" live />
              </View>
              <Text style={styles.stepTitle}>Reflection Completed!</Text>
              <Text style={styles.stepSub}>
                Great work! You have successfully completed today's cognitive reframing reflection.
              </Text>
              
              <View style={styles.reframeSummaryBox}>
                <Text style={styles.summaryLabel}>Your New Balanced Thought:</Text>
                <Text style={styles.summaryText}>"{activeSession.balancedThought || "I can take things one step at a time."}"</Text>
              </View>
              
              <Text style={[styles.stepSub, { marginTop: Theme.spacing.md, marginBottom: Theme.spacing.lg }]}>
                Next, let's establish a set of micro-actions to support this new perspective in your daily life.
              </Text>

              <Button
                title="Add Goals to My Checklist"
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                  router.replace({
                    pathname: "/(auth)/tools/recovery-plan",
                    params: returnToCheckin
                      ? { sessionId: activeSession._id, returnTo: CHECKIN_RETURN_TO }
                      : { sessionId: activeSession._id },
                  });
                }}
                style={styles.actionBtn}
              />

              <Button
                title="🌱 Positive Growth Journey (Optional)"
                variant="outline"
                onPress={() => {
                  setShowGrowthModal(true);
                  setGrowthStep(1);
                }}
                style={[styles.actionBtnOutline, { marginTop: 12 }]}
                textStyle={{ color: Colors.primary }}
              />
            </View>
          </ScrollView>
        )}

        {/* INPUT ACTIONS FOR CHAT MODES */}
        {isChatStep && (
          <View style={[styles.inputContainer, { paddingBottom: Math.max(insets.bottom, Theme.spacing.sm) + 8 }]}>
            {currentStep === "clarification" ? (
              <View style={styles.clarificationOptionsContainer}>
                {activeSession.clarificationOptions?.map((opt: string, idx: number) => (
                  <TouchableOpacity
                    key={idx}
                    style={styles.clarificationChoiceBtn}
                    onPress={() => handleSendMessage(opt)}
                  >
                    <Text style={styles.clarificationChoiceBtnText}>{opt}</Text>
                    <Ionicons name="arrow-forward-circle" size={24} color={Colors.primary} />
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <View style={styles.inputBar}>
                <TextInput
                  ref={chatInputRef}
                  style={[styles.textInput, { maxHeight: 100 }]}
                  value={inputText}
                  onChangeText={setInputText}
                  placeholder="Share your thoughts here..."
                  placeholderTextColor={Colors.textMuted}
                  multiline
                />
                <DictationButton dictation={dictation} field="chat" value={inputText} onChangeText={setInputText} variant="icon" />
                {(currentStep === "guided_discovery" || currentStep === "clarification") && (
                  <TouchableOpacity
                    onPress={handleSkipQuestion}
                    disabled={aiLoading}
                    style={styles.skipQuestionBtn}
                  >
                    <Text style={styles.skipBtnText}>Skip</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  onPress={() => handleSendMessage()}
                  disabled={!inputText.trim() || aiLoading}
                  style={[
                    styles.sendBtn,
                    (!inputText.trim() || aiLoading) && styles.sendBtnDisabled
                  ]}
                >
                  <Ionicons name="send" size={18} color={Colors.white} />
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </Reanimated.View>

      {/* POSITIVE GROWTH JOURNEY MODAL (6 STEPS) */}
      <PopupModal visible={showGrowthModal} onRequestClose={() => setShowGrowthModal(false)}>
        <KeyboardAvoidingView
          behavior="padding"
          style={styles.growthModalOverlay}
        >
          <Sheet style={styles.growthModalContent}>
            <View style={styles.growthModalHeader}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Ionicons name="leaf" size={20} color="#16A34A" />
                <Text style={styles.growthModalTitle}>Positive Growth • Step {growthStep} of 6</Text>
              </View>
              <TouchableOpacity onPress={() => setShowGrowthModal(false)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </TouchableOpacity>
            </View>

            <SheetScroll bounces={false} overScrollMode="never" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 10 }}>
              {growthStep === 1 && (
                <View>
                  <Text style={styles.growthStepTitle}>1. Daily Reflection</Text>
                  <Text style={styles.growthStepDesc}>What went even a little bit well today? What was the best part of your day?</Text>
                  <TextInput
                    style={styles.growthTextArea}
                    multiline
                    numberOfLines={4}
                    placeholder="Share something positive or peaceful, however small..."
                    placeholderTextColor={Colors.textMuted}
                    value={growthReflection}
                    onChangeText={setGrowthReflection}
                    textAlignVertical="top"
                  />
                  <DictationButton dictation={dictation} field="growthReflection" value={growthReflection} onChangeText={setGrowthReflection} />
                  <Button
                    title="Next Step"
                    onPress={() => setGrowthStep(2)}
                    disabled={!growthReflection.trim()}
                    style={styles.actionBtn}
                  />
                </View>
              )}

              {growthStep === 2 && (
                <View>
                  <Text style={styles.growthStepTitle}>2. Strength Discovery</Text>
                  <Text style={styles.growthStepDesc}>What strength, effort, patience, or skill of yours helped make that happen?</Text>
                  <TextInput
                    style={styles.growthTextArea}
                    multiline
                    numberOfLines={4}
                    placeholder="e.g., My patience, curiosity, showing up, kindness..."
                    placeholderTextColor={Colors.textMuted}
                    value={growthStrength}
                    onChangeText={setGrowthStrength}
                    textAlignVertical="top"
                  />
                  <DictationButton dictation={dictation} field="growthStrength" value={growthStrength} onChangeText={setGrowthStrength} />
                  <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
                    <Button title="Back" variant="outline" onPress={() => setGrowthStep(1)} style={{ flex: 1 }} />
                    <Button title="Next Step" onPress={() => setGrowthStep(3)} disabled={!growthStrength.trim()} style={{ flex: 2, backgroundColor: Colors.primary }} />
                  </View>
                </View>
              )}

              {growthStep === 3 && (
                <View>
                  <Text style={styles.growthStepTitle}>3. Gratitude & Connection</Text>
                  <Text style={styles.growthStepDesc}>Who or what are you grateful for in this moment?</Text>
                  <TextInput
                    style={styles.growthTextArea}
                    multiline
                    numberOfLines={4}
                    placeholder="e.g., A supportive friend, warm tea, quiet moments..."
                    placeholderTextColor={Colors.textMuted}
                    value={growthGratitude}
                    onChangeText={setGrowthGratitude}
                    textAlignVertical="top"
                  />
                  <DictationButton dictation={dictation} field="growthGratitude" value={growthGratitude} onChangeText={setGrowthGratitude} />
                  <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
                    <Button title="Back" variant="outline" onPress={() => setGrowthStep(2)} style={{ flex: 1 }} />
                    <Button title="Next Step" onPress={() => setGrowthStep(4)} disabled={!growthGratitude.trim()} style={{ flex: 2, backgroundColor: Colors.primary }} />
                  </View>
                </View>
              )}

              {growthStep === 4 && (
                <View>
                  <Text style={styles.growthStepTitle}>4. Emotion Check-In</Text>
                  <Text style={styles.growthStepDesc}>How do you feel as you focus on this memory right now?</Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginVertical: 12 }}>
                    {["Calm", "Grateful", "Hopeful", "Relieved", "Proud", "Peaceful"].map((em) => (
                      <TouchableOpacity
                        key={em}
                        style={[
                          styles.emotionChip,
                          growthEmotion === em && styles.emotionChipActive
                        ]}
                        onPress={() => setGrowthEmotion(em)}
                      >
                        <Text style={[styles.emotionChipText, growthEmotion === em && { color: "#FFFFFF", fontWeight: "bold" }]}>
                          {em}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
                    <Button title="Back" variant="outline" onPress={() => setGrowthStep(3)} style={{ flex: 1 }} />
                    <Button title="Next Step" onPress={() => setGrowthStep(5)} style={{ flex: 2, backgroundColor: Colors.primary }} />
                  </View>
                </View>
              )}

              {growthStep === 5 && (
                <View>
                  <Text style={styles.growthStepTitle}>5. Tomorrow's Small Step</Text>
                  <Text style={styles.growthStepDesc}>What is one small thing you can look forward to or do tomorrow?</Text>
                  <TextInput
                    style={styles.growthTextArea}
                    multiline
                    numberOfLines={4}
                    placeholder="e.g., Take a 5-minute morning walk, listen to my favorite music..."
                    placeholderTextColor={Colors.textMuted}
                    value={growthTomorrow}
                    onChangeText={setGrowthTomorrow}
                    textAlignVertical="top"
                  />
                  <DictationButton dictation={dictation} field="growthTomorrow" value={growthTomorrow} onChangeText={setGrowthTomorrow} />
                  <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
                    <Button title="Back" variant="outline" onPress={() => setGrowthStep(4)} style={{ flex: 1 }} />
                    <Button title="Review & Save" onPress={() => setGrowthStep(6)} disabled={!growthTomorrow.trim()} style={{ flex: 2, backgroundColor: Colors.primary }} />
                  </View>
                </View>
              )}

              {growthStep === 6 && (
                <View>
                  <Text style={styles.growthStepTitle}>6. Preserve in Memory Vault</Text>
                  <Text style={styles.growthStepDesc}>Review your reflection before preserving it securely in your personal Memory Vault.</Text>
                  
                  <View style={styles.vaultSummaryCard}>
                    <Text style={styles.vaultLabel}>🌟 Best Part: <Text style={styles.vaultVal}>{growthReflection}</Text></Text>
                    <Text style={styles.vaultLabel}>💪 Strength Used: <Text style={styles.vaultVal}>{growthStrength}</Text></Text>
                    <Text style={styles.vaultLabel}>🙏 Grateful For: <Text style={styles.vaultVal}>{growthGratitude}</Text></Text>
                    <Text style={styles.vaultLabel}>🌿 Feeling: <Text style={styles.vaultVal}>{growthEmotion}</Text></Text>
                    <Text style={styles.vaultLabel}>🎯 Tomorrow: <Text style={styles.vaultVal}>{growthTomorrow}</Text></Text>
                  </View>

                  <Button
                    title={growthSaving ? "Saving..." : "Save to Memory Vault"}
                    onPress={async () => {
                      setGrowthSaving(true);
                      try {
                        await savePositiveMemoryMutation({
                          bestPartOfDay: growthReflection,
                          strengthIdentified: growthStrength,
                          gratitudeResponse: growthGratitude,
                          emotion: growthEmotion,
                          tomorrowGoal: growthTomorrow,
                          sessionId: activeSession?._id,
                        });
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                        Alert.alert("Saved!", "Your positive growth reflection has been saved to your Memory Vault.");
                        setShowGrowthModal(false);
                      } catch (err: any) {
                        Alert.alert("Error", err.message || "Failed to save memory.");
                      } finally {
                        setGrowthSaving(false);
                      }
                    }}
                    disabled={growthSaving}
                    style={[styles.actionBtn, { backgroundColor: "#16A34A", marginTop: 12 }]}
                  />
                </View>
              )}
            </SheetScroll>
          </Sheet>
        </KeyboardAvoidingView>
      </PopupModal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F7F4F2"
  },
  loadingText: {
    marginTop: 16,
    fontFamily: Theme.fontFamily.medium,
    fontSize: Theme.fontSize.md,
    color: Colors.textSecondary
  },
  resumeContent: {
    flex: 1,
    padding: Theme.spacing.lg,
    justifyContent: "center",
    alignItems: "center"
  },
  logoWrapper: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "rgba(47, 107, 102, 0.08)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: Theme.spacing.xl
  },
  resumeTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: Theme.fontSize.xl,
    color: Colors.text,
    textAlign: "center",
    marginBottom: Theme.spacing.md
  },
  resumeSub: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: Theme.fontSize.md,
    color: Colors.textSecondary,
    textAlign: "center",
    marginBottom: Theme.spacing.xxl,
    lineHeight: 22,
    paddingHorizontal: 20
  },
  header: {
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: "#E8E1DD",
    paddingBottom: 12
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: Theme.spacing.md,
    height: 48
  },
  headerBtn: {
    flexDirection: "row",
    alignItems: "center",
    minWidth: 60
  },
  headerBtnText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: Theme.fontSize.md,
    color: Colors.text,
    marginLeft: 2
  },
  headerTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: Theme.fontSize.lg,
    color: Colors.text,
    textAlign: "center"
  },
  progressContainer: {
    height: 4,
    backgroundColor: "#E8E1DD",
    marginTop: 10,
    overflow: "hidden"
  },
  progressBar: {
    height: "100%",
    backgroundColor: Colors.primary
  },
  chatScroll: {
    flex: 1,
  },
  chatContent: {
    padding: Theme.spacing.md,
    paddingBottom: 100
  },
  messageBubble: {
    maxWidth: "80%",
    borderRadius: 20,
    padding: 14,
    marginBottom: Theme.spacing.md,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1
  },
  userBubble: {
    backgroundColor: Colors.primary,
    alignSelf: "flex-end",
    borderBottomRightRadius: 4
  },
  assistantBubble: {
    backgroundColor: Colors.white,
    alignSelf: "flex-start",
    borderBottomLeftRadius: 4
  },
  messageText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 15,
    lineHeight: 20
  },
  userMessageText: {
    color: Colors.white
  },
  assistantMessageText: {
    color: Colors.text
  },
  openingContainer: {
    alignItems: "center",
    paddingTop: 24,
    gap: 20,
  },
  starterList: {
    width: "100%",
    gap: 10,
  },
  starterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E8E1DD",
    backgroundColor: Colors.white,
  },
  starterChipText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 15,
    color: Colors.text,
  },
  loadingBubble: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    opacity: 0.8
  },
  typingText: {
    fontFamily: Theme.fontFamily.regular,
    fontSize: 14,
    color: Colors.textSecondary
  },
  inputContainer: {
    borderTopWidth: 1,
    borderTopColor: "#E8E1DD",
    backgroundColor: Colors.white,
    paddingHorizontal: Theme.spacing.md,
    paddingVertical: Theme.spacing.sm
  },
  inputBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  textInput: {
    flex: 1,
    backgroundColor: "#FBF9F8",
    borderRadius: Theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: "#E8E1DD",
    paddingHorizontal: Theme.spacing.md,
    paddingVertical: Platform.OS === "ios" ? 10 : 6,
    fontFamily: Theme.fontFamily.medium,
    fontSize: 15,
    color: Colors.text
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center"
  },
  sendBtnDisabled: {
    backgroundColor: Colors.textMuted,
    opacity: 0.5
  },
  skipQuestionBtn: {
    paddingHorizontal: 12,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: Colors.textMuted
  },
  skipBtnText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 13,
    color: Colors.textSecondary
  },
  clarificationOptionsContainer: {
    gap: Theme.spacing.sm,
    paddingVertical: Theme.spacing.sm
  },
  clarificationChoiceBtn: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FBF9F8",
    borderWidth: 1.5,
    borderColor: "#E8E1DD",
    borderRadius: 16,
    padding: Theme.spacing.md,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1
  },
  clarificationChoiceBtnText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 14,
    color: Colors.text,
    flex: 1,
    marginRight: Theme.spacing.md
  },
  specialCardScroll: {
    flex: 1,
    padding: Theme.spacing.md
  },
  glassCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: Theme.borderRadius.lg,
    padding: Theme.spacing.lg,
    width: "100%",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.8)",
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.05,
    shadowRadius: 20,
    elevation: 3,
    marginBottom: Theme.spacing.xl
  },
  stepTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 19,
    color: Colors.text,
    textAlign: "center",
    marginBottom: 6
  },
  stepSub: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: Theme.fontSize.sm,
    color: Colors.textSecondary,
    textAlign: "center",
    marginBottom: Theme.spacing.lg,
    lineHeight: 18
  },
  thoughtChoiceCard: {
    backgroundColor: "#FBF9F8",
    borderWidth: 1.5,
    borderColor: "#E8E5FF",
    borderRadius: 16,
    padding: 16,
    marginBottom: Theme.spacing.md
  },
  thoughtChoiceCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: "#F7F4F2"
  },
  thoughtChoiceText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 14,
    color: Colors.text,
    lineHeight: 19
  },
  editLabel: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: Theme.fontSize.sm,
    color: Colors.text,
    marginTop: Theme.spacing.md,
    marginBottom: 8
  },
  textArea: {
    backgroundColor: "#FBF9F8",
    borderWidth: 1.5,
    borderColor: "#E8E1DD",
    borderRadius: Theme.borderRadius.sm,
    padding: Theme.spacing.md,
    color: Colors.text,
    fontFamily: Theme.fontFamily.medium,
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: "top",
    marginBottom: Theme.spacing.lg
  },
  actionBtn: {
    width: "100%",
    borderRadius: Theme.borderRadius.md,
    height: 52,
    backgroundColor: Colors.primary
  },
  actionBtnOutline: {
    width: "100%",
    borderRadius: Theme.borderRadius.md,
    height: 52,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    backgroundColor: "transparent"
  },
  reframeSummaryBox: {
    backgroundColor: "#F7F4F2",
    borderWidth: 1,
    borderColor: "#E8E5FF",
    borderRadius: 16,
    padding: 16,
    marginBottom: Theme.spacing.xl
  },
  summaryLabel: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 12,
    color: Colors.primary,
    textTransform: "uppercase",
    marginBottom: 4
  },
  summaryText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 14,
    color: Colors.text,
    lineHeight: 19,
    fontStyle: "italic"
  },
  selectorContainer: {
    width: "100%",
    alignItems: "center",
    marginBottom: Theme.spacing.xl
  },
  valueDisplay: {
    alignItems: "center",
    marginBottom: Theme.spacing.lg
  },
  intensityNum: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: Theme.fontSize.hero,
    lineHeight: 46
  },
  badgeContainer: {
    borderRadius: Theme.borderRadius.full,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginTop: 6
  },
  badgeText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 11,
    color: Colors.white
  },
  horizontalScroll: {
    paddingHorizontal: Theme.spacing.sm,
    gap: Theme.spacing.sm
  },
  intensityGrid: {
    width: "100%",
    gap: Theme.spacing.sm
  },
  gridRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: Theme.spacing.sm
  },
  gridCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    justifyContent: "center",
    alignItems: "center"
  },
  gridCircleUnselected: {
    borderColor: "#E8E1DD",
    backgroundColor: "#FBF9F8"
  },
  gridCircleText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 15
  },
  goalLoadingWrapper: {
    paddingVertical: 100,
    justifyContent: "center",
    alignItems: "center"
  },
  goalLoadingText: {
    marginTop: Theme.spacing.md,
    fontFamily: Theme.fontFamily.medium,
    fontSize: Theme.fontSize.sm,
    color: Colors.textSecondary,
    textAlign: "center"
  },
  goalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 4
  },
  coachTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 18,
    color: Colors.text
  },
  goalCard: {
    backgroundColor: "#FBF9F8",
    borderWidth: 1.5,
    borderColor: "#E8E1DD",
    borderRadius: 20,
    padding: 20,
    marginBottom: Theme.spacing.sm
  },
  goalCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: "#F7F4F2",
    borderWidth: 2,
  },
  goalMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Theme.spacing.sm
  },
  goalCategory: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 11,
    color: Colors.primary,
    letterSpacing: 0.8
  },
  goalDuration: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 12,
    color: Colors.textSecondary
  },
  goalTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 17,
    color: Colors.text,
    marginBottom: Theme.spacing.xs
  },
  goalDesc: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 20,
    marginBottom: Theme.spacing.md
  },
  whyBox: {
    borderTopWidth: 1,
    borderTopColor: "#E8E1DD",
    paddingTop: 12
  },
  whyText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    fontStyle: "italic",
    lineHeight: 18
  },
  successIconWrapper: {
    alignSelf: "center",
    marginBottom: Theme.spacing.md,
    marginTop: 20
  },
  encouragingText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 15,
    color: Colors.textSecondary,
    textAlign: "center",
    marginBottom: Theme.spacing.xl,
    paddingHorizontal: 20
  },
  summaryResultCard: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: "#E8E1DD",
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    width: "100%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 1,
    marginBottom: Theme.spacing.lg
  },
  resultPercentage: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 48,
    color: Colors.success,
    lineHeight: 52
  },
  resultLabel: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 14,
    color: Colors.text,
    marginTop: 4,
    marginBottom: Theme.spacing.md
  },
  resultDetailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Theme.spacing.sm
  },
  resultVal: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: Theme.fontSize.sm,
    color: Colors.textSecondary
  },
  goalFeedbackCard: {
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#DCFCE7",
    borderRadius: 20,
    padding: 16,
    width: "100%",
    marginBottom: Theme.spacing.xxl
  },
  goalFeedbackTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 13,
    color: "#16A34A",
    textTransform: "uppercase",
    marginBottom: 4,
    letterSpacing: 0.5
  },
  goalFeedbackText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 14,
    color: Colors.text,
    lineHeight: 20
  },
  scrollContent: {
    padding: Theme.spacing.lg,
    alignItems: "center",
    paddingBottom: 60
  },
  safetyHeader: {
    alignItems: "center",
    marginBottom: Theme.spacing.xl
  },
  safetyTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 22,
    color: Colors.severe,
    marginTop: Theme.spacing.md,
    marginBottom: Theme.spacing.xs
  },
  safetySub: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: 10
  },
  safetyCard: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: "#E8E1DD",
    borderRadius: 24,
    padding: 20,
    width: "100%",
    marginBottom: Theme.spacing.xxl
  },
  safetyCardTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 16,
    color: Colors.text,
    marginBottom: 8
  },
  safetyText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 20,
    marginBottom: Theme.spacing.md
  },
  helplineRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Theme.spacing.sm,
    backgroundColor: "#FFF5F5",
    borderRadius: 12,
    padding: 12,
    marginBottom: Theme.spacing.sm
  },
  helplineVal: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 14,
    color: Colors.severe,
    flex: 1
  },
  safetyAlertDesc: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: Theme.spacing.md,
    lineHeight: 18
  },
  supportOptionsGrid: {
    width: "100%",
    gap: Theme.spacing.md,
    marginBottom: 10
  },
  supportOptionBtn: {
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: "#DCFCE7",
    borderRadius: 20,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1
  },
  supportOptionTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 16,
    color: "#16A34A",
    marginTop: 8,
    marginBottom: 2
  },
  supportOptionDesc: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: Theme.fontSize.sm,
    color: Colors.textSecondary
  },
  backSupportBtn: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Theme.spacing.md,
    alignSelf: "flex-start"
  },
  breathCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(34, 197, 94, 0.15)",
    borderWidth: 2,
    borderColor: "#22C55E",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: Theme.spacing.xxl
  },
  breathLabel: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 15,
    color: "#16A34A"
  },
  breathTip: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: "center",
    marginTop: 8
  },
  groundingStep: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 15,
    color: Colors.text,
    lineHeight: 22,
    marginBottom: Theme.spacing.md
  },
  autonomyChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F1ECE9",
    borderWidth: 1.5,
    borderColor: "#D6CFCB",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginVertical: 10,
  },
  autonomyChipSelected: {
    backgroundColor: "#EEF1E4",
    borderColor: "#33302D",
  },
  autonomyChipText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 13,
    color: "#4E3829",
  },
  autonomyNoteBox: {
    backgroundColor: "#FBF9F8",
    borderLeftWidth: 3,
    borderLeftColor: "#33302D",
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  autonomyNoteText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 12,
    lineHeight: 18,
    color: "#5F4A3C",
    fontStyle: "italic",
  },
  growthModalOverlay: {
    flex: 1,

    justifyContent: "flex-end",
  },
  growthModalContent: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: Theme.spacing.lg,
    maxHeight: "85%", paddingBottom: 8 + (initialWindowMetrics?.insets.bottom ?? 0) },
  growthModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E8E1DD",
  },
  growthModalTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 16,
    color: "#16A34A",
  },
  growthStepTitle: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 17,
    color: Colors.text,
    marginTop: 8,
    marginBottom: 4,
  },
  growthStepDesc: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textSecondary,
    marginBottom: 12,
  },
  growthTextArea: {
    backgroundColor: "#FBF9F8",
    borderWidth: 1,
    borderColor: "#E8E1DD",
    borderRadius: 14,
    padding: 12,
    fontFamily: Theme.fontFamily.medium,
    fontSize: 14,
    color: Colors.text,
    minHeight: 110,
    marginBottom: 14,
  },
  emotionChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#F1ECE9",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E8E1DD",
  },
  emotionChipActive: {
    backgroundColor: "#16A34A",
    borderColor: "#16A34A",
  },
  emotionChipText: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 13,
    color: Colors.text,
  },
  vaultSummaryCard: {
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    borderRadius: 16,
    padding: 14,
    gap: 8,
    marginVertical: 10,
  },
  vaultLabel: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 13,
    color: "#166534",
  },
  vaultVal: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: 13,
    color: "#14532D",
  },
});
