import React, { useState, useEffect, useMemo } from 'react';
import { ActionButton } from '@/components/ui/ActionButton';
import { View, ScrollView, Pressable, ActivityIndicator, Modal, Image } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { DetailRow } from '@/components/ui/DetailRow';
import { StatusBadge, type StatusVariant } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import { useTheme } from '@/lib/theme/useTheme';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { StaffAvatar } from './StaffAvatar';
import { StaffPhotoPicker } from './StaffPhotoPicker';
import { StaffFaceConsentSheet } from './StaffFaceConsentSheet';
import { StaffCameraCaptureModal } from './StaffCameraCaptureModal';
import { useStaffFace } from '../hooks/useStaffFace';
import { formatAadhaarDisplay } from '@/src/utils/aadhaar';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { checkIsAdmin } from '@/src/utils/rbac';
import {
  StaffMember,
  StaffAttendanceRecord,
  StaffUnitAssociation,
  staffService,
  getDepartmentLabel,
  resolveStaffPhotoUrl,
} from '../services/staffService';
import {
  User,
  Calendar,
  Home,
  Clock,
  LogIn,
  LogOut,
  Building,
  CheckCircle2,
  History,
  QrCode,
  ScanFace,
  Trash2,
  IdCard,
  X,
} from 'lucide-react-native';

interface StaffDetailModalProps {
  visible: boolean;
  member: StaffMember | null;
  canManage: boolean;
  onClose: () => void;
  onEdit?: () => void;
}

type TabKey = 'profile' | 'attendance' | 'units_activities';

const getStatusVariant = (status?: string): StatusVariant => {
  switch (status) {
    case 'Active':
      return 'success';
    case 'Pending':
      return 'warning';
    case 'Inactive':
    default:
      return 'neutral';
  }
};

const getAssociationStatusVariant = (status?: string): StatusVariant => {
  switch (status) {
    case 'Active':
      return 'success';
    case 'Pending':
      return 'warning';
    case 'Rejected':
    case 'Suspended':
      return 'danger';
    case 'Inactive':
    default:
      return 'neutral';
  }
};

function formatTime(isoString?: string | null): string {
  if (!isoString) return '--:--';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return '--:--';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '--:--';
  }
}

function formatDate(isoString?: string | null): string {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return '';
  }
}

function formatDuration(minutes?: number | null, isOpen?: boolean): string {
  if (minutes !== undefined && minutes !== null) {
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hrs > 0) return `${hrs}h ${mins}m`;
    return `${mins}m`;
  }
  return isOpen ? 'In Progress' : '0m';
}

export const StaffDetailModal: React.FC<StaffDetailModalProps> = ({
  visible,
  member,
  canManage,
  onClose,
  onEdit,
}) => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const canViewFullAadhaar = checkIsAdmin(user);
  const [activeTab, setActiveTab] = useState<TabKey>('profile');

  // Attendance state
  const [attendanceRecords, setAttendanceRecords] = useState<StaffAttendanceRecord[]>([]);
  const [loadingAttendance, setLoadingAttendance] = useState(false);
  const [attendanceLoaded, setAttendanceLoaded] = useState(false);

  // Unit Associations state
  const [associations, setAssociations] = useState<StaffUnitAssociation[]>([]);
  const [loadingAssociations, setLoadingAssociations] = useState(false);
  const [associationsLoaded, setAssociationsLoaded] = useState(false);

  // Photo state (managers can add / replace / remove)
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [showPhotoEditor, setShowPhotoEditor] = useState(false);

  useEffect(() => {
    setPhotoUrl((member as any)?.photoUrl || null);
    setPhotoError(null);
    setShowPhotoEditor(false);
  }, [member?._id, visible]);

  const handlePhotoChosen = async (photo: any) => {
    if (!member || !photo) return;
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      const updated: any = await staffService.uploadStaffPhoto(member._id, photo);
      setPhotoUrl(updated?.photoUrl || null);
      setShowPhotoEditor(false);
    } catch (err: any) {
      setPhotoError(err?.response?.data?.message || err?.message || 'Could not upload the photo. Please try again.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handlePhotoRemove = async () => {
    if (!member) return;
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      await staffService.removeStaffPhoto(member._id);
      setPhotoUrl(null);
      setShowPhotoEditor(false);
    } catch (err: any) {
      setPhotoError(err?.response?.data?.message || err?.message || 'Could not remove the photo.');
    } finally {
      setPhotoBusy(false);
    }
  };

  // QR pass revocation state
  const [isRotateConfirmOpen, setIsRotateConfirmOpen] = useState(false);
  const [isRotating, setIsRotating] = useState(false);
  const [rotateResult, setRotateResult] = useState<{ ok: boolean; message: string } | null>(null);

  // Face recognition enrollment state
  const {
    status: faceStatus,
    loadingStatus: loadingFaceStatus,
    enrolling: enrollingFace,
    revoking: revokingFace,
    error: faceError,
    fetchStatus: fetchFaceStatus,
    enroll: enrollFace,
    revoke: revokeFace,
    setError: setFaceError,
  } = useStaffFace();
  const [showFaceConsent, setShowFaceConsent] = useState(false);
  const [showFaceCamera, setShowFaceCamera] = useState(false);
  const [showAadhaarModal, setShowAadhaarModal] = useState(false);
  const [isRevokeFaceConfirmOpen, setIsRevokeFaceConfirmOpen] = useState(false);
  const [faceMessage, setFaceMessage] = useState<string | null>(null);

  useEffect(() => {
    if (visible && member?._id) {
      setFaceMessage(null);
      setFaceError(null);
      fetchFaceStatus(member._id);
    }
  }, [visible, member?._id, fetchFaceStatus, setFaceError]);

  const handleFaceCaptured = async (photo: any) => {
    if (!member) return;
    setFaceMessage(null);
    try {
      const res = await enrollFace(member._id, photo, 'ADMIN_ASSISTED_IN_APP');
      setFaceMessage(`Face enrolled (${res.sampleCount}/${res.maxSamples} samples).`);
    } catch {
      // Error surfaced via useStaffFace.error
    }
  };

  const handleRevokeFace = async () => {
    if (!member) return;
    setFaceMessage(null);
    try {
      await revokeFace(member._id);
      setFaceMessage('Face recognition template removed.');
    } catch {
      // Error surfaced via useStaffFace.error
    } finally {
      setIsRevokeFaceConfirmOpen(false);
    }
  };

  const handleRotateQr = async () => {
    if (!member) return;
    setIsRotating(true);
    try {
      await staffService.rotateStaffQr(member._id);
      setRotateResult({
        ok: true,
        message: `${member.name}'s previous QR passes no longer work. They can open their staff pass to get the new one.`,
      });
    } catch (err: any) {
      setRotateResult({
        ok: false,
        message: err?.response?.data?.message || err?.message || 'Could not revoke the QR pass. Please try again.',
      });
    } finally {
      setIsRotating(false);
      setIsRotateConfirmOpen(false);
    }
  };

  // Reset tab and data state on member/visibility change
  useEffect(() => {
    if (visible && member) {
      setActiveTab('profile');
      setAttendanceLoaded(false);
      setAssociationsLoaded(false);
      setAttendanceRecords([]);
      setAssociations([]);
      setRotateResult(null);
    }
  }, [visible, member?._id]);

  // Lazy-load Attendance data when Attendance or Unit/Activities tab is opened
  useEffect(() => {
    if (!visible || !member?._id) return;

    if ((activeTab === 'attendance' || activeTab === 'units_activities') && !attendanceLoaded && !loadingAttendance) {
      setLoadingAttendance(true);
      staffService
        .getAttendanceHistory({ technicianId: member._id, limit: 50 })
        .then((res) => {
          setAttendanceRecords(res.records || []);
          setAttendanceLoaded(true);
        })
        .catch(() => {
          setAttendanceRecords([]);
          setAttendanceLoaded(true);
        })
        .finally(() => {
          setLoadingAttendance(false);
        });
    }

    if (activeTab === 'units_activities' && !associationsLoaded && !loadingAssociations) {
      setLoadingAssociations(true);
      staffService
        .getUnitAssociations({ technicianId: member._id, status: 'ALL' })
        .then((data) => {
          setAssociations(data || []);
          setAssociationsLoaded(true);
        })
        .catch(() => {
          setAssociations([]);
          setAssociationsLoaded(true);
        })
        .finally(() => {
          setLoadingAssociations(false);
        });
    }
  }, [activeTab, visible, member?._id, attendanceLoaded, associationsLoaded, loadingAttendance, loadingAssociations]);

  // Attendance summary metrics
  const attendanceMetrics = useMemo(() => {
    const total = attendanceRecords.length;
    const completed = attendanceRecords.filter((r) => r.status === 'Closed').length;
    const currentlyOnSite = attendanceRecords.some((r) => r.status === 'Open');
    const totalMinutes = attendanceRecords.reduce((acc, r) => acc + (r.durationMinutes || 0), 0);
    const totalHours = (totalMinutes / 60).toFixed(1);
    const missingCheckout = attendanceRecords.filter((r) => r.isMissingCheckout).length;

    return { total, completed, currentlyOnSite, totalHours, missingCheckout };
  }, [attendanceRecords]);

  // Combined activity timeline for Tab 3
  const timelineActivities = useMemo(() => {
    interface ActivityItem {
      id: string;
      title: string;
      subtitle: string;
      timestamp: string;
      type: 'entry' | 'exit' | 'unit_assigned' | 'created';
    }

    const items: ActivityItem[] = [];

    // Add attendance entries and exits
    attendanceRecords.forEach((rec) => {
      if (rec.checkInTime) {
        items.push({
          id: `in-${rec._id}`,
          title: 'Gate Check-In',
          subtitle: `Entered via ${rec.checkInGate || 'Main Gate'}`,
          timestamp: rec.checkInTime,
          type: 'entry',
        });
      }
      if (rec.checkOutTime) {
        items.push({
          id: `out-${rec._id}`,
          title: 'Gate Check-Out',
          subtitle: `Exited via ${rec.exitGate || 'Main Gate'} (${formatDuration(rec.durationMinutes)})`,
          timestamp: rec.checkOutTime,
          type: 'exit',
        });
      }
    });

    // Add unit association events
    associations.forEach((assoc) => {
      const unitNum = assoc.villaId?.unitNumber ? `Unit ${assoc.villaId.unitNumber}` : 'Assigned Unit';
      if (assoc.createdAt) {
        items.push({
          id: `assoc-${assoc._id}`,
          title: 'Unit Association Added',
          subtitle: `Allocated to ${unitNum} (${assoc.status})`,
          timestamp: assoc.createdAt,
          type: 'unit_assigned',
        });
      }
    });

    // Sort descending by timestamp
    return items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 20);
  }, [attendanceRecords, associations]);

  if (!member) return null;

  const tabs: { key: TabKey; label: string; icon: typeof User }[] = [
    { key: 'profile', label: 'Profile', icon: User },
    { key: 'attendance', label: 'Attendance', icon: Calendar },
    { key: 'units_activities', label: 'Unit & Activities', icon: Home },
  ];

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Staff Profile Details">
      <ScrollView className="px-4 py-2" contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        {/* Header Summary */}
        <View className="mb-4 items-center px-2 pt-2">
          <View className="mb-2">
            <StaffAvatar name={member.name} photoUrl={photoUrl} size={72} />
          </View>
          {canManage ? (
            <View className="mb-1 w-full items-center">
              {showPhotoEditor ? (
                <View className="mt-1 w-full items-center">
                  <View className="w-full">
                    <StaffPhotoPicker
                      photo={null}
                      existingUrl={null}
                      onChange={handlePhotoChosen}
                      disabled={photoBusy}
                      label={photoUrl ? 'Replace photo' : 'Add photo'}
                    />
                  </View>
                  {photoUrl ? (
                    <Button
                      variant="link"
                      size="sm"
                      onPress={handlePhotoRemove}
                      disabled={photoBusy}
                      textClassName="text-danger"
                      className="min-h-touch"
                    >
                      Remove current photo
                    </Button>
                  ) : null}
                </View>
              ) : (
                <Button
                  variant="link"
                  size="sm"
                  onPress={() => setShowPhotoEditor(true)}
                  disabled={photoBusy}
                  className="min-h-touch"
                >
                  {photoBusy ? 'Saving...' : photoUrl ? 'Change photo' : 'Add photo'}
                </Button>
              )}
              {photoError ? (
                <Text accessibilityRole="alert" className="mt-1 text-center text-2xs font-medium text-danger">
                  {photoError}
                </Text>
              ) : null}
            </View>
          ) : null}
          <Text accessibilityRole="header" className="text-center text-xl font-bold tracking-tight text-foreground">
            {member.name}
          </Text>
          {member.designation ? (
            <Text className="mt-0.5 text-center text-sm font-medium text-muted-foreground">
              {member.designation}
            </Text>
          ) : null}
          <View className="mt-3 flex-row flex-wrap items-center justify-center gap-2">
            <StatusBadge
              label={member.status}
              variant={getStatusVariant(member.status)}
              size="sm"
            />
            <StatusBadge label={member.type} variant="info" size="sm" />
          </View>
        </View>

        {/* 3-Section Segmented Navigation Bar */}
        <View className="mb-4 flex-row rounded-xl bg-muted p-1" accessibilityRole="tablist">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                className={cn(
                  'min-h-touch min-w-0 flex-1 flex-row items-center justify-center gap-2 rounded-lg px-1 active:opacity-80',
                  isActive && 'bg-card shadow-xs'
                )}
              >
                <Icon as={tab.icon} size={14} className={isActive ? 'text-primary' : 'text-muted-foreground'} />
                <Text
                  numberOfLines={2}
                  className={cn('shrink text-xs font-semibold', isActive ? 'text-foreground' : 'text-muted-foreground')}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* ================= TAB 1: PROFILE ================= */}
        {activeTab === 'profile' && (
          <View>
            {/* Employment Specifications */}
            <View className="mb-4">
              <Text className="mb-2 px-1 text-micro font-bold uppercase tracking-widest text-muted-foreground">
                Employment Specifications
              </Text>
              <View className="rounded-2xl bg-card border border-border px-4 py-1 shadow-xs">
                <DetailRow label="Department" value={getDepartmentLabel(member)} />
                <DetailRow label="Role / Designation" value={member.designation || 'Staff Member'} />
                {member.staffCode ? (
                  <DetailRow label="Staff Code" value={member.staffCode} copyable />
                ) : null}
                {(member.aadhaarNumber || member.authorId) ? (
                  <DetailRow
                    label="Aadhaar Number"
                    value={formatAadhaarDisplay(member.aadhaarNumber || member.authorId, { canViewFull: canViewFullAadhaar })}
                    copyable={canViewFullAadhaar}
                  />
                ) : null}
                {canManage && member.aadhaarPhotoUrl ? (
                  <View className="py-2.5 border-b border-border/40">
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={IdCard}
                      onPress={() => setShowAadhaarModal(true)}
                      accessibilityLabel="View Aadhaar Card"
                    >
                      {'View Aadhaar Card'}
                    </Button>
                  </View>
                ) : null}
                <DetailRow label="Employment Type" value={member.type} />
                <DetailRow label="Status" value={member.status} isLast />
              </View>
            </View>

            {/* Gate pass security */}
            {canManage && member.status === 'Active' ? (
              <View className="mb-4">
                <Button
                  variant="destructive-outline"
                  leftIcon={QrCode}
                  onPress={() => setIsRotateConfirmOpen(true)}
                  disabled={isRotating}
                  accessibilityLabel="Revoke and reissue gate QR pass"
                >
                  {'Revoke & Reissue Gate Pass'}
                </Button>
                {rotateResult ? (
                  <Text
                    className={cn(
                      'mt-2 px-1 text-xs font-medium leading-snug',
                      rotateResult.ok ? 'text-success' : 'text-danger'
                    )}
                  >
                    {rotateResult.message}
                  </Text>
                ) : null}
              </View>
            ) : null}

            {/* Face Recognition Enrollment */}
            {canManage && member.status === 'Active' ? (
              <View className="mb-3 p-3.5 rounded-2xl bg-card border border-border">
                <View className="flex-row items-center justify-between mb-2">
                  <View className="flex-row items-center">
                    <Icon as={ScanFace} size={16} className="text-primary me-2" />
                    <Text className="text-xs font-bold text-foreground uppercase tracking-wide">
                      Face Recognition
                    </Text>
                  </View>
                  {loadingFaceStatus ? (
                    <ActivityIndicator size="small" />
                  ) : (
                    <StatusBadge
                      label={
                        faceStatus?.enrolled
                          ? `Enrolled (${faceStatus.sampleCount}/${faceStatus.maxSamples})`
                          : 'Not Enrolled'
                      }
                      variant={faceStatus?.enrolled ? 'success' : 'neutral'}
                      size="sm"
                    />
                  )}
                </View>

                <View className="flex-row gap-2 mt-1">
                  <Button
                    variant="default"
                    className="flex-1"
                    disabled={
                      enrollingFace ||
                      revokingFace ||
                      Boolean(faceStatus?.enrolled && (faceStatus.sampleCount || 0) >= (faceStatus.maxSamples || 3))
                    }
                    onPress={() => {
                      setFaceMessage(null);
                      setFaceError(null);
                      setShowFaceConsent(true);
                    }}
                    accessibilityLabel="Enroll staff face"
                  >
                    <Icon as={ScanFace} size={15} className="text-primary-foreground me-1.5" />
                    <Text className="text-xs font-semibold text-primary-foreground">
                      {enrollingFace
                        ? 'Enrolling...'
                        : faceStatus?.enrolled && (faceStatus.sampleCount || 0) >= (faceStatus.maxSamples || 3)
                          ? `Max ${faceStatus.maxSamples || 3} Samples Enrolled`
                          : faceStatus?.enrolled
                            ? 'Add Face Sample'
                            : 'Enroll Face'}
                    </Text>
                  </Button>

                  {faceStatus?.enrolled ? (
                    <Button
                      variant="outline"
                      disabled={enrollingFace || revokingFace}
                      onPress={() => setIsRevokeFaceConfirmOpen(true)}
                      accessibilityLabel="Remove staff face profile"
                    >
                      <Icon as={Trash2} size={15} className="text-destructive" />
                    </Button>
                  ) : null}
                </View>

                {faceMessage ? (
                  <Text className="text-xs text-success dark:text-success mt-2">{faceMessage}</Text>
                ) : null}
                {faceError ? (
                  <Text className="text-xs text-destructive mt-2">{faceError}</Text>
                ) : null}
              </View>
            ) : null}

            {/* Contact & Account Specifications */}
            <View className="mb-4">
              <Text className="mb-2 px-1 text-micro font-bold uppercase tracking-widest text-muted-foreground">
                {'Contact & Communication'}
              </Text>
              <View className="rounded-2xl bg-card border border-border px-4 py-1 shadow-xs">
                <DetailRow label="Phone" value={member.phone} copyable />
                <DetailRow
                  label="Email"
                  value={member.email || 'Not provided'}
                  copyable={Boolean(member.email)}
                />
                <DetailRow
                  label="WhatsApp Notifications"
                  value={member.whatsappEnabled ? 'Enabled' : 'Disabled'}
                />
                {member.userId ? (
                  <DetailRow
                    label="Account Sync"
                    value="Linked & Active"
                    isLast
                  />
                ) : (
                  <DetailRow
                    label="Account Sync"
                    value="Standalone Profile"
                    isLast
                  />
                )}
              </View>
            </View>
          </View>
        )}

        {/* ================= TAB 2: ATTENDANCE ================= */}
        {activeTab === 'attendance' && (
          <View>
            {/* Metric Highlights */}
            <View className="mb-4 flex-row flex-wrap gap-2">
              <View className="min-w-[45%] flex-1 rounded-xl bg-muted p-3">
                <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground" numberOfLines={1}>
                  Total Sessions
                </Text>
                <Text className="mt-1 text-lg font-bold tracking-tight text-foreground">{attendanceMetrics.total}</Text>
              </View>
              <View className="min-w-[45%] flex-1 rounded-xl bg-muted p-3">
                <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground" numberOfLines={1}>
                  Completed
                </Text>
                <Text className="mt-1 text-lg font-bold tracking-tight text-success">
                  {attendanceMetrics.completed}
                </Text>
              </View>
              <View className="min-w-[45%] flex-1 rounded-xl bg-muted p-3">
                <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground" numberOfLines={1}>
                  Hours Logged
                </Text>
                <Text className="mt-1 text-lg font-bold tracking-tight text-primary-ink">{attendanceMetrics.totalHours}h</Text>
              </View>
              <View className="min-w-[45%] flex-1 rounded-xl bg-muted p-3">
                <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground" numberOfLines={1}>
                  Gate Status
                </Text>
                <Text
                  className={cn(
                    'mt-1 text-lg font-bold tracking-tight',
                    attendanceMetrics.currentlyOnSite ? 'text-warning' : 'text-muted-foreground'
                  )}
                >
                  {attendanceMetrics.currentlyOnSite ? 'On-Site' : 'Off-Site'}
                </Text>
              </View>
            </View>

            {/* Attendance History List */}
            <View className="mb-4">
              <Text className="mb-2 px-1 text-sm font-bold text-foreground">
                Gate Attendance Records ({attendanceRecords.length})
              </Text>

              {loadingAttendance ? (
                <View className="items-center justify-center gap-2 rounded-2xl bg-muted p-8">
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text className="text-xs font-medium text-muted-foreground">Loading attendance logs...</Text>
                </View>
              ) : attendanceRecords.length === 0 ? (
                <View className="items-center justify-center gap-2 rounded-2xl bg-muted p-6">
                  <Icon as={Clock} size={24} color={colors.subtle} />
                  <Text className="text-center text-xs font-medium text-muted-foreground">
                    No gate attendance logs recorded for this staff member.
                  </Text>
                </View>
              ) : (
                attendanceRecords.map((rec) => {
                  const isOpen = rec.status === 'Open';
                  return (
                    <View
                      key={rec._id}
                      className="mb-3 rounded-2xl bg-card border border-border p-4 shadow-xs"
                    >
                      <View className="mb-3 flex-row items-center justify-between gap-2">
                        <View className="min-w-0 flex-1 flex-row items-center gap-2">
                          <Icon as={Calendar} size={14} className="text-muted-foreground" />
                          <Text className="text-sm font-semibold text-foreground" numberOfLines={1}>
                            {formatDate(rec.checkInTime)}
                          </Text>
                        </View>
                        <StatusBadge
                          variant={isOpen ? 'warning' : 'success'}
                          label={isOpen ? 'In Progress' : 'Completed'}
                          size="sm"
                          className="self-center"
                        />
                      </View>

                      <View className="flex-row items-center justify-between rounded-xl bg-muted p-3">
                        <View className="min-w-0 flex-1">
                          <View className="flex-row items-center gap-1">
                            <Icon as={LogIn} size={12} className="text-success" />
                            <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">Entry</Text>
                          </View>
                          <Text className="mt-0.5 text-sm font-bold text-foreground">
                            {formatTime(rec.checkInTime)}
                          </Text>
                          <Text className="text-2xs font-medium text-muted-foreground" numberOfLines={2}>
                            {rec.checkInGate || 'Main Gate'}
                          </Text>
                        </View>

                        <View className="mx-2 h-8 w-px bg-border" />

                        <View className="min-w-0 flex-1">
                          <View className="flex-row items-center gap-1">
                            <Icon as={LogOut} size={12} className="text-primary" />
                            <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">Exit</Text>
                          </View>
                          <Text className="mt-0.5 text-sm font-bold text-foreground">
                            {isOpen ? 'On-Site' : formatTime(rec.checkOutTime)}
                          </Text>
                          <Text className="text-2xs font-medium text-muted-foreground" numberOfLines={2}>
                            {isOpen ? 'Active' : rec.exitGate || 'Main Gate'}
                          </Text>
                        </View>

                        <View className="mx-2 h-8 w-px bg-border" />

                        <View className="items-end">
                          <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">Duration</Text>
                          <Text className="mt-0.5 text-sm font-bold text-foreground">
                            {formatDuration(rec.durationMinutes, isOpen)}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </View>
        )}

        {/* ================= TAB 3: UNIT & ACTIVITIES ================= */}
        {activeTab === 'units_activities' && (
          <View>
            {/* Subsection A: Linked Units / Households */}
            <View className="mb-6">
              <Text className="mb-2 px-1 text-micro font-bold uppercase tracking-widest text-muted-foreground">
                {'Linked Units & Allocations'} ({associations.length})
              </Text>

              {loadingAssociations ? (
                <View className="items-center justify-center gap-2 rounded-2xl bg-muted p-6">
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text className="text-xs font-medium text-muted-foreground">Loading unit allocations...</Text>
                </View>
              ) : associations.length === 0 ? (
                <View className="items-center justify-center gap-2 rounded-2xl bg-muted p-5">
                  <Icon as={Home} size={22} color={colors.subtle} />
                  <Text className="text-center text-xs font-medium text-muted-foreground">
                    No household or unit allocations currently linked.
                  </Text>
                </View>
              ) : (
                associations.map((assoc) => (
                  <View
                    key={assoc._id}
                    className="mb-3 rounded-2xl bg-card border border-border p-4 shadow-xs"
                  >
                    <View className="flex-row items-center justify-between gap-2">
                      <View className="min-w-0 flex-1 flex-row items-center gap-2">
                        <Icon as={Building} size={16} className="text-primary" />
                        <Text className="shrink text-sm font-semibold text-foreground" numberOfLines={1}>
                          {assoc.villaId?.unitNumber
                            ? `Unit ${assoc.villaId.unitNumber}`
                            : 'Community Property'}
                        </Text>
                        {assoc.villaId?.blockOrBuilding ? (
                          <Text className="shrink text-xs font-medium text-muted-foreground" numberOfLines={2}>
                            ({assoc.villaId.blockOrBuilding})
                          </Text>
                        ) : null}
                      </View>
                      <StatusBadge
                        label={assoc.status}
                        variant={getAssociationStatusVariant(assoc.status)}
                        size="sm"
                        className="self-center"
                      />
                    </View>

                    <View className="mt-3 flex-row items-center justify-between gap-2 border-t border-border pt-3">
                      <Text className="min-w-0 flex-1 text-2xs font-medium text-muted-foreground" numberOfLines={2}>
                        {assoc.roleOrTrade || getDepartmentLabel(member) || 'General Service'}
                      </Text>
                      {assoc.accessSchedule?.days && assoc.accessSchedule.days.length > 0 ? (
                        <Text className="text-2xs font-medium text-muted-foreground">
                          {assoc.accessSchedule.days.slice(0, 3).join(', ')}
                          {assoc.accessSchedule.days.length > 3 ? '...' : ''}
                        </Text>
                      ) : (
                        <Text className="text-2xs font-medium text-muted-foreground">Full Access</Text>
                      )}
                    </View>
                  </View>
                ))
              )}
            </View>

            {/* Subsection B: Activity Timeline */}
            <View className="mb-4">
              <Text className="mb-2 px-1 text-micro font-bold uppercase tracking-widest text-muted-foreground">
                Staff Activity Timeline
              </Text>

              {timelineActivities.length === 0 ? (
                <View className="items-center justify-center gap-2 rounded-2xl bg-muted p-5">
                  <Icon as={History} size={22} color={colors.subtle} />
                  <Text className="text-center text-xs font-medium text-muted-foreground">
                    No recent activity records available.
                  </Text>
                </View>
              ) : (
                <View className="rounded-2xl bg-card border border-border px-4 pt-4 shadow-xs">
                  {timelineActivities.map((act, index) => {
                    const isLast = index === timelineActivities.length - 1;
                    return (
                      <View key={act.id} className="flex-row items-stretch">
                        {/* Timeline Icon / Dot */}
                        <View className="me-3 items-center">
                          <View
                            className={cn(
                              'h-7 w-7 items-center justify-center rounded-full',
                              act.type === 'entry'
                                ? 'bg-success-soft'
                                : act.type === 'exit'
                                ? 'bg-primary/10'
                                : 'bg-warning-soft'
                            )}
                          >
                            {act.type === 'entry' ? (
                              <Icon as={LogIn} size={13} className="text-success" />
                            ) : act.type === 'exit' ? (
                              <Icon as={LogOut} size={13} className="text-primary" />
                            ) : (
                              <Icon as={CheckCircle2} size={13} className="text-warning" />
                            )}
                          </View>
                          {!isLast && <View className="mt-1 w-0.5 flex-1 bg-border" />}
                        </View>

                        {/* Content */}
                        <View className="min-w-0 flex-1 pb-4">
                          <View className="flex-row items-center justify-between gap-2">
                            <Text className="min-w-0 flex-1 text-sm font-semibold text-foreground" numberOfLines={1}>
                              {act.title}
                            </Text>
                            <Text className="text-2xs font-medium text-muted-foreground">
                              {formatTime(act.timestamp)}
                            </Text>
                          </View>
                          <Text className="mt-0.5 text-xs font-medium text-muted-foreground">
                            {act.subtitle}
                          </Text>
                          <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">
                            {formatDate(act.timestamp)}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </View>
        )}

        {/* Action Row */}
        <View className="mt-1 flex-row gap-3">
          <ActionButton label="Close" intent="neutral" size="md" fill onPress={onClose} />
          {canManage && onEdit ? (
            <ActionButton
              label="Edit Profile"
              intent="primary"
              size="md"
              fill
              onPress={() => {
                onClose();
                onEdit();
              }}
            />
          ) : null}
        </View>
      </ScrollView>

      <ConfirmationModal
        visible={isRotateConfirmOpen}
        title="Revoke Gate Pass"
        message={`This immediately invalidates every QR pass issued to ${member.name}. Use it if their phone was lost or the pass was shared. A new pass is generated automatically.`}
        confirmLabel="Revoke & Reissue"
        cancelLabel="Cancel"
        variant="danger"
        loading={isRotating}
        onConfirm={handleRotateQr}
        onCancel={() => setIsRotateConfirmOpen(false)}
      />

      <ConfirmationModal
        visible={isRevokeFaceConfirmOpen}
        title="Remove Face Profile"
        message={`Delete ${member.name}'s encrypted face template? They can continue using their QR pass at the gate.`}
        confirmLabel="Remove"
        cancelLabel="Cancel"
        variant="danger"
        loading={revokingFace}
        onConfirm={handleRevokeFace}
        onCancel={() => setIsRevokeFaceConfirmOpen(false)}
      />

      <StaffFaceConsentSheet
        visible={showFaceConsent}
        staffName={member.name}
        onClose={() => setShowFaceConsent(false)}
        onConfirmConsent={() => {
          setShowFaceConsent(false);
          setShowFaceCamera(true);
        }}
      />

      <StaffCameraCaptureModal
        visible={showFaceCamera}
        title="Enroll Staff Face"
        hintText="Look straight at the camera in good light (1 person only)"
        onClose={() => setShowFaceCamera(false)}
        onCaptured={handleFaceCaptured}
      />

      <Modal
        supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
        visible={showAadhaarModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAadhaarModal(false)}
      >
        <View className="flex-1 bg-black/90 items-center justify-center p-4">
          <Pressable
            onPress={() => setShowAadhaarModal(false)}
            accessibilityRole="button"
            accessibilityLabel="Close Aadhaar preview"
            className="absolute top-12 right-5 z-10 h-10 w-10 items-center justify-center rounded-full bg-white/15"
          >
            <Icon as={X} size={22} className="text-white" />
          </Pressable>
          {member.aadhaarPhotoUrl ? (
            <Image
              source={{ uri: resolveStaffPhotoUrl(member.aadhaarPhotoUrl) }}
              resizeMode="contain"
              className="w-full h-3/4 rounded-xl"
            />
          ) : null}
        </View>
      </Modal>
    </BottomSheet>
  );
};

export default StaffDetailModal;
