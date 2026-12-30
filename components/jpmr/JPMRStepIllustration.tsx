import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Animated,
  AccessibilityInfo,
} from "react-native";
import Svg, {
  Path,
  Circle,
  Rect,
  G,
  Defs,
  LinearGradient,
  Stop,
} from "react-native-svg";
import { JPMRStep } from "./types";
import { Theme } from "@/constants/Theme";

interface JPMRStepIllustrationProps {
  step: JPMRStep;
  isTensing: boolean;
  style?: any;
}

export const JPMRStepIllustration: React.FC<JPMRStepIllustrationProps> = ({
  step,
  isTensing,
  style,
}) => {
  const [reduceMotion, setReduceMotion] = useState(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Check reduced motion accessibility
  useEffect(() => {
    let isMounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (isMounted) setReduceMotion(enabled);
      })
      .catch(() => {});

    const listener = AccessibilityInfo.addEventListener?.(
      "reduceMotionChanged",
      (enabled) => {
        if (isMounted) setReduceMotion(enabled);
      }
    );

    return () => {
      isMounted = false;
      listener?.remove?.();
    };
  }, []);

  // Pulse animation for target muscle group (disabled when reduceMotion is enabled)
  useEffect(() => {
    if (reduceMotion) {
      pulseAnim.setValue(1);
      return;
    }

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: isTensing ? 1.15 : 1.08,
          duration: isTensing ? 800 : 1200,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: isTensing ? 800 : 1200,
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();

    return () => {
      animation.stop();
    };
  }, [reduceMotion, isTensing, step.focusArea]);

  const activeColor = isTensing ? "#EE7B5B" : "#4E9A6B";
  const baseSilhouetteColor = "#E6E0D5";

  // Anatomical SVG rendering for the 15 focus areas
  const renderAnatomySvg = () => {
    const isTarget = (areas: string[]) => areas.includes(step.focusArea);

    const headColor = isTarget(["face_jaw", "intro", "full_body"])
      ? activeColor
      : baseSilhouetteColor;

    const neckColor = isTarget(["neck", "intro", "full_body"])
      ? activeColor
      : baseSilhouetteColor;

    const shouldersColor = isTarget(["shoulders", "intro", "full_body"])
      ? activeColor
      : baseSilhouetteColor;

    const chestColor = isTarget(["chest", "intro", "full_body"])
      ? activeColor
      : baseSilhouetteColor;

    const stomachColor = isTarget(["stomach", "intro", "full_body"])
      ? activeColor
      : baseSilhouetteColor;

    const backColor = isTarget(["back", "intro", "full_body"])
      ? activeColor
      : baseSilhouetteColor;

    const upperArmsColor = isTarget(["upper_arms", "intro", "full_body"])
      ? activeColor
      : baseSilhouetteColor;

    const forearmsColor = isTarget(["forearms", "intro", "full_body"])
      ? activeColor
      : baseSilhouetteColor;

    const handsColor = isTarget(["hands", "intro", "full_body"])
      ? activeColor
      : baseSilhouetteColor;

    const thighsColor = isTarget(["thighs", "intro", "full_body"])
      ? activeColor
      : baseSilhouetteColor;

    const calvesColor = isTarget(["calves", "intro", "full_body"])
      ? activeColor
      : baseSilhouetteColor;

    const feetColor = isTarget(["feet", "intro", "full_body"])
      ? activeColor
      : baseSilhouetteColor;

    return (
      <Svg width={110} height={150} viewBox="0 0 110 150">
        <Defs>
          <LinearGradient id="jpmrAura" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={activeColor} stopOpacity={0.25} />
            <Stop offset="100%" stopColor={activeColor} stopOpacity={0.0} />
          </LinearGradient>
        </Defs>

        {/* Ambient aura when reflection or full body */}
        {(step.focusArea === "reflection" || step.focusArea === "full_body" || step.focusArea === "intro") && (
          <Circle cx={55} cy={75} r={50} fill="url(#jpmrAura)" />
        )}

        <G>
          {/* Head & Face */}
          <Circle
            cx={55}
            cy={22}
            r={13}
            fill={headColor}
            stroke={isTarget(["face_jaw"]) ? activeColor : "#E6E0D5"}
            strokeWidth={isTarget(["face_jaw"]) ? 2.5 : 1}
          />

          {/* Neck */}
          <Rect
            x={52}
            y={35}
            width={6}
            height={8}
            rx={2}
            fill={neckColor}
          />

          {/* Shoulders / Trapezius */}
          <Path
            d="M34 45 C42 41 68 41 76 45 L74 53 L36 53 Z"
            fill={shouldersColor}
            stroke={isTarget(["shoulders"]) ? activeColor : "none"}
            strokeWidth={isTarget(["shoulders"]) ? 2 : 0}
          />

          {/* Chest & Torso */}
          <Rect
            x={39}
            y={52}
            width={32}
            height={20}
            rx={4}
            fill={chestColor}
            stroke={isTarget(["chest"]) ? activeColor : "none"}
            strokeWidth={isTarget(["chest"]) ? 2 : 0}
          />

          {/* Stomach & Abdomen */}
          <Rect
            x={41}
            y={71}
            width={28}
            height={16}
            rx={3}
            fill={stomachColor}
            stroke={isTarget(["stomach", "back"]) ? activeColor : "none"}
            strokeWidth={isTarget(["stomach", "back"]) ? 2 : 0}
          />

          {/* Upper Arms */}
          <Rect
            x={26}
            y={48}
            width={9}
            height={18}
            rx={4}
            fill={upperArmsColor}
          />
          <Rect
            x={75}
            y={48}
            width={9}
            height={18}
            rx={4}
            fill={upperArmsColor}
          />

          {/* Forearms */}
          <Rect
            x={24}
            y={68}
            width={8}
            height={18}
            rx={3}
            fill={forearmsColor}
          />
          <Rect
            x={78}
            y={68}
            width={8}
            height={18}
            rx={3}
            fill={forearmsColor}
          />

          {/* Hands & Fists */}
          <Circle
            cx={28}
            cy={90}
            r={6}
            fill={handsColor}
            stroke={isTarget(["hands"]) ? activeColor : "none"}
            strokeWidth={isTarget(["hands"]) ? 2 : 0}
          />
          <Circle
            cx={82}
            cy={90}
            r={6}
            fill={handsColor}
            stroke={isTarget(["hands"]) ? activeColor : "none"}
            strokeWidth={isTarget(["hands"]) ? 2 : 0}
          />

          {/* Thighs */}
          <Rect
            x={42}
            y={89}
            width={11}
            height={24}
            rx={4}
            fill={thighsColor}
          />
          <Rect
            x={57}
            y={89}
            width={11}
            height={24}
            rx={4}
            fill={thighsColor}
          />

          {/* Calves */}
          <Rect
            x={43}
            y={115}
            width={9}
            height={20}
            rx={3}
            fill={calvesColor}
          />
          <Rect
            x={58}
            y={115}
            width={9}
            height={20}
            rx={3}
            fill={calvesColor}
          />

          {/* Feet */}
          <Rect
            x={39}
            y={136}
            width={14}
            height={6}
            rx={2}
            fill={feetColor}
            stroke={isTarget(["feet"]) ? activeColor : "none"}
            strokeWidth={isTarget(["feet"]) ? 1.5 : 0}
          />
          <Rect
            x={57}
            y={136}
            width={14}
            height={6}
            rx={2}
            fill={feetColor}
            stroke={isTarget(["feet"]) ? activeColor : "none"}
            strokeWidth={isTarget(["feet"]) ? 1.5 : 0}
          />
        </G>
      </Svg>
    );
  };

  const a11yText = `Demonstration illustration for ${step.title}. Currently ${
    isTensing ? "tensing" : "releasing"
  } ${step.muscleGroup}. Action: ${step.actionPrompt}`;

  return (
    <View
      style={[styles.container, { backgroundColor: isTensing ? "#FDE1D2" : "#D9EFCB" }, style]}
      accessible={true}
      accessibilityRole="image"
      accessibilityLabel={a11yText}
      accessibilityHint="Demonstrates the muscle group and action for this relaxation step"
    >
      <View style={styles.halo}>
        {/* Anatomical Silhouette with Pulse */}
        <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>{renderAnatomySvg()}</Animated.View>
      </View>
      <Text style={styles.muscleTitle}>{step.muscleGroup}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { width: "100%", alignItems: "center", gap: 12, borderRadius: 32, paddingVertical: 20 },
  halo: { width: 190, height: 190, borderRadius: 95, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF" },
  muscleTitle: { fontFamily: Theme.fontFamily.bold, fontSize: 18, color: "#33302D", textAlign: "center" },
});
