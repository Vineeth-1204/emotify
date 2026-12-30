import React, { useState, useEffect, useRef } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Alert, Dimensions, Animated, ScrollView, } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { CHECKIN_POST_SESSION_HREF, isCheckinReturn } from "@/common/checkinReturn";
import { useAppAuth } from "@/utils/auth";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Colors } from "@/constants/Colors";
import { Theme } from "@/constants/Theme";
import { Button } from "@/components/ui/Button";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { speakCalm, stopCalm } from "@/utils/calmVoice";
import { useCalmMusic } from "@/utils/useCalmMusic";
import { JPMR_VOICE } from "@/components/jpmr/voiceClips";
import * as SecureStore from "expo-secure-store";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAvatar } from "@/context/AvatarContext";
import { EmotyAvatar } from "@/components/avatar/EmotyAvatar";
import { CalmPointToken } from "@/components/svg/system";
import { JPMR_STEPS, JPMRStep, JPMRMediaViewer, PlayState } from "@/components/jpmr";
import { ElasticNumber } from "@/components/ui/ElasticNumber";
import { initialWindowMetrics } from "react-native-safe-area-context";
import { PopupModal, Sheet } from "@/components/ui/PopupModal";

const { width } = Dimensions.get('window');

const getIntensityLabel = (value: number) => {
  if (value <= 2) return { text: "Minimal", desc: "Barely noticeable, very mild physical or emotional presence.", color: '#10B981' };
  if (value <= 4) return { text: "Mild", desc: "Noticeable but easily managed and does not disrupt activities.", color: '#3B82F6' };
  if (value <= 6) return { text: "Moderate", desc: "Quite noticeable, distracting, but you can still function.", color: '#F59E0B' };
  if (value <= 8) return { text: "Severe", desc: "Strong distress, hard to ignore, significantly impacts focus.", color: '#EA580C' };
  return { text: "Extreme", desc: "Overwhelming distress, demands complete attention and intervention.", color: '#EF4444' };
};

interface IntensitySelectorProps {
  value: number;
  onChange: (val: number) => void;
  activeColor?: string;
}

function IntensitySelector({ value, onChange, activeColor }: IntensitySelectorProps) {
  const level = getIntensityLabel(value);

  const handleDecrement = () => {
    if (value > 0) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
      onChange(value - 1);
    }
  };

  const handleIncrement = () => {
    if (value < 10) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
      onChange(value + 1);
    }
  };

  const handleSelect = (n: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => { });
    onChange(n);
  };

  const renderCircle = (n: number) => {
    const isSelected = value === n;
    const numLevel = getIntensityLabel(n || 1);
    return (
      <TouchableOpacity
        key={n}
        onPress={() => handleSelect(n)}
        style={[
          styles.gridCircle,
          isSelected
            ? {
              backgroundColor: numLevel.color,
              borderColor: numLevel.color,
              shadowColor: numLevel.color,
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.3,
              shadowRadius: 6,
              elevation: 4
            }
            : styles.gridCircleUnselected
        ]}
      >
        <Text
          style={[
            styles.gridCircleText,
            { color: isSelected ? Colors.white : Colors.textSecondary }
          ]}
        >
          {n}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.selectorContainer}>
      <View style={styles.stepperRow}>
        <TouchableOpacity
          onPress={handleDecrement}
          style={[styles.stepperBtn, value === 0 && styles.stepperBtnDisabled]}
          disabled={value === 0}
        >
          <Ionicons name="remove" size={24} color={value === 0 ? Colors.textMuted : (activeColor || Colors.primary)} />
        </TouchableOpacity>

        <View style={styles.valueDisplay}>
          <ElasticNumber value={value} style={[styles.intensityNum, { color: level.color }]} />
          <View style={[styles.badgeContainer, { backgroundColor: `${level.color}26` }]}>
            <Text style={styles.badgeText}>{level.text}</Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={handleIncrement}
          style={[styles.stepperBtn, value === 10 && styles.stepperBtnDisabled]}
          disabled={value === 10}
        >
          <Ionicons name="add" size={24} color={value === 10 ? Colors.textMuted : (activeColor || Colors.primary)} />
        </TouchableOpacity>
      </View>

      <View style={styles.descCard}>
        <Text style={styles.intensityDesc}>{level.desc}</Text>
      </View>

      <View style={styles.intensityGrid}>
        <View style={styles.gridRow}>
          {[0, 1, 2, 3, 4, 5].map((n) => renderCircle(n))}
        </View>
        <View style={styles.gridRow}>
          {[6, 7, 8, 9, 10].map((n) => renderCircle(n))}
        </View>
      </View>
    </View>
  );
}




export default function JPMRScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    sourceType?: string;
    attemptId?: string;
    triageId?: string;
    returnTo?: string;
  }>();
  // Opened by the guided check-in: finish by handing back to its "How do you feel now?" step
  const returnToCheckin = isCheckinReturn(params.returnTo);
  const { user } = useAppAuth();
  const { setAvatarState } = useAvatar();

  const [step, setStep] = useState(1);
  const [preIntensity, setPreIntensity] = useState(5);
  const [postIntensity, setPostIntensity] = useState(5);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [improvement, setImprovement] = useState(0);

  // Provenance context (defaulting to self_initiated unless passed via params/session)
  const [sessionProvenance, setSessionProvenance] = useState<{
    sourceType?: string;
    attemptId?: string;
    triageId?: string;
  }>({
    sourceType: params.sourceType || "self_initiated",
    attemptId: params.attemptId,
    triageId: params.triageId,
  });

  useEffect(() => {
    if (params.sourceType || params.attemptId || params.triageId) {
      setSessionProvenance({
        sourceType: params.sourceType || "self_initiated",
        attemptId: params.attemptId,
        triageId: params.triageId,
      });
    }
  }, [params.sourceType, params.attemptId, params.triageId]);

  // Guided Session States
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [playState, setPlayState] = useState<PlayState>('SPEAK_TENSE');
  const [countdown, setCountdown] = useState(5);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [waitingForProceed, setWaitingForProceed] = useState(false);

  const insets = useSafeAreaInsets();
  const jpmrVideosFromConvex = useQuery(api.jpmrVideos.getJpmrVideos);

  const currentStepData = JPMR_STEPS[activeStep];
  const videoUri = (jpmrVideosFromConvex && jpmrVideosFromConvex[activeStep])
    ? jpmrVideosFromConvex[activeStep]
    : null;

  // An unfinished session found on this phone, offered in the pop-up at the bottom of the screen
  const [saved, setSaved] = useState<any>(null);
  const [resumeOpen, setResumeOpen] = useState(false);

  const startFresh = async () => {
    setResumeOpen(false);
    if (user) await SecureStore.deleteItemAsync(`jpmr_in_progress_${user.id}`).catch(() => { });
  };

  const resume = () => {
    setResumeOpen(false);
    setPreIntensity(saved.preIntensity ?? 5);
    setElapsedTime(saved.elapsedTime ?? 0);
    setStartedAt(saved.startedAt ?? Date.now());
    setActiveStep(saved.activeStep ?? 0);
    if (saved.sourceType || saved.attemptId || saved.triageId) {
      setSessionProvenance({
        sourceType: saved.sourceType || "self_initiated",
        attemptId: saved.attemptId,
        triageId: saved.triageId,
      });
    }
    setStep(2);
    setPlayState('SPEAK_TENSE');
    setWaitingForProceed(false);
    setIsPlaying(true);
  };

  // Load saved session if exists
  useEffect(() => {
    const checkSavedSession = async () => {
      if (!user) return;
      try {
        const saved = await SecureStore.getItemAsync(`jpmr_in_progress_${user.id}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          setSaved(parsed);
          setResumeOpen(true);
        }
      } catch (e) {
        console.error("Error loading saved session", e);
      }
    };

    checkSavedSession();
  }, [user]);

  // Save session progress helper
  const saveProgress = async (stepIdx: number, preVal: number, elapsed: number, startVal: number) => {
    if (!user) return;
    try {
      const data = {
        activeStep: stepIdx,
        preIntensity: preVal,
        elapsedTime: elapsed,
        startedAt: startVal,
        sourceType: sessionProvenance.sourceType,
        attemptId: sessionProvenance.attemptId,
        triageId: sessionProvenance.triageId,
      };
      await SecureStore.setItemAsync(`jpmr_in_progress_${user.id}`, JSON.stringify(data));
    } catch (e) {
      console.error("Error saving JPMR progress", e);
    }
  };

  useEffect(() => {
    if (step === 2 && user && startedAt > 0) {
      saveProgress(activeStep, preIntensity, elapsedTime, startedAt);
    }
  }, [activeStep, preIntensity, step, user]);

  const createLog = useMutation(api.jpmrLogs.create);

  // Music keeps playing while waiting for the next step, not while paused
  const [musicOn, setMusicOn] = useState(true);
  useCalmMusic(musicOn && step === 2 && (isPlaying || waitingForProceed));

  // TTS cleanup on unmount
  useEffect(() => {
    return () => {
      stopCalm();
    };
  }, []);

  // Overall session timer
  useEffect(() => {
    let interval: any;
    if (isPlaying && step === 2) {
      interval = setInterval(() => {
        setElapsedTime((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isPlaying, step]);

  // Session state sequencer
  useEffect(() => {
    let timer: any;

    if (!isPlaying || step !== 2) {
      stopCalm();
      return;
    }

    const currentStepData = JPMR_STEPS[activeStep];
    if (!currentStepData) return;

    if (playState === 'SPEAK_TENSE') {
      speakCalm(currentStepData.tenseScript, () => setPlayState('TENSE_WAITING'), JPMR_VOICE[activeStep]?.tense);
    } else if (playState === 'TENSE_COUNTDOWN') {
      if (countdown > 0) {
        timer = setTimeout(() => {
          setCountdown(countdown - 1);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
        }, 1000);
      } else {
        setPlayState('SPEAK_RELEASE');
      }
    } else if (playState === 'SPEAK_RELEASE') {
      speakCalm(currentStepData.releaseScript, () => {
        setPlayState('RELEASE_COUNTDOWN');
        setCountdown(activeStep === 0 ? 6 : 8);
      }, JPMR_VOICE[activeStep]?.release);
    } else if (playState === 'RELEASE_COUNTDOWN') {
      if (countdown > 0) {
        timer = setTimeout(() => {
          setCountdown(countdown - 1);
        }, 1000);
      } else {
        if (activeStep < JPMR_STEPS.length - 1) {
          setIsPlaying(false);
          setWaitingForProceed(true);
        } else {
          setIsPlaying(false);
          stopCalm();
          setStep(3); // completion page
        }
      }
    }

    return () => {
      clearTimeout(timer);
    };
  }, [isPlaying, playState, activeStep, countdown, step]);

  const handleStartSession = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => { });
    setStartedAt(Date.now());
    setStep(2);
    setActiveStep(0);
    setPlayState('SPEAK_TENSE');
    setCountdown(5);
    setElapsedTime(0);
    setWaitingForProceed(false);
    setIsPlaying(true);
  };

  const handlePause = () => {
    setIsPlaying(false);
    stopCalm();
    if (user && startedAt > 0) {
      saveProgress(activeStep, preIntensity, elapsedTime, startedAt);
    }
  };

  const handleResume = () => {
    setIsPlaying(true);
  };

  const handleStartTensing = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => { });
    if (activeStep === 0 || activeStep === JPMR_STEPS.length - 1) {
      setPlayState('SPEAK_RELEASE');
    } else {
      setPlayState('TENSE_COUNTDOWN');
      setCountdown(5);
    }
  };

  const handleCirclePress = () => {
    if (playState === 'TENSE_WAITING') {
      handleStartTensing();
    } else if (waitingForProceed) {
      handleProceedToNextStep();
    }
  };

  // The session is waiting on a tap. A buzz, since eyes may well be closed.
  const yourTurn = playState === 'TENSE_WAITING' || waitingForProceed;
  useEffect(() => {
    if (step === 2 && yourTurn) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
  }, [step, yourTurn]);

  // In-app sheet rather than Alert, which shows nothing on web
  const [showQuit, setShowQuit] = useState(false);
  const wasPlaying = useRef(false);

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/(auth)/(tabs)/tools"));

  const handleBackPress = () => {
    if (step !== 2) return leave();
    wasPlaying.current = isPlaying;
    handlePause();
    setShowQuit(true);
  };

  const handleKeepGoing = () => {
    setShowQuit(false);
    if (wasPlaying.current) handleResume();
  };

  // handleBackPress has already paused and saved the progress
  const handleSaveAndExit = () => {
    setShowQuit(false);
    leave();
  };

  const handleQuit = () => {
    setShowQuit(false);
    setWaitingForProceed(false);
    if (user) {
      SecureStore.deleteItemAsync(`jpmr_in_progress_${user.id}`).catch(() => { });
    }
    leave();
  };

  const handlePreviousStep = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
    stopCalm();
    setActiveStep(activeStep - 1);
    setPlayState('SPEAK_TENSE');
    setCountdown(5);
    setWaitingForProceed(false);
    setIsPlaying(true);
  };

  const handleProceedToNextStep = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => { });
    const nextStep = activeStep + 1;
    setActiveStep(nextStep);
    setPlayState('SPEAK_TENSE');
    setCountdown(5);
    setWaitingForProceed(false);
    setIsPlaying(true);
  };

  const handleSavePostIntensity = async () => {
    if (!user) return;
    setIsSubmitting(true);
    try {
      await SecureStore.deleteItemAsync(`jpmr_in_progress_${user.id}`).catch(() => { });
      await createLog({
        userId: user.id,
        completed: true,
        durationSeconds: elapsedTime,
        preIntensity,
        postIntensity,
        startedAt,
        completedAt: Date.now(),
        sourceType: sessionProvenance.sourceType || "self_initiated",
        attemptId: sessionProvenance.attemptId ? (sessionProvenance.attemptId as any) : undefined,
        triageId: sessionProvenance.triageId ? (sessionProvenance.triageId as any) : undefined,
      });

      const diff = preIntensity - postIntensity;
      const percent = preIntensity > 0 ? Math.round((diff / preIntensity) * 100) : 0;
      setImprovement(percent);

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setStep(4);
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "Could not save relaxation session. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const progress = ((activeStep + 1) / JPMR_STEPS.length) * 100;

  const renderCircleContent = () => {
    if (waitingForProceed) {
      return (
        <View style={styles.circleContent}>
          <Ionicons name="arrow-forward" size={28} color="#33302D" />
          <Text style={styles.circleLabel}>Next</Text>
        </View>
      );
    }
    switch (playState) {
      case 'SPEAK_TENSE':
      case 'SPEAK_RELEASE':
        return (
          <View style={styles.circleContent}>
            <Ionicons name="volume-medium-outline" size={30} color="#33302D" />
            <Text style={styles.circleLabel}>Listen</Text>
          </View>
        );
      case 'TENSE_WAITING':
        return (
          <View style={styles.circleContent}>
            <Ionicons name="play" size={28} color="#33302D" />
            <Text style={styles.circleLabel}>Start</Text>
          </View>
        );
      case 'TENSE_COUNTDOWN':
        return (
          <View style={styles.circleContent}>
            <ElasticNumber value={countdown} style={styles.circleValue} />
            <Text style={styles.circleLabel}>Tense</Text>
          </View>
        );
      case 'RELEASE_COUNTDOWN':
        return (
          <View style={styles.circleContent}>
            <ElasticNumber value={countdown} style={styles.circleValue} />
            <Text style={styles.circleLabel}>Release</Text>
          </View>
        );
      default:
        return null;
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }, { paddingBottom: initialWindowMetrics?.insets.bottom ?? 0 }]}>
      <LinearGradient
        colors={['#F7F4F2', '#F7F4F2']}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.header}>
        <TouchableOpacity onPress={handleBackPress} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        {step === 2 && (
          <View style={styles.progressTrack} accessibilityLabel={`Step ${activeStep + 1} of ${JPMR_STEPS.length}`}>
            <View style={[styles.progressFill, { width: `${progress}%` }]} />
          </View>
        )}
        {step === 2 && (
          <TouchableOpacity
            onPress={() => setMusicOn(!musicOn)}
            style={[styles.backBtn, { marginLeft: "auto" }]}
            accessibilityRole="switch"
            accessibilityLabel="Background music"
            accessibilityState={{ checked: musicOn }}
          >
            <Ionicons name={musicOn ? "musical-notes" : "volume-mute"} size={22} color={Colors.text} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView key={step} bounces={false} overScrollMode="never"
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* STEP 1: Introduction Screen */}
        {step === 1 && (
          <View style={styles.stepContent}>
            <View style={styles.hero}>
              <View style={styles.heroBlob} />
              <EmotyAvatar state="breathing" size="md" />
              <Text style={styles.heroTitle} accessibilityRole="header">Muscle relaxation</Text>
              <Text style={styles.heroText}>Tense, then let go. One muscle group at a time.</Text>
              <View style={styles.factRow}>
                {([["time", "12 min"], ["body", "15 steps"], ["bed", "Sit or lie down"]] as const).map(([icon, label]) => (
                  <View key={label} style={styles.fact}>
                    <Ionicons name={icon} size={14} color="#33302D" />
                    <Text style={styles.factText}>{label}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.ratingCard}>
              <Text style={styles.ratingHeading}>How tense is your body?</Text>
              <IntensitySelector
                value={preIntensity}
                onChange={setPreIntensity}
                activeColor={Colors.primary}
              />
            </View>

            <Button
              title="Start session"
              onPress={handleStartSession}
              style={styles.actionBtn}
            />
          </View>
        )}

        {/* STEP 2: Guided Session Player */}
        {step === 2 && currentStepData && (
          <View style={styles.stepContent}>
            <Text style={styles.title}>{currentStepData.title}</Text>
            <Text style={styles.subtitle}>Step {activeStep + 1} of {JPMR_STEPS.length}</Text>

            <JPMRMediaViewer
              stepIndex={activeStep}
              stepData={currentStepData}
              playState={playState}
              videoUri={videoUri}
              isPlaying={isPlaying}
            />

            <TouchableOpacity
              activeOpacity={playState === 'TENSE_WAITING' || waitingForProceed ? 0.7 : 1}
              onPress={handleCirclePress}
              disabled={!(playState === 'TENSE_WAITING' || waitingForProceed)}
              style={styles.playerWrapper}
            >
              {renderCircleContent()}
            </TouchableOpacity>

            <Text style={styles.subtitleText}>
              {playState === 'SPEAK_TENSE' || playState === 'TENSE_WAITING' || playState === 'TENSE_COUNTDOWN'
                ? currentStepData.tenseScript
                : currentStepData.releaseScript}
            </Text>

            <Text style={styles.timerText}>{formatTime(elapsedTime)}</Text>

          </View>
        )}

        {/* STEP 3: Completion & Rating Screen */}
        {step === 3 && (
          <View style={styles.stepContent}>
            <Text style={styles.title}>Great — you've finished JPMR.</Text>
            <Text style={styles.subtitle}>How do you feel now?</Text>

            <View style={styles.ratingCard}>
              <IntensitySelector
                value={postIntensity}
                onChange={setPostIntensity}
                activeColor={Colors.primary}
              />
            </View>

            <Button
              title="Save & Continue"
              onPress={handleSavePostIntensity}
              loading={isSubmitting}
              style={styles.actionBtn}
            />
          </View>
        )}

        {/* STEP 4: Comparison & Dashboard Redirects */}
        {step === 4 && (
          <View style={styles.stepContent}>
            <Text style={styles.title}>Session Summary</Text>
            <View style={{ alignItems: "center", marginVertical: 12 }}>
              <EmotyAvatar state={improvement > 0 ? "celebrating" : "calm"} size="md" />
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginBottom: 8 }}>
              <CalmPointToken size={20} />
              <Text style={{ fontFamily: Theme.fontFamily.bold, color: Colors.primary, fontSize: 14 }}>+35 Calm Points Awarded</Text>
            </View>
            <Text style={styles.subtitle}>Every moment of relaxation strengthens your mind.</Text>

            <View style={styles.summaryResultCard}>
              <Text style={styles.resultPercentage}>{improvement > 0 ? `${improvement}%` : '0%'}</Text>
              <Text style={styles.resultLabel}>Tension Reduction</Text>

              <View style={styles.resultDetailRow}>
                <Text style={styles.resultVal}>{preIntensity} initial</Text>
                <Ionicons name="arrow-forward" size={16} color={Colors.textSecondary} />
                <Text style={styles.resultVal}>{postIntensity} post-relaxation</Text>
              </View>
            </View>

            {!returnToCheckin && (
              <Text style={styles.compareHeading}>Would you like to compare how your body feels now?</Text>
            )}

            <View style={styles.compareBtnContainer}>
              {returnToCheckin ? (
                <Button
                  title="Continue"
                  onPress={() => router.replace(CHECKIN_POST_SESSION_HREF as any)}
                  style={styles.actionBtn}
                />
              ) : (
                <Button
                  title="Compare Body Map"
                  onPress={() => router.replace({ pathname: "/(auth)/tools/emotion-map" }) as any}
                  style={styles.actionBtn}
                />
              )}
              <Button
                title="Back to Dashboard"
                onPress={() => router.replace("/(auth)/(tabs)") as any}
                variant="outline"
                style={styles.actionBtnOutline}
                textStyle={{ color: Colors.primary }}
              />
            </View>
          </View>
        )}
      </ScrollView>

      {/* Always in the same place, so there is nothing to hunt for mid-session */}
      {step === 2 && currentStepData && (
        <View style={styles.dock}>
          <Text style={[styles.hint, yourTurn && styles.hintTurn]} accessibilityLiveRegion="polite">
            {yourTurn ? 'Your turn. Tap the button.'
              : !isPlaying ? 'Paused'
              : playState === 'TENSE_COUNTDOWN' ? 'Hold it'
              : playState === 'RELEASE_COUNTDOWN' ? 'Let go'
              : 'Just listen. Nothing to tap.'}
          </Text>
            {playState === 'TENSE_WAITING' ? (
              <Button
                title={
                  activeStep === 0
                    ? "Start Breathing"
                    : activeStep === JPMR_STEPS.length - 1
                      ? "Start Reflection"
                      : "Start Tensing"
                }
                onPress={handleStartTensing}
                style={styles.actionBtn}
              />
            ) : waitingForProceed ? (
              <Button
                title={`Start ${JPMR_STEPS[activeStep + 1]?.title || 'Next'}`}
                onPress={handleProceedToNextStep}
                style={styles.actionBtn}
              />
            ) : (
              <View style={styles.controlRow}>
                {isPlaying ? (
                  <TouchableOpacity style={styles.controlBtn} onPress={handlePause}>
                    <Ionicons name="pause" size={28} color={Colors.white} />
                    <Text style={styles.controlBtnText}>Pause</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity style={styles.controlBtn} onPress={handleResume}>
                    <Ionicons name="play" size={28} color={Colors.white} />
                    <Text style={styles.controlBtnText}>Resume</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            <View style={styles.secondaryRow}>
              <TouchableOpacity
                onPress={handlePreviousStep}
                disabled={activeStep === 0}
                style={[styles.secondaryBtn, activeStep === 0 && styles.stepperBtnDisabled]}
                accessibilityRole="button"
              >
                <Ionicons name="arrow-back" size={18} color="#33302D" />
                <Text style={styles.secondaryText}>Previous step</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleBackPress} style={[styles.secondaryBtn, styles.quitBtn]} accessibilityRole="button">
                <Ionicons name="close" size={18} color="#B4432F" />
                <Text style={[styles.secondaryText, styles.quitText]}>Quit</Text>
              </TouchableOpacity>
            </View>
        </View>
      )}

      <PopupModal visible={resumeOpen} onRequestClose={() => setResumeOpen(false)}>
        <View style={styles.sheetOverlay}>
          <Sheet style={styles.sheet}>
            <Text style={styles.ratingHeading} accessibilityRole="header">Pick up where you left off?</Text>
            <Text style={styles.sheetNote}>
              {saved ? `Step ${saved.activeStep + 1}: ${JPMR_STEPS[saved.activeStep]?.title || 'Intro'}` : ''}
            </Text>
            <TouchableOpacity style={styles.sheetMain} onPress={resume} accessibilityRole="button">
              <Text style={styles.sheetMainText}>Resume</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.sheetBtn} onPress={startFresh} accessibilityRole="button">
              <Text style={styles.sheetBtnText}>Start fresh</Text>
            </TouchableOpacity>
          </Sheet>
        </View>
      </PopupModal>

      <PopupModal visible={showQuit} onRequestClose={handleKeepGoing}>
        <View style={styles.sheetOverlay}>
          <Sheet style={styles.sheet}>
            <Text style={styles.ratingHeading} accessibilityRole="header">Leave this session?</Text>
            <TouchableOpacity style={styles.sheetMain} onPress={handleKeepGoing} accessibilityRole="button">
              <Text style={styles.sheetMainText}>Keep going</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.sheetBtn} onPress={handleSaveAndExit} accessibilityRole="button">
              <Text style={styles.secondaryText}>Save and finish later</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.sheetBtn, styles.quitBtn]} onPress={handleQuit} accessibilityRole="button">
              <Text style={[styles.secondaryText, styles.quitText]}>Quit without saving</Text>
            </TouchableOpacity>
          </Sheet>
        </View>
      </PopupModal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    paddingHorizontal: Theme.spacing.lg,
    paddingTop: Theme.spacing.sm,
    paddingBottom: Theme.spacing.xs,
    width: '100%',
    zIndex: 10,
  },
  progressTrack: { flex: 1, alignSelf: 'center', height: 6, borderRadius: 3, marginHorizontal: 14, backgroundColor: '#E6E0D5', overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 3, backgroundColor: '#33302D' },
  secondaryRow: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 10 },
  secondaryBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 48, borderRadius: 24, borderWidth: 1.5, borderColor: '#33302D', backgroundColor: '#FFFFFF' },
  secondaryText: { fontFamily: Theme.fontFamily.bold, fontSize: 14, color: '#33302D' },
  quitBtn: { borderColor: '#B4432F' },
  quitText: { color: '#B4432F' },
  sheetOverlay: { flex: 1, justifyContent: 'flex-end', },
  sheet: { gap: 10, padding: 20, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: '#FDFBF6', paddingBottom: 8 + (initialWindowMetrics?.insets.bottom ?? 0) },
  sheetNote: { fontFamily: Theme.fontFamily.medium, fontSize: 14, color: '#6B655F', textAlign: 'center', marginTop: -6, marginBottom: 6 },
  sheetBtnText: { fontFamily: Theme.fontFamily.bold, fontSize: 15, color: '#33302D' },
  dock: { width: '100%', alignItems: 'center', gap: 8, paddingHorizontal: Theme.spacing.lg, paddingTop: 10, paddingBottom: 8, borderTopWidth: 1, borderColor: '#E6E0D5' },
  hint: { fontFamily: Theme.fontFamily.medium, fontSize: 14, color: '#6B655F', textAlign: 'center' },
  hintTurn: { fontFamily: Theme.fontFamily.bold, fontSize: 16, color: '#33302D' },
  sheetMain: { height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: '#33302D' },
  sheetMainText: { fontFamily: Theme.fontFamily.bold, fontSize: 15, color: '#FFFFFF' },
  sheetBtn: { height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#33302D', backgroundColor: '#FFFFFF' },
  backBtn: {
    alignSelf: 'flex-start',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
  },
  scrollView: {
    flex: 1,
    width: '100%',
  },
  scrollContent: {
    paddingHorizontal: Theme.spacing.lg,
    paddingBottom: Theme.spacing.xl + 40,
    alignItems: 'center',
  },
  videoContainer: {
    width: width - Theme.spacing.lg * 2,
    height: 190,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#000',
    borderWidth: 2,
    borderColor: '#33302D',
    marginBottom: Theme.spacing.lg,
    shadowColor: '#33302D',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6,
    position: 'relative',
  },
  videoPlayer: {
    width: '100%',
    height: '100%',
  },
  videoBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(16, 33, 31, 0.75)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  videoBadgeText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 9,
    color: '#FFF',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  title: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: Theme.fontSize.xl,
    color: Colors.text,
    textAlign: 'center',
    marginBottom: 4,
    paddingHorizontal: Theme.spacing.md,
  },
  subtitle: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: Theme.fontSize.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Theme.spacing.lg,
    paddingHorizontal: Theme.spacing.md,
  },
  hero: { width: '100%', alignItems: 'center', gap: 6, padding: 18, borderRadius: 32, backgroundColor: '#ECEAF8', overflow: 'hidden', marginBottom: 12 },
  heroBlob: { position: 'absolute', width: 200, height: 200, borderRadius: 100, top: -90, right: -60, backgroundColor: '#DFDBF4' },
  heroTitle: { fontFamily: Theme.fontFamily.bold, fontSize: 24, color: '#33302D', textAlign: 'center' },
  heroText: { fontFamily: Theme.fontFamily.medium, fontSize: 14, color: '#5B544E', textAlign: 'center' },
  factRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 6 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 16, backgroundColor: '#FFFFFF' },
  factText: { fontFamily: Theme.fontFamily.bold, fontSize: 12, color: '#33302D' },
  ratingCard: { backgroundColor: '#FFFFFF', borderRadius: 26, padding: 18, width: '100%', borderWidth: 1, borderColor: '#ECE7DD', marginBottom: 16 },
  ratingHeading: { fontFamily: Theme.fontFamily.bold, fontSize: 16, color: '#33302D', textAlign: 'center', marginBottom: 12 },
  actionBtn: {
    width: width - Theme.spacing.lg * 2,
    borderRadius: Theme.borderRadius.lg,
    height: 56,
  },
  actionBtnOutline: {
    width: width - Theme.spacing.lg * 2,
    borderRadius: Theme.borderRadius.lg,
    height: 56,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    backgroundColor: 'transparent',
  },
  playerWrapper: { width: 112, height: 112, borderRadius: 56, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#33302D', marginBottom: 16 },
  circleContentOverlay: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
  },
  circleContent: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  circleValue: { fontFamily: Theme.fontFamily.bold, fontSize: 40, lineHeight: 46, color: '#33302D', textAlign: 'center' },
  circleLabel: { fontFamily: Theme.fontFamily.bold, fontSize: 13, color: '#33302D' },
  timerText: { fontFamily: Theme.fontFamily.medium, fontSize: 12, color: '#6B655F', marginBottom: 16, fontVariant: ['tabular-nums'] },
  controlRow: {
    flexDirection: 'row',
    gap: Theme.spacing.md,
    width: width - Theme.spacing.lg * 2,
  },
  controlBtn: {
    flex: 1,
    height: 60,
    borderRadius: Theme.borderRadius.lg,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...Theme.shadows.tertiary,
  },
  controlBtnText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: Theme.fontSize.md,
    color: Colors.white,
  },
  summaryResultCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 24,
    padding: Theme.spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    width: width - Theme.spacing.lg * 2,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.7)',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
    marginBottom: Theme.spacing.xl,
  },
  resultPercentage: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: 54,
    color: Colors.primary,
  },
  resultLabel: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: Theme.fontSize.sm,
    color: Colors.textSecondary,
    marginBottom: Theme.spacing.md,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  resultDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  resultVal: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: Theme.fontSize.sm,
    color: Colors.text,
  },
  compareHeading: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: Theme.fontSize.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Theme.spacing.lg,
    paddingHorizontal: Theme.spacing.md,
  },
  compareBtnContainer: {
    gap: 12,
  },
  stepContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  selectorContainer: { alignItems: 'center', width: '100%' },
  stepperRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginBottom: 8 },
  stepperBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderColor: '#33302D' },
  stepperBtnDisabled: {
    opacity: 0.3,
  },
  valueDisplay: {
    alignItems: 'center',
    minWidth: 100,
  },
  intensityNum: { fontFamily: Theme.fontFamily.bold, fontSize: 52, lineHeight: 58 },
  intensityLabel: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: Theme.fontSize.md,
    marginTop: -4,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  badgeContainer: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 3 },
  badgeText: { fontFamily: Theme.fontFamily.bold, fontSize: 12, color: '#33302D' },
  descCard: { width: '100%', marginBottom: 14 },
  intensityDesc: {
    fontFamily: Theme.fontFamily.medium,
    fontSize: Theme.fontSize.sm - 1,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  intensityGrid: { width: '100%', gap: 8, alignItems: 'center' },
  gridRow: { flexDirection: 'row', gap: 8, justifyContent: 'center', width: '100%' },
  gridCircle: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  gridCircleUnselected: { backgroundColor: '#FFFFFF', borderColor: '#E6E0D5' },
  gridCircleText: {
    fontFamily: Theme.fontFamily.bold,
    fontSize: Theme.fontSize.md,
  },
  subtitleText: { fontFamily: Theme.fontFamily.medium, fontSize: 15, lineHeight: 22, color: '#5B544E', textAlign: 'center', paddingHorizontal: 8, marginBottom: 12 },
});
