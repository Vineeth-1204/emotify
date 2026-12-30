import React from "react";
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { useAppAuth } from "@/utils/auth";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useLanguage } from "@/context/LanguageContext";
import { Theme } from "@/constants/Theme";
import { Ionicons } from "@expo/vector-icons";
import { Face, SEGMENTS } from "@/components/ui/MoodDial";
import { getLocalDateString } from "@/utils/date";
import Svg, { Circle, Path } from "react-native-svg";
import { EmotyAvatar } from "@/components/avatar/EmotyAvatar";
import { useAvatar } from "@/context/AvatarContext";
import { useSystemBarShade } from "@/components/ui/useSystemBarShade";

const INK = "#33302D";
const NIGHT = "#453C72";

/** The same faces and colours as the Home mood dial. */
function moodOf(mood: string | null | undefined) {
  const id = ({ good: "good", happy: "good", calm: "calm", relaxed: "calm", low: "low", sad: "low", heavy: "heavy", worried: "heavy" } as Record<string, string>)[mood?.toLowerCase() ?? ""];
  // Other check-in words still count as a day, so they get the dial's resting face
  return SEGMENTS.find((s) => s.id === id) ?? { id: mood, soft: "#D5ECC6", mouth: "M14 27h12" };
}

export default function InsightsScreen() {
  const bars = useSystemBarShade();
  const { user } = useAppAuth();
  const { t } = useLanguage();
  const { avatarGender } = useAvatar();

  const stats = useQuery(
    api.insights.getDailyStats,
    user?.id ? { userId: user.id, referenceDate: getLocalDateString() } : "skip"
  );

  if (stats === undefined || stats === null) {
    return (
      <View style={[styles.container, styles.loading]}>
        <ActivityIndicator size="large" color={INK} />
      </View>
    );
  }

  // Strict 7-calendar-day daily mood history
  const week: any[] = Array.isArray(stats.recentDailyMood) ? stats.recentDailyMood : [];

  const checkedDays = week.filter((d) => d?.hasCheckin).length;

  const relax = stats.mindfulRelaxation;
  const minutes = relax?.totalMinutes ?? stats.jpmrMinutes ?? 0;
  const sessions = relax?.totalSessions ?? stats.jpmrSessions ?? 0;
  const practices = [
    { label: "Breathing", icon: "leaf" as const, count: relax?.breakdown?.breathing?.sessionsCompleted ?? 0 },
    { label: "Grounding", icon: "hand-left" as const, count: relax?.breakdown?.grounding?.sessionsCompleted ?? 0 },
    { label: "JPMR", icon: "body" as const, count: relax?.breakdown?.jpmr?.sessionsCompleted ?? stats.jpmrSessions ?? 0 },
  ];

  return (
    <>
    <ScrollView onScroll={bars.onScroll} scrollEventThrottle={16} style={styles.container} contentContainerStyle={styles.content} bounces={false} overScrollMode="never" showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <NightSky lit={week.map((d) => Boolean(d?.hasCheckin))} />
        <Text style={[styles.title, styles.onNight]} accessibilityRole="header">{t("insights.title")}</Text>
        <View style={styles.buddyRow}>
          <Animated.View entering={ZoomIn.springify()} style={styles.buddy}>
            <EmotyAvatar gender={avatarGender} state="happy" size={64} interactive={false} />
          </Animated.View>
          <View style={styles.bubble}>
            <Text style={styles.bubbleText}>
              {checkedDays ? `You checked in on ${checkedDays} of the last 7 days.` : "Check in on Home to fill your week."}
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.sheet} />

      <View style={[styles.card, styles.moodCard]}>
        <Text style={styles.cardTitle}>{t("insights.moodTrendTitle")}</Text>
        <View style={styles.week}>
          {week.map((day, i) => {
            const mood = day?.hasCheckin ? moodOf(day.mood) : undefined;
            const isToday = i === week.length - 1;
            return (
              <View key={day?.dateStr ?? i} style={styles.day} accessible accessibilityLabel={`${day?.label ?? ""}: ${mood?.id ?? "no check-in"}`}>
                <Animated.View entering={ZoomIn.delay(i * 60).springify()} style={[styles.face, !mood && styles.faceEmpty]}>
                  {mood && <Face size={36} mouth={mood.mouth} fill={mood.soft} />}
                </Animated.View>
                <Text style={[styles.dayLabel, isToday && styles.today]}>{day?.label ?? "—"}</Text>
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.grid}>
        <Stat tint="#FCE9AE" icon="sparkles" value={stats.totalCalmPoints ?? 0} label={t("insights.calmPoints")} />
        <Stat tint="#D9EFCB" icon="trophy" value={stats.completedGoalsCount ?? 0} label={t("insights.goalsMet")} />
        <Stat tint="#FDE1D2" icon="chatbubble" value={stats.totalCheckins ?? 0} label={t("insights.checkins")} />
        <Stat tint="#ECEAF8" icon="bulb" value={stats.reframesCount ?? 0} label={t("insights.reframes")} />
      </View>

      <View style={[styles.card, styles.blue]}>
        <View style={styles.relaxHead}>
          <Text style={styles.cardTitle}>{t("insights.relaxation")}</Text>
          <Text style={styles.relaxTotal}>{minutes} min, {sessions} {sessions === 1 ? "session" : "sessions"}</Text>
        </View>
        <View style={styles.practices}>
          {practices.map((p) => (
            <View key={p.label} style={styles.practice} accessible accessibilityLabel={`${p.label}: ${p.count}`}>
              <Ionicons name={p.icon} size={18} color="#3D7A91" />
              <Text style={styles.practiceValue}>{p.count}</Text>
              <Text style={styles.practiceLabel}>{p.label}</Text>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
    {bars.shade(NIGHT, "#FDFBF6")}
    </>
  );
}

// Seven fixed places in the sky, oldest day first
const STARS = [[214, 84], [238, 56], [262, 92], [286, 64], [304, 98], [380, 104], [390, 30]];

/** Night sky behind the header: one star per day of the week, lit and joined up for each check-in. */
function NightSky({ lit }: { lit: boolean[] }) {
  const joined = STARS.filter((_, i) => lit[i]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden>
      <Svg width="100%" height="100%" viewBox="0 0 400 220" preserveAspectRatio="xMidYMax slice">
        <Circle cx={342} cy={60} r={30} fill="#FCE9AE" />
        <Circle cx={330} cy={51} r={27} fill={NIGHT} />
        {joined.length > 1 && <Path d={`M${joined.join(" L")}`} stroke="#FCE9AE" strokeOpacity={0.55} strokeWidth={1.2} fill="none" />}
        {STARS.map(([x, y], i) => (
          <Path key={i} d={`M${x} ${y - 8}Q${x} ${y} ${x + 8} ${y}Q${x} ${y} ${x} ${y + 8}Q${x} ${y} ${x - 8} ${y}Q${x} ${y} ${x} ${y - 8}Z`} fill={lit[i] ? "#FCE9AE" : "#FFFFFF"} opacity={lit[i] ? 1 : 0.3} />
        ))}
        <Path d="M0 176C70 146 130 190 210 176S330 150 400 172V220H0Z" fill="#5A5089" />
      </Svg>
    </View>
  );
}

function Stat({ tint, icon, value, label }: { tint: string; icon: keyof typeof Ionicons.glyphMap; value: number; label: string }) {
  return (
    <View style={[styles.stat, { backgroundColor: tint }]} accessible accessibilityLabel={`${label}: ${value}`}>
      <View style={styles.statArt} />
      <View style={styles.statIcon}>
        <Ionicons name={icon} size={18} color={INK} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const card = { borderRadius: 26, borderCurve: "continuous" as const };

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FDFBF6" },
  loading: { justifyContent: "center", alignItems: "center" },
  content: { paddingHorizontal: 20, paddingBottom: 100, gap: 12 },
  header: { marginHorizontal: -20, paddingHorizontal: 20, paddingTop: 52, paddingBottom: 44, backgroundColor: NIGHT, overflow: "hidden" },
  // Rounded page sheet over the header art, as on Home
  sheet: { height: 28, marginTop: -40, marginHorizontal: -20, backgroundColor: "#FDFBF6", borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  buddyRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14 },
  buddy: { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF" },
  bubble: { flex: 1, padding: 14, borderRadius: 22, backgroundColor: "#FFFFFF" },
  bubbleText: { fontFamily: Theme.fontFamily.medium, fontSize: 14, color: INK },
  title: { fontFamily: Theme.fontFamily.bold, fontSize: 28, color: INK,  },
  onNight: { color: "#FFFFFF" },
  card: { ...card, padding: 18 },
  moodCard: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#ECE7DD" },
  blue: { backgroundColor: "#E3F0F6" },
  cardTitle: { fontFamily: Theme.fontFamily.bold, fontSize: 16, color: INK },
  week: { flexDirection: "row", justifyContent: "space-between", marginTop: 16 },
  day: { alignItems: "center", gap: 6 },
  face: { width: 36, height: 36 },
  faceEmpty: { borderRadius: 18, borderWidth: 1.5, borderStyle: "dashed", borderColor: "#CFC6BA", backgroundColor: "#F6F2EC" },
  dayLabel: { fontFamily: Theme.fontFamily.medium, fontSize: 11, color: "#6B655F" },
  today: { fontFamily: Theme.fontFamily.bold, color: INK },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
  stat: { ...card, width: "48%", padding: 16, overflow: "hidden" },
  statArt: { position: "absolute", top: -28, right: -28, width: 96, height: 96, borderRadius: 48, backgroundColor: "rgba(255,255,255,0.5)" },
  statIcon: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF" },
  statValue: { fontFamily: Theme.fontFamily.bold, fontSize: 28, color: INK, marginTop: 8 },
  statLabel: { fontFamily: Theme.fontFamily.medium, fontSize: 13, color: "#5B544E" },
  relaxHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  relaxTotal: { fontFamily: Theme.fontFamily.medium, fontSize: 13, color: "#5B544E" },
  practices: { flexDirection: "row", gap: 8, marginTop: 14 },
  practice: { flex: 1, alignItems: "center", paddingVertical: 12, borderRadius: 18, backgroundColor: "#FFFFFF" },
  practiceValue: { fontFamily: Theme.fontFamily.bold, fontSize: 18, color: INK, marginTop: 4 },
  practiceLabel: { fontFamily: Theme.fontFamily.medium, fontSize: 11, color: "#6B655F" },
});
