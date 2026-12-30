import React, { useState, useMemo, useEffect } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Alert, Animated, Platform } from "react-native";
import { useRouter } from "expo-router";
import { usePaginatedQuery, useMutation, useQuery, useConvexAuth } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAppAuth } from "@/utils/auth";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColors } from "@/context/MoodThemeContext";
import { Calendar } from "react-native-calendars";
import { EmotyAvatar } from "@/components/avatar/EmotyAvatar";
import { CRISIS_RESOURCES } from "@/common/crisisResources";
import * as Crypto from "expo-crypto";
import { Theme } from "@/constants/Theme";
import { useSystemBarShade } from "@/components/ui/useSystemBarShade";
import { useAccount } from "@/utils/useAccount";
import { initialWindowMetrics } from "react-native-safe-area-context";
import { PopupModal, Sheet, SheetScroll } from "@/components/ui/PopupModal";

const HOURS = Array.from({ length: 12 }, (_, i) => (i + 1).toString().padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, i) => (i * 5).toString().padStart(2, '0'));
const PERIODS = ['AM', 'PM'];

const TimeScroller = ({ selectedTime, onTimeChange }: { selectedTime: string, onTimeChange: (val: string) => void }) => {
  const [, h = "10", m = "00", period = "AM"] = selectedTime.match(/^(\d+):(\d+) (AM|PM)$/) ?? [];

  // Shown as chosen, so it must be sent as chosen
  React.useEffect(() => {
    if (!selectedTime) onTimeChange(`${h}:${m} ${period}`);
  }, []);

  const chips = (options: string[], value: string, pick: (v: string) => void, name: string, style: any) => (
    <View style={styles.chipGrid}>
      {options.map((option) => {
        const on = option === value;
        return (
          <TouchableOpacity key={option} onPress={() => pick(option)} style={[styles.chip, style, on && styles.tabOn]} accessibilityRole="button" accessibilityLabel={`${name} ${option}`} accessibilityState={{ selected: on }}>
            <Text style={[styles.tabText, on && styles.tabTextOn]}>{option}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <View style={styles.timeBox}>
      <Text style={styles.timeValue}>{h}:{m} {period}</Text>
      {chips(PERIODS, period, (v) => onTimeChange(`${h}:${m} ${v}`), "", styles.chipHalf)}
      <Text style={styles.muted}>Hour</Text>
      {chips(HOURS, h, (v) => onTimeChange(`${v}:${m} ${period}`), "Hour", styles.chipSixth)}
      <Text style={styles.muted}>Minute</Text>
      {chips(MINUTES, m, (v) => onTimeChange(`${h}:${v} ${period}`), "Minute", styles.chipSixth)}
    </View>
  );
};

type TabStatus = "pending" | "waiting" | "accepted" | "rejected" | "completed" | "cancelled";

const INK = "#33302D";
const REQUEST_TINTS: Record<string, string> = { completed: "#D9EFCB", scheduled: "#E3F0F6", assigned: "#E3F0F6", dismissed: "#F3EFE9", cancelled: "#F3EFE9" };

const TAB_LABELS: Record<TabStatus, string> = {
  pending: "Requested",
  waiting: "New time",
  accepted: "Confirmed",
  rejected: "Declined",
  completed: "Completed",
  cancelled: "Cancelled",
};

export default function AppointmentsScreen() {
  const bars = useSystemBarShade();
  const router = useRouter();
  const colors = useThemeColors();
  const { user, isAuthenticated } = useAppAuth();
  const { isAuthenticated: isConvexAuthed } = useConvexAuth();
  const isReady = Boolean(isAuthenticated && isConvexAuthed && user?.id);
  const clerkId = user?.id || "";

  const dbUser = useAccount(isReady ? { clerkId } : "skip");

  // Pagination Query
  const {
    results: appointments,
    status: queryStatus,
    loadMore
  } = usePaginatedQuery(
    api.appointments.getTwoWayAppointmentsForPatientPaginated,
    { userId: clerkId },
    { initialNumItems: 20 }
  );

  const createAppointment = useMutation(api.appointments.createAppointmentRequest);
  const updateStatus = useMutation(api.appointments.updateAppointmentStatus);
  const requestReschedule = useMutation(api.appointments.requestReschedule);
  const completeAppointment = useMutation(api.appointments.completeAppointment);
  const deleteAppointment = useMutation(api.appointments.deleteAppointment);
  const cancelAppointment = useMutation(api.appointments.cancelAppointment);
  const myCounsellor = useQuery(api.counsellorAssignments.getMyCounsellor, isReady ? {} : "skip");
  // One idempotency key per request being written: a retry after a timeout returns the same request.
  const requestKeyRef = React.useRef<string | null>(null);

  // UI State
  const [activeTab, setActiveTab] = useState<TabStatus>("pending");
  const [selectedAppt, setSelectedAppt] = useState<any>(null);
  const [celebrating, setCelebrating] = useState(false);
  const scaleAnim = React.useRef(new Animated.Value(1)).current;

  // Modals
  const [showCreate, setShowCreate] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const [showReject, setShowReject] = useState(false);
  const [showReschedule, setShowReschedule] = useState(false);
  const [showComplete, setShowComplete] = useState(false);
  const [showAttendancePrompt, setShowAttendancePrompt] = useState(false);
  const [showCounsellorReqModal, setShowCounsellorReqModal] = useState(false);
  const [reqThought, setReqThought] = useState("");
  const [submittingReq, setSubmittingReq] = useState(false);

  const myCounsellorRequests = useQuery(api.counsellorRequests.getMyRequests);
  const createCounsellorRequest = useMutation(api.counsellorRequests.create);
  const myFollowUps = useQuery(api.followUps.getStudentFollowUps, {});
  const completeFollowUp = useMutation(api.followUps.markComplete);
  const [completingFollowUpId, setCompletingFollowUpId] = useState<string | null>(null);

  const handleStudentCompleteFollowUp = async (id: Id<"followUps">) => {
    setCompletingFollowUpId(id);
    try {
      await completeFollowUp({ id });
      Alert.alert("Success", "Care follow-up marked as completed.");
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to complete follow-up.");
    } finally {
      setCompletingFollowUpId(null);
    }
  };

  const handleRequestCounselor = async () => {
    if (!reqThought.trim()) {
      Alert.alert("Required", "Please describe what you would like to discuss.");
      return;
    }
    setSubmittingReq(true);
    try {
      const res = await createCounsellorRequest({
        thought_original: reqThought.trim(),
        sourceType: "self_initiated",
        returnOutcome: true,
      });
      setShowCounsellorReqModal(false);
      setReqThought("");

      const outcome = res as unknown as { deduplicated?: boolean; deliveryStatus?: string };

      if (outcome && typeof outcome === "object" && outcome.deduplicated) {
        Alert.alert(
          "Request Already Active",
          "You already have a pending counselor support request. Our care team has your details and will contact you shortly."
        );
      } else if (outcome && typeof outcome === "object" && outcome.deliveryStatus === "no_active_staff") {
        Alert.alert(
          "Request Received",
          `Your request has been recorded. Our counselors are currently offline. If you need immediate support, please call ${CRISIS_RESOURCES.helplineName} on ${CRISIS_RESOURCES.helplineNumber}.`
        );
      } else {
        Alert.alert("Request Sent", "Your counselor support request has been submitted and staff have been notified.");
      }
    } catch (err: any) {
      Alert.alert("Request Error", err.message || "Failed to submit request.");
    } finally {
      setSubmittingReq(false);
    }
  };

  // Form State - Create
  const [title, setTitle] = useState("");
  const [reason, setReason] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");

  // Form State - Reject
  const [rejectionReason, setRejectionReason] = useState("");

  // Form State - Reschedule
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTime, setRescheduleTime] = useState("");

  // Form State - Complete
  const [rating, setRating] = useState("5");
  const [feedback, setFeedback] = useState("");

  const filtered = useMemo(() => {
    if (!appointments) return [];
    // Older counsellor-scheduled sessions use "scheduled": they are confirmed appointments.
    return appointments.filter((a: any) => (a.status === "scheduled" ? "accepted" : a.status) === activeTab);
  }, [appointments, activeTab]);

  const handleDelete = async (appointmentId: Id<"appointments">) => {
    Alert.alert("Withdraw request", "Withdraw this appointment request? Your counsellor will be told it is no longer needed.", [
      { text: "Keep it", style: "cancel" },
      { text: "Withdraw", style: "destructive", onPress: async () => {
        try {
          await deleteAppointment({ appointmentId });
          setShowDetail(false);
        } catch (err: any) {
          Alert.alert("Error", err.message);
        }
      }}
    ]);
  };

  const handleCancelConfirmed = (appointmentId: Id<"appointments">) => {
    Alert.alert("Cancel appointment", "Cancel this appointment? Your counsellor will be told.", [
      { text: "Keep it", style: "cancel" },
      { text: "Cancel appointment", style: "destructive", onPress: async () => {
        try {
          await cancelAppointment({ appointmentId });
          setShowDetail(false);
        } catch (err: any) {
          Alert.alert("Error", err.message);
        }
      }}
    ]);
  };

  const handleCreate = async () => {
    if (!title || !reason || !selectedDate || !selectedTime) {
      Alert.alert("Error", "Please provide a title, date, time, and reason.");
      return;
    }
    if (!dbUser) return;
    if (!requestKeyRef.current) requestKeyRef.current = Crypto.randomUUID();
    try {
      await createAppointment({
        userId: dbUser._id,
        title,
        createdBy: "user",
        date: selectedDate,
        time: selectedTime,
        reason,
        requestKey: requestKeyRef.current,
      });
      requestKeyRef.current = null;
      setShowCreate(false);
      setTitle(""); setReason(""); setSelectedDate(""); setSelectedTime("");
    } catch (e: any) {
      Alert.alert("Error", e.message);
    }
  };

  const triggerCelebration = () => {
    setCelebrating(true);
    Animated.sequence([
      Animated.spring(scaleAnim, { toValue: 1.2, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true })
    ]).start(() => {
      setTimeout(() => {
        setCelebrating(false);
      }, 1500);
    });
  };

  const handleAccept = async () => {
    if (!selectedAppt) return;
    try {
      await updateStatus({ appointmentId: selectedAppt._id, status: "accepted" });
      setShowDetail(false);
      triggerCelebration();
    } catch (e: any) {
      Alert.alert("Error", e.message);
    }
  };

  const handleReject = async () => {
    if (!rejectionReason) {
      Alert.alert("Error", "Reason is required.");
      return;
    }
    try {
      await updateStatus({ appointmentId: selectedAppt._id, status: "rejected", rejectionReason });
      setShowReject(false);
      setShowDetail(false);
      setRejectionReason("");
    } catch (e: any) {
      Alert.alert("Error", e.message);
    }
  };

  const handleReschedule = async () => {
    if (!rescheduleTime || !rescheduleDate) {
      Alert.alert("Error", "Please provide the new time and date.");
      return;
    }
    try {
      await requestReschedule({
        appointmentId: selectedAppt._id,
        newTime: rescheduleTime,
        newDate: rescheduleDate
      });
      setShowReschedule(false);
      setShowDetail(false);
      setRescheduleTime("");
      setRescheduleDate("");
    } catch (e: any) {
      Alert.alert("Error", e.message);
    }
  };

  const handleComplete = async () => {
    try {
      await completeAppointment({
        appointmentId: selectedAppt._id,
        attended: "yes",
        rating: parseInt(rating),
        feedback
      });
      setShowComplete(false);
      setShowDetail(false);
      
      // Give feedback response based on rating
      const r = parseInt(rating);
      if (r >= 4) {
        Alert.alert("Thank you!", "We're thrilled you had a great session!");
      } else if (r === 3) {
        Alert.alert("Thank you", "Thanks for your feedback, we'll keep improving.");
      } else {
        Alert.alert("We're sorry", "We appreciate your feedback and will use it to make things better.");
      }
      
    } catch (e: any) {
      Alert.alert("Error", e.message);
    }
  };

  const renderCloseButton = (onPress: () => void) => (
    <TouchableOpacity onPress={onPress} style={styles.closeButton}>
      <Ionicons name="close" size={24} color={colors.textSecondary} />
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: "#FDFBF6" }]}>
      {/* CELEBRATION OVERLAY */}
      {celebrating && (
        <View style={[StyleSheet.absoluteFill, { zIndex: 9999, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background + 'EE' }]}>
           <Animated.View style={{ transform: [{ scale: scaleAnim }], alignItems: 'center', backgroundColor: colors.surface, padding: 32, borderRadius: 24, shadowOpacity: 0.2, shadowRadius: 20, elevation: 10 }}>
             <View style={{ marginBottom: 16 }}>
               <EmotyAvatar state="celebrating" size="md" />
             </View>
             <Text style={{ fontSize: 28, fontWeight: 'bold', color: colors.primary, marginBottom: 20 }}>Confirmed!</Text>
             {selectedAppt && (
               <View style={{ alignItems: 'center', backgroundColor: colors.background, padding: 16, borderRadius: 12, width: '100%' }}>
                 <Text style={{ fontSize: 20, fontWeight: 'bold', color: colors.text, marginBottom: 8 }}>{selectedAppt.title}</Text>
                 <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                   <Ionicons name="calendar" size={18} color={colors.primary} />
                   <Text style={{ fontSize: 16, color: colors.textSecondary }}>{selectedAppt.date}</Text>
                 </View>
                 <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
                   <Ionicons name="time" size={18} color={colors.primary} />
                   <Text style={{ fontSize: 16, color: colors.textSecondary }}>{selectedAppt.time}</Text>
                 </View>
               </View>
             )}
           </Animated.View>
        </View>
      )}

      <ScrollView onScroll={bars.onScroll} scrollEventThrottle={16} bounces={false} overScrollMode="never" showsVerticalScrollIndicator={false} contentContainerStyle={styles.page}>
        {/* HEADER */}
        <View style={styles.header}>
          <View style={[styles.blob, styles.blobTop]} />
          <View style={[styles.blob, styles.blobLow]} />
          <TouchableOpacity onPress={() => router.back()} style={styles.circle} accessibilityRole="button" accessibilityLabel="Back">
            <Ionicons name="chevron-back" size={22} color={INK} />
          </TouchableOpacity>
          <View style={styles.titleRow}>
            <Text style={styles.title} accessibilityRole="header">Appointments</Text>
            <TouchableOpacity onPress={() => setShowCreate(true)} style={styles.createBtn} accessibilityRole="button" accessibilityLabel="New appointment">
              <Ionicons name="add" size={18} color="#FFFFFF" />
              <Text style={styles.pillText}>Book</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* COUNSELOR SUPPORT STATUS CARD */}
        {myCounsellorRequests && myCounsellorRequests.length > 0 ? (
          <View style={styles.panel}>
            <View style={styles.panelHead}>
              <View style={[styles.iconDot, { backgroundColor: "#ECEAF8" }]}>
                <Ionicons name="chatbubbles" size={16} color={INK} />
              </View>
              <Text style={[styles.panelTitle, styles.grow]}>Counsellor support</Text>
              <View style={[styles.badge, { backgroundColor: REQUEST_TINTS[myCounsellorRequests[0].status ?? ""] ?? "#FCE9AE" }]}>
                <Text style={styles.badgeText}>
                  {myCounsellorRequests[0].status === 'pending' ? 'Pending Review' : myCounsellorRequests[0].status}
                </Text>
              </View>
            </View>

            {myCounsellorRequests[0].thought_original && (
              <Text style={styles.body} numberOfLines={3}>"{myCounsellorRequests[0].thought_original}"</Text>
            )}

            {myCounsellorRequests[0].notes && (
              <View style={styles.note}>
                <Text style={styles.muted}>Counsellor note: {myCounsellorRequests[0].notes}</Text>
              </View>
            )}

            <View style={styles.panelFoot}>
              <Text style={styles.muted}>Requested {new Date(myCounsellorRequests[0].timestamp).toLocaleDateString()}</Text>
              {(!myCounsellorRequests[0].status || myCounsellorRequests[0].status === 'completed' || myCounsellorRequests[0].status === 'dismissed' || myCounsellorRequests[0].status === 'cancelled') && (
                <TouchableOpacity onPress={() => setShowCounsellorReqModal(true)} style={styles.smallPill} accessibilityRole="button">
                  <Text style={styles.pillText}>New request</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ) : (
          <TouchableOpacity onPress={() => setShowCounsellorReqModal(true)} style={[styles.panel, styles.askCard]} accessibilityRole="button">
            <View style={[styles.iconDot, { backgroundColor: "#FFFFFF" }]}>
              <Ionicons name="chatbubbles" size={16} color={INK} />
            </View>
            <Text style={[styles.panelTitle, styles.grow]}>Ask for counsellor support</Text>
            <Ionicons name="chevron-forward" size={18} color={INK} />
          </TouchableOpacity>
        )}

        {/* CARE FOLLOW-UPS SECTION */}
        {myFollowUps && myFollowUps.length > 0 && (
          <View style={styles.panel}>
            <View style={styles.panelHead}>
              <View style={[styles.iconDot, { backgroundColor: "#D9EFCB" }]}>
                <Ionicons name="checkbox" size={16} color={INK} />
              </View>
              <Text style={[styles.panelTitle, styles.grow]}>Care follow-ups</Text>
              <Text style={styles.muted}>{myFollowUps.filter((f: any) => !f.completed).length} pending</Text>
            </View>

            {myFollowUps.slice(0, 3).map((fu: any) => (
              <View key={fu._id} style={styles.followRow}>
                <View style={styles.grow}>
                  <Text style={styles.followTitle}>{fu.type.replace(/_/g, ' ')}</Text>
                  <Text style={styles.muted}>Due {new Date(fu.dueDate).toLocaleDateString()}</Text>
                </View>

                {fu.completed || fu.status === 'completed' ? (
                  <View style={[styles.badge, { backgroundColor: "#D9EFCB" }]}>
                    <Text style={styles.badgeText}>Completed</Text>
                  </View>
                ) : !fu.selfInitiated ? (
                  // Clinical follow-ups are closed by the counsellor, not the student.
                  <View style={[styles.badge, { backgroundColor: "#F3EFE9" }]}>
                    <Text style={styles.badgeText}>Awaiting counsellor</Text>
                  </View>
                ) : (
                  <TouchableOpacity onPress={() => handleStudentCompleteFollowUp(fu._id)} disabled={completingFollowUpId === fu._id} style={styles.smallPill} accessibilityRole="button">
                    <Text style={styles.pillText}>{completingFollowUpId === fu._id ? "..." : "Complete"}</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}

        {/* TABS */}
        <ScrollView bounces={false} overScrollMode="never" horizontal showsHorizontalScrollIndicator={false} style={styles.tabs} contentContainerStyle={styles.tabsContent}>
          {(["pending", "waiting", "accepted", "rejected", "completed", "cancelled"] as TabStatus[]).map(tab => (
            <TouchableOpacity
              key={tab}
              onPress={() => setActiveTab(tab)}
              style={[styles.tabBtn, activeTab === tab && styles.tabOn]}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === tab }}
            >
              <Text style={[styles.tabText, activeTab === tab && styles.tabTextOn]}>{TAB_LABELS[tab]}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* LIST */}
        {queryStatus === "LoadingFirstPage" ? (
          <ActivityIndicator size="large" color={INK} />
        ) : filtered.length === 0 ? (
          <View style={styles.empty}>
            <EmotyAvatar state="calm" size="md" />
            <Text style={styles.emptyText}>No {TAB_LABELS[activeTab].toLowerCase()} appointments.</Text>
          </View>
        ) : (
          <>
            {filtered.map((appt: any) => (
              <AppointmentCard key={appt._id} appt={appt} colors={colors} styles={styles} handleDelete={handleDelete} setSelectedAppt={setSelectedAppt} setShowDetail={setShowDetail} />
            ))}
            {queryStatus === "CanLoadMore" && (
              <TouchableOpacity onPress={() => loadMore(20)} style={styles.loadMore}>
                <Text style={styles.panelTitle}>Load more</Text>
              </TouchableOpacity>
            )}
          </>
        )}
      </ScrollView>
      {bars.shade("#E3F0F6", "#FDFBF6")}

      {/* 1. CREATE MODAL */}
      <PopupModal visible={showCreate} onRequestClose={() => setShowCreate(false)}>
        <View style={styles.modalOverlay}>
          <Sheet style={styles.modalContent}>
            {renderCloseButton(() => setShowCreate(false))}
            <Text style={[styles.modalTitle, { color: colors.text }]}>New Appointment</Text>
            <View style={{ backgroundColor: colors.background, padding: 12, borderRadius: 10, marginBottom: 12, flexDirection: 'row', gap: 8 }}>
              <Ionicons name="person-circle-outline" size={18} color={colors.textSecondary} />
              <Text style={{ flex: 1, color: colors.textSecondary, lineHeight: 20 }}>
                {myCounsellor?.status === "assigned"
                  ? `Your request will go to ${myCounsellor.counsellor.displayName}, your counsellor.`
                  : "You don't have a counsellor assigned yet. Your request will go to the care team, who will connect you with a counsellor and reply here."}
              </Text>
            </View>
            
            <SheetScroll bounces={false} overScrollMode="never" showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 16 }}>
              <TextInput placeholder="Title (e.g. Follow up)" value={title} onChangeText={setTitle} style={[styles.input, { marginBottom: 0 }]} placeholderTextColor="#8A817A" />
              
              <View>
                <Text style={styles.fieldLabel}>Date</Text>
                <Calendar
                  onDayPress={(day: any) => setSelectedDate(day.dateString)}
                  markedDates={{
                    [selectedDate]: { selected: true, selectedColor: colors.primary }
                  }}
                  theme={{
                    calendarBackground: '#FFFFFF',
                    textSectionTitleColor: colors.textMuted,
                    dayTextColor: colors.text,
                    todayTextColor: colors.primary,
                    selectedDayTextColor: '#ffffff',
                    monthTextColor: colors.text,
                    arrowColor: colors.primary,
                  }}
                  style={styles.calendar}
                />

                <Text style={styles.fieldLabel}>Time</Text>
                <TimeScroller selectedTime={selectedTime} onTimeChange={setSelectedTime} />
              </View>

              <TextInput placeholder="Reason for visit" value={reason} onChangeText={setReason} multiline style={[styles.input, { height: 80, marginBottom: 0 }]} placeholderTextColor="#8A817A" />
              
              <TouchableOpacity onPress={handleCreate} style={[styles.btn, styles.btnMain]}><Text style={styles.pillText}>Submit Request</Text></TouchableOpacity>
            </SheetScroll>
          </Sheet>
        </View>
      </PopupModal>

      {/* 2. VIEW DETAIL MODAL */}
      <PopupModal visible={showDetail} onRequestClose={() => setShowDetail(false)}>
        <View style={styles.modalOverlay}>
          <Sheet style={styles.modalContent}>
            {renderCloseButton(() => setShowDetail(false))}
            
            {selectedAppt && (
              <>
                <Text style={[styles.modalTitle, { color: colors.text, marginRight: 24 }]}>{selectedAppt.title}</Text>
                
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 16 }}>
                  <Ionicons name="calendar-outline" size={16} color={colors.textSecondary} />
                  <Text style={{ color: colors.textSecondary }}>{selectedAppt.date} at {selectedAppt.time}</Text>
                </View>

                <View style={{ backgroundColor: colors.background, padding: 12, borderRadius: 8, marginBottom: 20 }}>
                  <Text style={{ color: colors.text }}>{selectedAppt.reason}</Text>
                </View>

                {/* Handshake Logic */}
                {selectedAppt.status === 'pending' && selectedAppt.createdBy === 'admin' && (
                  <View style={{ gap: 10 }}>
                    <TouchableOpacity onPress={handleAccept} style={[styles.btn, styles.btnMain]}><Text style={styles.pillText}>Accept Appointment</Text></TouchableOpacity>
                    <TouchableOpacity onPress={() => { setShowDetail(false); setRescheduleDate(selectedAppt.date); setShowReschedule(true); }} style={[styles.btn, styles.btnOutline]}><Text style={styles.tabText}>Request Reschedule</Text></TouchableOpacity>
                    <TouchableOpacity onPress={() => { setShowDetail(false); setShowReject(true); }} style={[styles.btn, styles.btnDanger]}><Text style={styles.dangerText}>Reject</Text></TouchableOpacity>
                  </View>
                )}
                
                {selectedAppt.status === 'pending' && selectedAppt.createdBy === 'user' && (
                  <Text style={{ color: colors.textMuted, fontStyle: 'italic', textAlign: 'center' }}>Waiting for your counsellor to reply.</Text>
                )}

                {/* Reschedule Handshake */}
                {selectedAppt.status === 'waiting' && selectedAppt.rescheduledBy === 'admin' && (
                  <View style={{ gap: 10 }}>
                     <Text style={{ color: colors.text, textAlign: 'center', marginBottom: 8 }}>Your counsellor suggested a new time: {selectedAppt.rescheduleDate} at {selectedAppt.rescheduleTime}</Text>
                     <TouchableOpacity onPress={handleAccept} style={[styles.btn, styles.btnMain]}><Text style={styles.pillText}>Accept New Time</Text></TouchableOpacity>
                     <TouchableOpacity onPress={() => { setShowDetail(false); setShowReject(true); }} style={[styles.btn, styles.btnDanger]}><Text style={styles.dangerText}>Reject</Text></TouchableOpacity>
                  </View>
                )}
                {selectedAppt.status === 'waiting' && selectedAppt.rescheduledBy === 'user' && (
                  <Text style={{ color: colors.textMuted, fontStyle: 'italic', textAlign: 'center' }}>Waiting for your counsellor to confirm the new time.</Text>
                )}

                {(selectedAppt.status === 'accepted' || selectedAppt.status === 'scheduled') && (
                  <View style={{ gap: 10 }}>
                    <TouchableOpacity onPress={() => { setShowDetail(false); setRescheduleDate(selectedAppt.date); setShowReschedule(true); }} style={[styles.btn, styles.btnOutline]}><Text style={styles.tabText}>Ask for a different time</Text></TouchableOpacity>
                    <TouchableOpacity onPress={() => handleCancelConfirmed(selectedAppt._id)} style={[styles.btn, styles.btnOutline]}><Text style={styles.dangerText}>Cancel appointment</Text></TouchableOpacity>
                  </View>
                )}

                {selectedAppt.status === 'completed' && !selectedAppt.rating && (
                  <TouchableOpacity onPress={() => { setShowDetail(false); setShowComplete(true); }} style={[styles.btn, styles.btnMain]}><Text style={styles.pillText}>Rate Session</Text></TouchableOpacity>
                )}

                {selectedAppt.status === 'rejected' && (
                  <View style={{ backgroundColor: (colors.error || '#ef4444') + '15', padding: 12, borderRadius: 8 }}>
                    <Text style={{ color: colors.error || '#ef4444', fontWeight: 'bold' }}>Declined:</Text>
                    <Text style={{ color: colors.text }}>{selectedAppt.rejectionReason}</Text>
                  </View>
                )}
              </>
            )}
          </Sheet>
        </View>
      </PopupModal>

      {/* 3. REJECT MODAL */}
      <PopupModal visible={showReject} onRequestClose={() => setShowReject(false)}>
        <View style={styles.modalOverlay}>
          <Sheet style={styles.modalContent}>
            {renderCloseButton(() => setShowReject(false))}
            <Text style={[styles.modalTitle, { color: '#B4432F' }]}>Reject Appointment</Text>
            <Text style={{ color: colors.textSecondary, marginBottom: 12 }}>Tell your counsellor why. This is required.</Text>
            <TextInput placeholder="Reason for rejection" value={rejectionReason} onChangeText={setRejectionReason} multiline style={[styles.input, { height: 80 }]} placeholderTextColor="#8A817A" />
            <TouchableOpacity onPress={handleReject} style={[styles.btn, styles.btnDanger]}><Text style={styles.dangerText}>Confirm Reject</Text></TouchableOpacity>
          </Sheet>
        </View>
      </PopupModal>

      {/* 4. RESCHEDULE MODAL */}
      <PopupModal visible={showReschedule} onRequestClose={() => setShowReschedule(false)}>
        <View style={styles.modalOverlay}>
          <Sheet style={styles.modalContent}>
            {renderCloseButton(() => setShowReschedule(false))}
            <Text style={[styles.modalTitle, { color: colors.text }]}>Reschedule</Text>
            <Text style={{ color: colors.textSecondary, marginBottom: 12 }}>Reschedules must be requested for the same day ({selectedAppt?.date}).</Text>
            
            <SheetScroll bounces={false} overScrollMode="never" showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 16 }}>
              <View>
                <Text style={styles.fieldLabel}>New date</Text>
                <Calendar
                  current={selectedAppt?.date}
                  minDate={selectedAppt?.date}
                  maxDate={selectedAppt?.date}
                  disableAllTouchEventsForDisabledDays={true}
                  onDayPress={(day: any) => setRescheduleDate(day.dateString)}
                  markedDates={{
                    [rescheduleDate]: { selected: true, selectedColor: colors.primary }
                  }}
                  theme={{
                    calendarBackground: '#FFFFFF',
                    textSectionTitleColor: colors.textMuted,
                    dayTextColor: colors.text,
                    todayTextColor: colors.primary,
                    selectedDayTextColor: '#ffffff',
                    monthTextColor: colors.text,
                    arrowColor: colors.primary,
                  }}
                  style={styles.calendar}
                />

                <Text style={styles.fieldLabel}>New time</Text>
                <TimeScroller selectedTime={rescheduleTime} onTimeChange={setRescheduleTime} />
              </View>

              <TouchableOpacity onPress={handleReschedule} style={[styles.btn, styles.btnMain]}><Text style={styles.pillText}>Submit New Time</Text></TouchableOpacity>
            </SheetScroll>
          </Sheet>
        </View>
      </PopupModal>

      {/* 5. COMPLETE MODAL */}
      <PopupModal visible={showComplete} onRequestClose={() => setShowComplete(false)}>
        <View style={styles.modalOverlay}>
          <Sheet style={styles.modalContent}>
            {renderCloseButton(() => setShowComplete(false))}
            <Text style={[styles.modalTitle, { color: colors.text }]}>Share feedback</Text>
            
            <Text style={styles.fieldLabel}>Rate your session</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 20, justifyContent: 'center' }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setRating(star.toString())}>
                  <Ionicons 
                    name={parseInt(rating) >= star ? "star" : "star-outline"} 
                    size={40} 
                    color="#F5B700" 
                  />
                </TouchableOpacity>
              ))}
            </View>
            
            <Text style={styles.fieldLabel}>Feedback</Text>
            <TextInput placeholder="How did the session go?" value={feedback} onChangeText={setFeedback} multiline style={[styles.input, { height: 80 }]} placeholderTextColor="#8A817A" />
            
            <TouchableOpacity onPress={handleComplete} style={[styles.btn, styles.btnMain]}><Text style={styles.pillText}>Save</Text></TouchableOpacity>
          </Sheet>
        </View>
      </PopupModal>

      {/* COUNSELOR REQUEST MODAL */}
      <PopupModal visible={showCounsellorReqModal} onRequestClose={() => setShowCounsellorReqModal(false)}>
        <View style={styles.modalOverlay}>
          <Sheet style={styles.modalContent}>
            {renderCloseButton(() => setShowCounsellorReqModal(false))}
            <Text style={[styles.modalTitle, { color: colors.text }]}>Counsellor support</Text>
            <Text style={{ color: colors.textMuted, fontSize: 13, marginBottom: 16 }}>
              A campus counsellor will read this and reach out.
            </Text>

            <TextInput
              style={[styles.input, { minHeight: 90, textAlignVertical: 'top' }]}
              placeholder="What's on your mind?"
              placeholderTextColor="#8A817A"
              value={reqThought}
              onChangeText={setReqThought}
              multiline
              numberOfLines={4}
            />

            <TouchableOpacity
              onPress={handleRequestCounselor}
              disabled={submittingReq}
              style={[styles.btn, styles.btnMain]}
            >
              {submittingReq ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.pillText}>Submit Request</Text>
              )}
            </TouchableOpacity>
          </Sheet>
        </View>
      </PopupModal>

    </View>
  );
}

function AppointmentCard({ appt, colors, styles, handleDelete, setSelectedAppt, setShowDetail }: any) {
  const [timeLeftStr, setTimeLeftStr] = useState("");

  useEffect(() => {
    if (appt.status !== 'accepted') return;
    
    const updateTimer = () => {
      try {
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

        const diff = timeMs - Date.now();
        if (diff > 0) {
          const d = Math.floor(diff / (1000 * 60 * 60 * 24));
          const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
          const m = Math.floor((diff / 1000 / 60) % 60);
          const s = Math.floor((diff / 1000) % 60);
          let str = "Starts in ";
          if (d > 0) str += `${d}d `;
          str += `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
          setTimeLeftStr(str);
        } else {
          setTimeLeftStr("Started");
        }
      } catch(e) {}
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [appt.date, appt.time, appt.status]);

  const day = new Date(`${appt.date}T12:00:00`);
  const dated = !isNaN(day.getTime());
  const open = appt.status === 'pending' || appt.status === 'waiting';

  return (
    <TouchableOpacity
      onPress={() => { setSelectedAppt(appt); setShowDetail(true); }}
      style={styles.card}
      accessibilityRole="button"
    >
      <View style={styles.cardTop}>
        <View style={styles.dateBlock}>
          <Text style={styles.dateDay}>{dated ? day.getDate() : "-"}</Text>
          <Text style={styles.dateMonth}>{dated ? day.toLocaleDateString(undefined, { month: "short" }) : appt.date}</Text>
        </View>
        <View style={styles.grow}>
          <Text style={styles.cardTitle} numberOfLines={2}>{appt.title}</Text>
          <Text style={styles.muted}>{appt.time}</Text>
          {appt.counsellorRequestId && <Text style={styles.muted}>Linked to your counsellor request</Text>}
          {appt.status === 'accepted' && timeLeftStr ? <Text style={styles.countdown}>{timeLeftStr}</Text> : null}
        </View>
        {open && (
          <TouchableOpacity onPress={() => handleDelete(appt._id)} accessibilityRole="button" accessibilityLabel="Withdraw request" hitSlop={10}>
            <Ionicons name="close-circle-outline" size={22} color="#B4432F" />
          </TouchableOpacity>
        )}
      </View>

      {appt.status === 'rejected' && appt.rejectionReason && (
        <View style={styles.note}>
          <Text style={styles.muted}>Reason: {appt.rejectionReason}</Text>
        </View>
      )}

      {appt.status === 'completed' && appt.rating && (
        <View style={styles.note}>
          <View style={styles.stars}>
            {[1,2,3,4,5].map(star => (
              <Ionicons key={star} name={appt.rating >= star ? "star" : "star-outline"} size={14} color="#F5B700" />
            ))}
          </View>
          {appt.feedback && <Text style={styles.muted}>"{appt.feedback}"</Text>}
        </View>
      )}

      {appt.status === 'waiting' && (
        <View style={[styles.note, { backgroundColor: "#FBF0D6" }]}>
          <Text style={styles.muted}>New time: {appt.rescheduleDate} at {appt.rescheduleTime}</Text>
        </View>
      )}
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  page: { paddingHorizontal: 20, paddingBottom: 40, gap: 12 },
  header: { marginHorizontal: -20, paddingHorizontal: 20, paddingTop: 52, paddingBottom: 24, backgroundColor: "#E3F0F6", borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: "hidden" },
  blob: { position: "absolute", borderRadius: 999 },
  blobTop: { width: 180, height: 180, top: -80, right: -50, backgroundColor: "#CFE5F0" },
  blobLow: { width: 120, height: 120, bottom: -70, left: -30, backgroundColor: "#EFF7FA" },
  circle: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF" },
  titleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 16 },
  title: { fontFamily: Theme.fontFamily.bold, fontSize: 28, color: INK },
  createBtn: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 44, paddingLeft: 14, paddingRight: 18, borderRadius: 22, backgroundColor: INK },
  pillText: { fontFamily: Theme.fontFamily.bold, fontSize: 13, color: "#FFFFFF" },
  smallPill: { minHeight: 36, justifyContent: "center", paddingHorizontal: 14, borderRadius: 18, backgroundColor: INK },
  panel: { padding: 16, borderRadius: 24, borderWidth: 1, borderColor: "#ECE7DD", backgroundColor: "#FFFFFF", gap: 10 },
  askCard: { flexDirection: "row", alignItems: "center", backgroundColor: "#ECEAF8", borderColor: "#D9D4F3" },
  panelHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  panelFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  panelTitle: { fontFamily: Theme.fontFamily.bold, fontSize: 15, color: INK },
  iconDot: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  grow: { flex: 1, minWidth: 0 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  badgeText: { fontFamily: Theme.fontFamily.bold, fontSize: 11, color: INK, textTransform: "capitalize" },
  body: { fontFamily: Theme.fontFamily.medium, fontSize: 14, color: INK },
  muted: { fontFamily: Theme.fontFamily.medium, fontSize: 12, color: "#6B655F" },
  note: { padding: 10, borderRadius: 14, backgroundColor: "#F3EFE9" },
  followRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  followTitle: { fontFamily: Theme.fontFamily.bold, fontSize: 14, color: INK, textTransform: "capitalize" },
  tabs: { marginHorizontal: -20, flexGrow: 0 },
  tabsContent: { paddingHorizontal: 20, gap: 8 },
  tabBtn: { minHeight: 40, justifyContent: "center", paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, borderColor: "#E6E0D5", backgroundColor: "#FFFFFF" },
  tabOn: { backgroundColor: INK, borderColor: INK },
  tabText: { fontFamily: Theme.fontFamily.bold, fontSize: 13, color: INK },
  tabTextOn: { color: "#FFFFFF" },
  empty: { alignItems: "center", gap: 10, paddingVertical: 32, borderRadius: 24, borderWidth: 1.5, borderStyle: "dashed", borderColor: "#D8D0C4" },
  emptyText: { fontFamily: Theme.fontFamily.medium, fontSize: 14, color: "#6B655F" },
  loadMore: { alignItems: "center", padding: 12 },
  card: { padding: 14, borderRadius: 24, borderWidth: 1, borderColor: "#ECE7DD", backgroundColor: "#FFFFFF", gap: 10 },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  dateBlock: { width: 54, height: 58, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "#FDE1D2" },
  dateDay: { fontFamily: Theme.fontFamily.bold, fontSize: 20, color: INK },
  dateMonth: { fontFamily: Theme.fontFamily.medium, fontSize: 11, color: INK },
  cardTitle: { fontFamily: Theme.fontFamily.bold, fontSize: 15, color: INK },
  countdown: { fontFamily: Theme.fontFamily.bold, fontSize: 12, color: INK, fontVariant: ["tabular-nums"] },
  stars: { flexDirection: "row", gap: 2, marginBottom: 4 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalContent: { width: '100%', maxHeight: '90%', backgroundColor: '#FDFBF6', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingTop: 24, paddingBottom: 8 + (initialWindowMetrics?.insets.bottom ?? 0) },
  modalTitle: { fontFamily: Theme.fontFamily.bold, fontSize: 20, color: INK, marginBottom: 16, marginRight: 40 },
  input: { padding: 14, borderRadius: 18, borderWidth: 1, borderColor: '#E6E0D5', backgroundColor: '#FFFFFF', marginBottom: 12, fontFamily: Theme.fontFamily.medium, fontSize: 14, color: INK, textAlignVertical: 'top' },
  btn: { minHeight: 48, justifyContent: 'center', borderRadius: 24, paddingHorizontal: 16, alignItems: 'center' },
  btnMain: { backgroundColor: INK },
  btnOutline: { borderWidth: 1.5, borderColor: INK, backgroundColor: '#FFFFFF' },
  btnDanger: { borderWidth: 1.5, borderColor: '#B4432F', backgroundColor: '#FFFFFF' },
  dangerText: { fontFamily: Theme.fontFamily.bold, fontSize: 13, color: '#B4432F' },
  closeButton: { position: 'absolute', top: 18, right: 16, zIndex: 10, width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F3EFE9' },
  fieldLabel: { fontFamily: Theme.fontFamily.bold, fontSize: 14, color: INK, marginBottom: 8 },
  calendar: { borderRadius: 20, borderWidth: 1, borderColor: '#ECE7DD', paddingBottom: 8, marginBottom: 16 },
  timeBox: { padding: 14, borderRadius: 20, backgroundColor: '#ECEAF8', gap: 8 },
  timeValue: { fontFamily: Theme.fontFamily.bold, fontSize: 26, color: INK, textAlign: 'center' },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  chip: { minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20, borderWidth: 1, borderColor: '#FFFFFF', backgroundColor: '#FFFFFF' },
  chipHalf: { width: '48.5%' },
  chipSixth: { width: '15%' },
});
