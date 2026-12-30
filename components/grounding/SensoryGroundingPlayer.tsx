/**
 * Reusable Accessible Sensory Grounding Player
 * Priority 9 Step 5B — Canonical Grounding Component
 *
 * Supports both standalone step-by-step interactive mode and contextual overview mode.
 * Features WCAG AA accessibility, screen-reader announcements, gentle haptics,
 * offline-first execution, and idempotent backend persistence.
 */

import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  PressableProps,
  Animated,
  AccessibilityInfo,
  StyleProp,
  ViewStyle,
} from "react-native";
import * as Haptics from "expo-haptics";
import { EmotyAvatar } from "@/components/avatar/EmotyAvatar";
import { Ionicons } from "@expo/vector-icons";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Colors } from "@/constants/Colors";
import { Theme } from "@/constants/Theme";
import {
  GroundingProtocol,
  GroundingStep,
  SENSORY_54321_PROTOCOL,
} from "@/constants/GroundingProtocols";
import {
  SeeIcon,
  TouchIcon,
  HearIcon,
  SmellIcon,
  TasteIcon,
} from "@/components/svg/activities/SensoryIcons";

export interface SensoryGroundingPlayerProps {
  protocol?: GroundingProtocol;
  mode?: "interactive" | "overview";
  sourceType?: string;
  attemptId?: any;
  triageId?: any;
  onComplete?: (logId?: string) => void;
  onClose?: () => void;
  title?: string;
  subtitle?: string;
  themeColor?: string;
  enableHaptics?: boolean;
  style?: StyleProp<ViewStyle>;
}

const INK = "#33302D";
// Soft page colour for each sense, matching the rest of the app
const TINTS: Record<string, string> = { see: "#E3F0F6", touch: "#D9EFCB", hear: "#FCE9AE", smell: "#FDE1D2", taste: "#ECEAF8" };

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** A button that squashes under the finger and springs back past its size on release. */
function Bouncy({ style, still, ...props }: Omit<PressableProps, "style"> & { style?: StyleProp<ViewStyle>; still?: boolean }) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (toValue: number, friction: number) => {
    if (!still) Animated.spring(scale, { toValue, friction, tension: 220, useNativeDriver: true }).start();
  };
  return <AnimatedPressable {...props} onPressIn={() => to(0.86, 7)} onPressOut={() => to(1, 3)} style={[style, { transform: [{ scale }] }]} />;
}

export function SensoryGroundingPlayer({
  protocol = SENSORY_54321_PROTOCOL,
  mode = "interactive",
  sourceType = "self_initiated",
  attemptId,
  triageId,
  onComplete,
  onClose,
  title,
  subtitle,
  themeColor = "#16A34A",
  enableHaptics = true,
  style,
}: SensoryGroundingPlayerProps) {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [noticed, setNoticed] = useState(0); // things ticked off on this step
  const [isCompleted, setIsCompleted] = useState(false);
  const [highestStepReached, setHighestStepReached] = useState(1);
  const [reduceMotion, setReduceMotion] = useState(false);

  const startTimeRef = useRef<number>(Date.now());
  const hasLoggedRef = useRef<boolean>(false);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  const logSessionMutation = useMutation(api.grounding.logSession);

  // Check reduced motion preference
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((enabled) => setReduceMotion(enabled))
      .catch(() => {});
  }, []);

  // Senses pop in one by one on the finish card
  const pops = useRef(protocol.steps.map(() => new Animated.Value(0))).current;
  useEffect(() => {
    if (!isCompleted) return;
    if (reduceMotion) return pops.forEach((pop) => pop.setValue(1));
    Animated.stagger(120, pops.map((pop) => Animated.spring(pop, { toValue: 1, friction: 4, useNativeDriver: true }))).start();
  }, [isCompleted, reduceMotion, pops]);

  const totalSteps = protocol.steps.length;
  const currentStep: GroundingStep = protocol.steps[currentStepIndex] || protocol.steps[0];

  // Screen-reader announcement on step change
  useEffect(() => {
    if (mode === "interactive" && !isCompleted) {
      const announcement = `Step ${currentStep.stepNumber} of ${totalSteps}: ${currentStep.title}. ${currentStep.instruction}`;
      AccessibilityInfo.announceForAccessibility?.(announcement);
    }
  }, [currentStepIndex, mode, isCompleted, currentStep, totalSteps]);

  // Safe trigger haptics
  const triggerHaptic = (type: "step" | "complete") => {
    if (!enableHaptics) return;
    try {
      if (type === "complete") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      } else {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }
    } catch (_) {}
  };

  // Safe backend persistence
  const persistSession = async (
    status: "completed" | "partial" | "abandoned",
    steps: number
  ): Promise<string | undefined> => {
    if (hasLoggedRef.current) return;
    hasLoggedRef.current = true;

    const duration = Math.max(1, (Date.now() - startTimeRef.current) / 1000);

    try {
      const logId = await logSessionMutation({
        protocolId: protocol.id,
        protocolName: protocol.title,
        sourceType,
        startedAt: startTimeRef.current,
        completedAt: Date.now(),
        durationSeconds: duration,
        stepsCompleted: steps,
        totalSteps,
        status,
        attemptId: attemptId ?? undefined,
        triageId: triageId ?? undefined,
      });
      return logId as string;
    } catch (err) {
      console.warn("Sensory grounding log persistence failed (offline/degraded):", err);
      return undefined;
    }
  };

  // Interactive mode: advance step
  const handleNextStep = () => {
    triggerHaptic("step");

    if (currentStepIndex < totalSteps - 1) {
      const nextIndex = currentStepIndex + 1;
      const nextHighest = Math.max(highestStepReached, nextIndex + 1);
      setHighestStepReached(nextHighest);

      if (!reduceMotion) {
        Animated.sequence([
          Animated.timing(fadeAnim, { toValue: 0.2, duration: 100, useNativeDriver: true }),
          Animated.timing(fadeAnim, { toValue: 1, duration: 150, useNativeDriver: true }),
        ]).start();
      }

      setCurrentStepIndex(nextIndex);
      setNoticed(0);
    } else {
      // Reached completion
      handleComplete();
    }
  };

  // Interactive mode: back step
  const handlePrevStep = () => {
    triggerHaptic("step");
    if (currentStepIndex > 0) {
      if (!reduceMotion) {
        Animated.sequence([
          Animated.timing(fadeAnim, { toValue: 0.2, duration: 100, useNativeDriver: true }),
          Animated.timing(fadeAnim, { toValue: 1, duration: 150, useNativeDriver: true }),
        ]).start();
      }
      setCurrentStepIndex(currentStepIndex - 1);
      setNoticed(0);
    }
  };

  // Handle full completion
  const handleComplete = async () => {
    triggerHaptic("complete");
    setIsCompleted(true);
    const logId = await persistSession("completed", totalSteps);
    onComplete?.(logId);
  };

  // Handle safe early exit
  const handleSafeExit = async () => {
    const elapsedSeconds = (Date.now() - startTimeRef.current) / 1000;

    // Only record if meaningful progress (>0 steps reached and >4s elapsed)
    if (!hasLoggedRef.current) {
      if (highestStepReached > 1 && elapsedSeconds >= 5) {
        await persistSession("partial", highestStepReached);
      } else if (elapsedSeconds >= 5) {
        await persistSession("abandoned", 1);
      }
    }

    onClose?.();
  };

  // Render sensory icon component helper
  const renderSenseIcon = (sense: string, size = 36, color?: string, fill?: string) => {
    switch (sense) {
      case "see":
        return <SeeIcon size={size} color={color ?? "#3B82F6"} fillColor={fill ?? "#EFF6FF"} />;
      case "touch":
        return <TouchIcon size={size} color={color ?? "#10B981"} fillColor={fill ?? "#ECFDF5"} />;
      case "hear":
        return <HearIcon size={size} color={color ?? "#F59E0B"} fillColor={fill ?? "#FFFBEB"} />;
      case "smell":
        return <SmellIcon size={size} color={color ?? "#EC4899"} fillColor={fill ?? "#FDF2F8"} />;
      case "taste":
        return <TasteIcon size={size} color={color ?? "#6B4C38"} fillColor={fill ?? "#FBF9F8"} />;
      default:
        return <SeeIcon size={size} color={color ?? themeColor} />;
    }
  };

  // ==========================================
  // MODE 1: OVERVIEW / CARD MODE (For CBT Support)
  // ==========================================
  if (mode === "overview") {
    return (
      <View style={[styles.overviewContainer, style]} accessible={true} accessibilityLabel="5-4-3-2-1 Sensory Grounding Overview">
        {title && (
          <Text style={[styles.overviewMainTitle, { color: themeColor }]} accessibilityRole="header">
            {title}
          </Text>
        )}
        {subtitle && <Text style={styles.overviewSubtitle}>{subtitle}</Text>}

        <View style={styles.overviewStepList}>
          {protocol.steps.map((step) => (
            <View
              key={step.stepNumber}
              style={styles.overviewStepRow}
              accessible={true}
              accessibilityLabel={`${step.count} ${step.sense}: ${step.instruction}`}
            >
              <View style={[styles.overviewIconWrapper, { backgroundColor: step.fillColor, borderColor: step.color + "30" }]}>
                {renderSenseIcon(step.sense, 24, step.color, step.fillColor)}
              </View>
              <View style={styles.overviewStepTextWrapper}>
                <Text style={styles.overviewStepText}>{step.instruction}</Text>
              </View>
            </View>
          ))}
        </View>

        <Text style={styles.footerTip}>{protocol.footerTip}</Text>

        <TouchableOpacity
          style={[styles.primaryActionBtn, { backgroundColor: themeColor, marginTop: 14 }]}
          onPress={async () => {
            triggerHaptic("complete");
            const logId = await persistSession("completed", totalSteps);
            onComplete?.(logId);
          }}
          accessibilityRole="button"
          accessibilityLabel="I'm Grounded. Complete grounding exercise."
          accessibilityHint="Records completion of the sensory grounding exercise."
          activeOpacity={0.8}
        >
          <Ionicons name="checkmark-circle-outline" size={20} color={Colors.white} />
          <Text style={styles.primaryActionBtnText}>I Feel Grounded</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ==========================================
  // MODE 2: INTERACTIVE STEP-BY-STEP MODE
  // ==========================================

  // Completion screen
  if (isCompleted) {
    return (
      <View style={[styles.doneCard, style]} accessibilityLabel="Grounding Completed">
        <EmotyAvatar state="celebrating" size="lg" />

        <Text style={styles.doneTitle} accessibilityRole="header">
          You're grounded
        </Text>
        <Text style={styles.stepPrompt}>Carry this calm with you.</Text>

        <View style={styles.senseRow} accessibilityLabel="All five senses noticed">
          {protocol.steps.map((step, i) => (
            <Animated.View key={step.stepNumber} style={[styles.senseDot, { backgroundColor: TINTS[step.sense], transform: [{ scale: pops[i] }] }]}>
              {renderSenseIcon(step.sense, 28, INK, TINTS[step.sense])}
              <View style={styles.senseTick}>
                <Ionicons name="checkmark" size={11} color={Colors.white} />
              </View>
            </Animated.View>
          ))}
        </View>

        <TouchableOpacity
          style={[styles.nextBtn, styles.doneBtn]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Finish and Return"
          activeOpacity={0.85}
        >
          <Text style={styles.nextBtnText}>Done</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Active step view
  const isLast = currentStepIndex === totalSteps - 1;
  return (
    <View style={[styles.stage, { backgroundColor: TINTS[currentStep.sense] }, style]} accessibilityLabel={`Grounding Exercise: Step ${currentStep.stepNumber} of ${totalSteps}`}>
      <View style={styles.topRow}>
        <View style={styles.progressRow} accessibilityLabel={`Step ${currentStep.stepNumber} of ${totalSteps}`}>
          {protocol.steps.map((s, idx) => (
            <View key={s.stepNumber} style={[styles.progressBar, idx <= currentStepIndex && styles.progressOn]} />
          ))}
        </View>
        {onClose && (
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={handleSafeExit}
            accessibilityRole="button"
            accessibilityLabel="Exit grounding exercise"
            accessibilityHint="Exits the current exercise"
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Ionicons name="close" size={20} color={INK} />
          </TouchableOpacity>
        )}
      </View>

      <Animated.View style={[styles.stepContent, { opacity: fadeAnim }]}>
        <View style={styles.halo}>
          <View style={styles.iconCircle}>{renderSenseIcon(currentStep.sense, 64, INK, TINTS[currentStep.sense])}</View>
        </View>

        <Text style={styles.stepTitle} accessibilityRole="header">
          {currentStep.title.charAt(0) + currentStep.title.slice(1).toLowerCase()}
        </Text>
        <Text style={styles.stepPrompt}>{currentStep.accessibilityHint}</Text>

        {/* Optional: tap one for each thing noticed */}
        <View style={styles.countRow}>
          {Array.from({ length: currentStep.count }, (_, i) => {
            const on = i < noticed;
            return (
              <Bouncy
                key={i}
                still={reduceMotion}
                style={[styles.countDot, on && styles.countDotOn]}
                onPress={() => {
                  // The last one gets the fuller "done" buzz
                  triggerHaptic(i + 1 === currentStep.count ? "complete" : "step");
                  setNoticed(i + 1);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Noticed ${i + 1} of ${currentStep.count}`}
                accessibilityState={{ selected: on }}
              >
                {on ? <Ionicons name="checkmark" size={20} color="#FFFFFF" /> : <Text style={styles.countText}>{i + 1}</Text>}
              </Bouncy>
            );
          })}
        </View>
      </Animated.View>

      <View style={styles.navRow}>
        {currentStepIndex > 0 && (
          <Bouncy still={reduceMotion} style={styles.prevBtn} onPress={handlePrevStep} accessibilityRole="button" accessibilityLabel="Go back to previous sense">
            <Ionicons name="arrow-back" size={20} color={INK} />
          </Bouncy>
        )}
        <Bouncy
          still={reduceMotion}
          style={styles.nextBtn}
          onPress={handleNextStep}
          accessibilityRole="button"
          accessibilityLabel={isLast ? "Complete Grounding Exercise" : `Next Sense: ${protocol.steps[currentStepIndex + 1]?.title}`}
        >
          <Text style={styles.nextBtnText}>{isLast ? "Finish" : "Next"}</Text>
          <Ionicons name={isLast ? "checkmark" : "arrow-forward"} size={18} color={Colors.white} />
        </Bouncy>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Completion card
  doneCard: { alignItems: "center", gap: 10, borderRadius: 32, borderWidth: 1, borderColor: "#ECE7DD", backgroundColor: "#FFFFFF", padding: 24 },
  doneTitle: { fontFamily: Theme.fontFamily.bold, fontSize: 26, color: INK, textAlign: "center", marginTop: 8 },
  senseRow: { flexDirection: "row", justifyContent: "center", gap: 8, marginVertical: 16 },
  senseDot: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  senseTick: { position: "absolute", right: -2, bottom: -2, width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: INK },
  doneBtn: { flexGrow: 0, flexShrink: 0, flexBasis: "auto", alignSelf: "stretch" },

  // Step view
  stage: { borderRadius: 32, padding: 20, gap: 16 },
  topRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  progressRow: { flex: 1, flexDirection: "row", gap: 6 },
  progressBar: { flex: 1, height: 6, borderRadius: 3, backgroundColor: "#FFFFFF" },
  progressOn: { backgroundColor: INK },
  closeBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  stepContent: { alignItems: "center", paddingVertical: 12 },
  halo: { width: 176, height: 176, borderRadius: 88, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.5)", marginBottom: 20 },
  iconCircle: { width: 128, height: 128, borderRadius: 64, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF" },
  stepTitle: { fontFamily: Theme.fontFamily.bold, fontSize: 24, color: INK, textAlign: "center", marginBottom: 8 },
  stepPrompt: { fontFamily: Theme.fontFamily.medium, fontSize: 14, lineHeight: 20, color: "#5B544E", textAlign: "center", paddingHorizontal: 8 },
  countRow: { flexDirection: "row", justifyContent: "center", gap: 10, marginTop: 24 },
  countDot: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF" },
  countDotOn: { backgroundColor: INK },
  countText: { fontFamily: Theme.fontFamily.bold, fontSize: 15, color: INK },
  navRow: { flexDirection: "row", gap: 10 },
  prevBtn: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: INK, backgroundColor: "#FFFFFF" },
  nextBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 52, borderRadius: 26, backgroundColor: INK },
  nextBtnText: { fontFamily: Theme.fontFamily.bold, fontSize: 15, color: Colors.white },

  footerTip: { fontSize: 12, fontFamily: Theme.fontFamily.regular, color: "#736B66", textAlign: "center", marginVertical: 10 },

  // Overview Mode (Contextual CBT)
  overviewContainer: {
    paddingVertical: 10,
    gap: 10,
  },
  overviewMainTitle: {
    fontSize: 17,
    fontFamily: Theme.fontFamily.bold,
    marginBottom: 2,
  },
  overviewSubtitle: {
    fontSize: 13,
    fontFamily: Theme.fontFamily.regular,
    color: "#5F4A3C",
    marginBottom: 8,
  },
  overviewStepList: {
    gap: 10,
  },
  overviewStepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FBF9F8",
    padding: 10,
    borderRadius: Theme.borderRadius.md,
    borderWidth: 1,
    borderColor: "#E8E1DD",
  },
  overviewIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  overviewStepTextWrapper: {
    flex: 1,
  },
  overviewStepText: {
    fontSize: 14,
    fontFamily: Theme.fontFamily.bold,
    color: "#3B2416", // High contrast
  },
  primaryActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    borderRadius: 24,
    minHeight: 48,
  },
  primaryActionBtnText: {
    fontSize: 15,
    fontFamily: Theme.fontFamily.bold,
    color: Colors.white,
  },
});
