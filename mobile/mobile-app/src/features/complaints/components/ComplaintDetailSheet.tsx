import React, { useState } from 'react';
import { View, ScrollView, Image, TouchableOpacity, Modal, Alert, Linking } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { TextInput } from '@/components/forms/TextInput';
import { DropdownSelect } from '@/components/forms/DropdownSelect';
import { Rating } from '@/components/common/Rating';
import { CheckCircle, Image as ImageIcon, X, MapPin, Clock, ShieldAlert, Sparkles, Phone, UserPlus, Play, Pause, CheckSquare, Send, XCircle } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cn } from '@/lib/utils';
import { AssignTechnicianSheet } from './AssignTechnicianSheet';
import { PriorityTag } from './PriorityTag';
import { ComplaintProgressBar } from './ComplaintProgressBar';
import { useComplaints } from '../hooks/useComplaints';
import { Complaint } from '../types';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { getImageUrl } from '@/src/utils/imageUrl';
import { getStatusDisplay, errorText } from '../utils/complaintStatus';

interface ComplaintDetailSheetProps {
  visible: boolean;
  complaint: Complaint | null;
  onClose: () => void;
  onAddComment?: (id: string, text: string) => Promise<any>;
  onConfirmCompletion?: (id: string, feedback?: any) => Promise<any>;
  onCancelTicket?: (id: string) => Promise<any>;
  onReopenTicket?: (id: string, remarks: string) => Promise<any>;
  onDeleteTicket?: (id: string) => Promise<any>;
  onAssignPress?: (complaint: Complaint) => void;
  onUpdateStatus?: (id: string, data: { status?: string; priority?: string; remarks?: string }) => Promise<any>;
  onAcceptAssignment?: (id: string) => Promise<any>;
  onRejectPress?: (complaint: Complaint) => void;
  onStartWork?: (id: string) => Promise<any>;
  onPauseWorkPress?: (complaint: Complaint) => void;
  onResumeWork?: (id: string) => Promise<any>;
  onCompleteWorkPress?: (complaint: Complaint) => void;
  isResident?: boolean;
  viewMode?: 'resident' | 'manager' | 'assignee';
}

export const ComplaintDetailSheet: React.FC<ComplaintDetailSheetProps> = ({
  visible,
  complaint,
  onClose,
  onAddComment,
  onConfirmCompletion,
  onCancelTicket,
  onReopenTicket,
  onDeleteTicket,
  onAssignPress,
  onUpdateStatus,
  onAcceptAssignment,
  onRejectPress,
  onStartWork,
  onPauseWorkPress,
  onResumeWork,
  onCompleteWorkPress,
  isResident = true,
  viewMode,
}) => {
  const effectiveViewMode = viewMode || (isResident ? 'resident' : 'manager');
  const { assignTechnician, updateStatus: hookUpdateStatus, acceptAssignment, startWork, resumeWork } = useComplaints();

  const [commentText, setCommentText] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  // The rating is optional and starts empty: nobody should submit 5 stars by accident.
  const [overallRating, setOverallRating] = useState(0);
  const [showRating, setShowRating] = useState(false);
  const [feedbackRemarks, setFeedbackRemarks] = useState('');
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  // Reopen/Delete State
  const [showReopenInput, setShowReopenInput] = useState(false);
  const [reopenRemarks, setReopenRemarks] = useState('');
  const [isSubmittingReopen, setIsSubmittingReopen] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isSubmittingDelete, setIsSubmittingDelete] = useState(false);

  // Status Update State
  const [isSubmittingCancel, setIsSubmittingCancel] = useState(false);

  const [showAssignSheet, setShowAssignSheet] = useState(false);
  const [showManagerUpdateModal, setShowManagerUpdateModal] = useState(false);
  const [newStatus, setNewStatus] = useState<string>(complaint?.status || 'Assigned');
  const [newPriority, setNewPriority] = useState<string>(complaint?.priority || 'Medium');
  const [managerRemarks, setManagerRemarks] = useState('');
  const [isSubmittingManagerUpdate, setIsSubmittingManagerUpdate] = useState(false);

  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const insets = useSafeAreaInsets();

  if (!complaint) return null;

  const handleSendComment = async () => {
    if (!commentText.trim() || !onAddComment) return;
    try {
      setIsSubmittingComment(true);
      await onAddComment(complaint._id, commentText);
      setCommentText('');
    } catch (err) {
      console.error('Failed to add comment:', err);
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleConfirmAndRate = async () => {
    if (!onConfirmCompletion) return;
    try {
      setIsSubmittingFeedback(true);
      setConfirmError(null);
      await onConfirmCompletion(complaint._id, {
        // Only send what the resident actually filled in.
        ...(overallRating > 0 ? { overallRating } : {}),
        ...(feedbackRemarks.trim() ? { remarks: feedbackRemarks.trim() } : {}),
      });
      onClose();
    } catch (err) {
      setConfirmError(errorText(err, 'Could not close the ticket. Please try again.'));
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  const handleCancelTicketAction = async () => {
    if (!onCancelTicket) return;
    try {
      setIsSubmittingCancel(true);
      await onCancelTicket(complaint._id);
      onClose();
    } catch (err) {
      console.error('Failed to cancel ticket:', err);
    } finally {
      setIsSubmittingCancel(false);
    }
  };

  const handleReopenTicketAction = async () => {
    if (!onReopenTicket || reopenRemarks.trim().length < 5) return;
    try {
      setIsSubmittingReopen(true);
      setConfirmError(null);
      await onReopenTicket(complaint._id, reopenRemarks.trim());
      setShowReopenInput(false);
      setReopenRemarks('');
      onClose();
    } catch (err) {
      setConfirmError(errorText(err, 'Could not reopen the ticket. Please try again.'));
    } finally {
      setIsSubmittingReopen(false);
    }
  };

  const handleDeleteTicketAction = async () => {
    if (!onDeleteTicket) return;
    try {
      setIsSubmittingDelete(true);
      await onDeleteTicket(complaint._id);
      setShowDeleteConfirm(false);
      // Wait a bit before closing the sheet so the list has time to update
      setTimeout(() => {
        onClose();
      }, 300);
    } catch (error) {
      console.error(error);
    } finally {
      setIsSubmittingDelete(false);
    }
  };

  const handleManagerStatusUpdate = async () => {
    const statusHandler = onUpdateStatus || hookUpdateStatus;
    try {
      setIsSubmittingManagerUpdate(true);
      await statusHandler(complaint._id, {
        status: newStatus,
        priority: newPriority as any,
        remarks: managerRemarks.trim() || undefined,
      });
      setShowManagerUpdateModal(false);
      setManagerRemarks('');
      onClose();
    } catch (err) {
      console.error('Failed to update status:', err);
      Alert.alert('Error', 'Failed to update ticket status');
    } finally {
      setIsSubmittingManagerUpdate(false);
    }
  };

  const handleManagerEscalate = async () => {
    const statusHandler = onUpdateStatus || hookUpdateStatus;
    try {
      setIsSubmittingManagerUpdate(true);
      await statusHandler(complaint._id, {
        status: 'Escalated',
        remarks: 'Escalated by facility manager',
      });
      onClose();
    } catch (err) {
      console.error('Failed to escalate ticket:', err);
    } finally {
      setIsSubmittingManagerUpdate(false);
    }
  };

  const handleCallResident = (mobile?: string) => {
    if (!mobile) return;
    const cleanMobile = mobile.replace(/[^0-9+]/g, '');
    if (!cleanMobile) return;
    Linking.openURL(`tel:${cleanMobile}`).catch(() => {});
  };

  const isPendingResidentConfirmation =
    complaint.status === 'Completed' ||
    complaint.status === 'Work Completed' ||
    complaint.status === 'Waiting For Resident Confirmation';
  const isClosed = complaint.status === 'Closed' || complaint.status === 'Cancelled';
  const completionProof = [...(complaint.timeline || [])]
    .reverse()
    .find((item: any) => item?.action === 'Work Completed') as any;
  const statusDisplay = getStatusDisplay(complaint.status, effectiveViewMode === 'resident' ? 'resident' : 'staff');
  const isOpenState = ['Submitted', 'Open', 'Waiting For Assignment'].includes(complaint.status as string);
  const isUnassigned = !complaint.assignedTechnicianName && !complaint.vendor;

  const locationStr = [
    complaint.location?.flat ? `Flat ${complaint.location.flat}` : null,
    complaint.location?.building,
    complaint.location?.tower ? `Tower ${complaint.location.tower}` : null,
    complaint.location?.commonArea,
  ]
    .filter(Boolean)
    .join(', ');

  const commentsList: any[] = (complaint as any).comments || [];

  const overlineClass = 'text-2xs font-bold uppercase tracking-wider text-muted-foreground text-start';
  const metaLabelClass = 'text-xs font-medium text-muted-foreground';
  const metaValueClass = 'min-w-0 flex-1 text-right text-xs font-semibold text-foreground';

  // Technician actions stay pinned in the sheet footer so they are reachable at any scroll position.
  const assigneeFooter =
    effectiveViewMode === 'assignee' ? (
      <View className="gap-2">
        <Text className={overlineClass}>Technician Quick Actions</Text>

        <View className="flex-row flex-wrap items-center gap-2">
          {complaint.status === 'Waiting For Acceptance' && (
            <>
              <Button
                variant="destructive-outline"
                size="sm"
                leftIcon={XCircle}
                onPress={() => {
                  if (onRejectPress) onRejectPress(complaint);
                }}
              >
                Decline
              </Button>

              <Button
                variant="default"
                size="sm"
                leftIcon={Send}
                onPress={async () => {
                  const handler = onAcceptAssignment || acceptAssignment;
                  await handler(complaint._id);
                  onClose();
                }}
                className="flex-1"
              >
                Accept Job
              </Button>
            </>
          )}

          {(complaint.status === 'Accepted' || complaint.status === 'Assigned') && (
            <Button
              variant="success"
              size="sm"
              leftIcon={Play}
              onPress={async () => {
                const handler = onStartWork || startWork;
                await handler(complaint._id);
                onClose();
              }}
              className="flex-1"
            >
              Start Work
            </Button>
          )}

          {complaint.status === 'In Progress' && (
            <>
              <Button
                variant="warning"
                size="sm"
                leftIcon={Pause}
                onPress={() => {
                  if (onPauseWorkPress) onPauseWorkPress(complaint);
                }}
              >
                Pause
              </Button>

              <Button
                variant="success"
                size="sm"
                leftIcon={CheckSquare}
                onPress={() => {
                  if (onCompleteWorkPress) onCompleteWorkPress(complaint);
                }}
                className="flex-1"
              >
                Mark Completed
              </Button>
            </>
          )}

          {(complaint.status === 'On Hold' || complaint.status === 'Paused') && (
            <Button
              variant="default"
              size="sm"
              leftIcon={Play}
              onPress={async () => {
                const handler = onResumeWork || resumeWork;
                await handler(complaint._id);
                onClose();
              }}
              className="flex-1"
            >
              Resume Work
            </Button>
          )}

          {(complaint.status === 'Assigned' || complaint.status === 'Waiting For Acceptance') && (
            <Button
              variant="destructive-outline"
              size="sm"
              leftIcon={XCircle}
              onPress={() => {
                if (onRejectPress) onRejectPress(complaint);
                else onClose();
              }}
            >
              Decline Job
            </Button>
          )}
        </View>

        <Button variant="ghost" size="sm" onPress={onClose}>
          Close Sheet
        </Button>
      </View>
    ) : undefined;

  return (
    <>
      <BottomSheet
        visible={visible}
        onClose={onClose}
        title={`Ticket #${complaint.complaintNumber}`}
        footer={assigneeFooter}
      >
        <View className="gap-5 pb-8 pt-1">
          {/* HEADER: status (filled badge) vs priority (outline tag), title, description */}
          <View className="gap-3">
            <View className="flex-row flex-wrap items-center gap-2">
              <StatusBadge label={statusDisplay.label} variant={statusDisplay.variant} dot />
              <PriorityTag priority={complaint.priority} />
            </View>

            <ComplaintProgressBar complaint={complaint} />

            <View>
              <Text
                accessibilityRole="header"
                className="text-lg font-bold tracking-tight text-foreground text-start"
              >
                {complaint.title}
              </Text>
              <Text className="mt-1 text-sm font-medium leading-snug text-muted-foreground text-start">
                {complaint.description || 'No additional description provided.'}
              </Text>
            </View>
          </View>

          {/* Resident Contact & Flat Location Info Bar */}
          <View className="flex-row items-center gap-3 rounded-xl bg-info-soft p-3">
            <View className="min-w-0 flex-1">
              <Text className="mb-1 text-micro font-bold uppercase tracking-widest text-info text-start">
                RESIDENT INFO & LOCATION
              </Text>
              <Text className="text-sm font-semibold text-foreground text-start">
                {complaint.residentName || 'Building Resident'}
              </Text>

              {locationStr ? (
                <View className="mt-1 flex-row items-center gap-1">
                  <Icon as={MapPin} size={12} className="text-primary" />
                  <Text className="flex-1 text-xs font-semibold text-primary-ink text-start">
                    {locationStr}
                  </Text>
                </View>
              ) : null}

              {complaint.residentMobile ? (
                <Text className="mt-0.5 text-2xs font-medium text-muted-foreground text-start">
                  {complaint.residentMobile}
                </Text>
              ) : null}
            </View>

            {complaint.residentMobile ? (
              <Button
                variant="default"
                size="sm"
                leftIcon={Phone}
                onPress={() => handleCallResident(complaint.residentMobile)}
                className="shrink-0"
              >
                Call
              </Button>
            ) : null}
          </View>

          {/* Metadata */}
          <View className="rounded-xl bg-muted px-3">
            <View className="flex-row items-center justify-between gap-3 py-3">
              <Text className={metaLabelClass}>Category</Text>
              <Text className={metaValueClass}>
                {complaint.category}{complaint.subCategory ? ` / ${complaint.subCategory}` : ''}
              </Text>
            </View>

            <View className="h-px bg-border" />
            <View className="flex-row items-center justify-between gap-3 py-3">
              <Text className={metaLabelClass}>Created Date</Text>
              <Text className={metaValueClass}>
                {new Date(complaint.createdAt).toLocaleString()}
              </Text>
            </View>

            {complaint.preferredVisitDate ? (
              <>
                <View className="h-px bg-border" />
                <View className="flex-row items-center justify-between gap-3 py-3">
                  <Text className={metaLabelClass}>Preferred Visit Schedule</Text>
                  <Text className="min-w-0 flex-1 text-right text-xs font-semibold text-primary-ink">
                    {new Date(complaint.preferredVisitDate).toLocaleDateString()} {complaint.preferredVisitTime || ''}
                  </Text>
                </View>
              </>
            ) : null}

            {complaint.slaDueDate ? (
              <>
                <View className="h-px bg-border" />
                <View className="flex-row items-center justify-between gap-3 py-3">
                  <Text className={metaLabelClass}>SLA Target Due Date</Text>
                  <Text className="min-w-0 flex-1 text-right text-xs font-semibold text-warning">
                    {new Date(complaint.slaDueDate).toLocaleString()}
                  </Text>
                </View>
              </>
            ) : null}

            {locationStr ? (
              <>
                <View className="h-px bg-border" />
                <View className="flex-row items-center justify-between gap-3 py-3">
                  <Text className={metaLabelClass}>Location</Text>
                  <Text className={metaValueClass}>{locationStr}</Text>
                </View>
              </>
            ) : null}

            <View className="h-px bg-border" />
            <View className="flex-row items-center justify-between gap-3 py-3">
              <Text className={metaLabelClass}>Assigned Technician</Text>
              <Text className={metaValueClass}>
                {complaint.assignedTechnicianName || complaint.vendor || 'Unassigned'}
              </Text>
            </View>
          </View>

          {/* Photo Evidence Gallery */}
          {complaint.attachments && complaint.attachments.length > 0 ? (
            <View className="gap-2">
              <View className="flex-row items-center gap-2">
                <Icon as={ImageIcon} size={14} className="text-muted-foreground" />
                <Text className={overlineClass}>
                  Photo Evidence ({complaint.attachments.length})
                </Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row py-1" keyboardShouldPersistTaps="handled">
                {complaint.attachments.map((imgUrl, idx) => (
                  <TouchableOpacity
                    key={idx}
                    activeOpacity={0.8}
                    onPress={() => setPreviewImageUrl(imgUrl)}
                    accessibilityRole="imagebutton"
                    accessibilityLabel={`View photo ${idx + 1}`}
                    className="me-2 h-16 w-16 overflow-hidden rounded-xl bg-muted"
                  >
                    <Image accessible accessibilityLabel="Complaint photo" source={{ uri: getImageUrl(imgUrl) }} className="h-full w-full object-cover" />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          ) : null}

          {/* 1. FACILITY MANAGER QUICK ACTION CONTROLS */}
          {effectiveViewMode === 'manager' && (
            <>
              <View className="h-px bg-border" />
              <View className="gap-3">
                <Text className={overlineClass}>Manager Quick Actions</Text>

                <View className="flex-row items-center gap-2">
                  <Button
                    variant="default"
                    size="sm"
                    leftIcon={UserPlus}
                    onPress={() => {
                      if (onAssignPress) {
                        onClose();
                        onAssignPress(complaint);
                      } else {
                        setShowAssignSheet(true);
                      }
                    }}
                    className="flex-1"
                  >
                    Assign Staff
                  </Button>

                  <Button
                    variant={showManagerUpdateModal ? 'warning-solid' : 'outline'}
                    size="sm"
                    leftIcon={Clock}
                    onPress={() => setShowManagerUpdateModal(!showManagerUpdateModal)}
                    className="flex-1"
                  >
                    {showManagerUpdateModal ? 'Close Form' : 'Update Status'}
                  </Button>

                  {complaint.status !== 'Escalated' ? (
                    <Button
                      variant="destructive-outline"
                      size="icon"
                      leftIcon={ShieldAlert}
                      onPress={handleManagerEscalate}
                      accessibilityLabel="Escalate ticket"
                    />
                  ) : null}
                </View>
              </View>
            </>
          )}

          {/* STATUS UPDATE FORM EXPANSION */}
          {effectiveViewMode === 'manager' && showManagerUpdateModal && (
            <View className="gap-3 rounded-2xl border border-warning/20 bg-warning-soft p-4">
              <Text className="text-2xs font-bold uppercase tracking-wider text-warning text-start">
                Update Ticket Status & Priority
              </Text>

              <DropdownSelect
                label="Ticket Status"
                value={newStatus}
                options={[
                  { label: 'Assigned', value: 'Assigned' },
                  { label: 'In Progress', value: 'In Progress' },
                  { label: 'On Hold / Pending Parts', value: 'On Hold' },
                  { label: 'Work Completed', value: 'Work Completed' },
                  { label: 'Closed / Resolved', value: 'Closed' },
                ]}
                onValueChange={(val) => setNewStatus(val)}
              />

              <DropdownSelect
                label="Priority Level"
                value={newPriority}
                options={[
                  { label: 'Low', value: 'Low' },
                  { label: 'Medium', value: 'Medium' },
                  { label: 'High', value: 'High' },
                  { label: 'Critical', value: 'Critical' },
                ]}
                onValueChange={(val) => setNewPriority(val as any)}
              />

              <TextInput
                label="Manager Remarks / Instructions"
                placeholder="Enter internal manager notes..."
                value={managerRemarks}
                onChangeText={setManagerRemarks}
                multiline
                numberOfLines={2}
              />

              <Button
                variant="warning-solid"
                size="default"
                loading={isSubmittingManagerUpdate}
                onPress={handleManagerStatusUpdate}
                className="mt-1"
              >
                Apply Status Change
              </Button>
            </View>
          )}

          {/* RESIDENT RATING & FEEDBACK VERIFICATION SECTION */}
          {complaint.feedback && (complaint.feedback.overallRating || complaint.feedback.remarks) ? (
            <View className="gap-3 rounded-2xl border border-success/20 bg-success-soft p-4">
              <View className="flex-row items-center justify-between gap-2">
                <View className="min-w-0 flex-1 flex-row items-center gap-2">
                  <Icon as={Sparkles} size={14} className="text-success" />
                  <Text className="flex-1 text-2xs font-bold uppercase tracking-wider text-success text-start">
                    Resident Verification & Rating
                  </Text>
                </View>
                <StatusBadge label="Confirmed" variant="success" />
              </View>

              <View className="gap-3">
                <View className="flex-row items-center justify-between gap-3">
                  <Text className="min-w-0 flex-1 text-xs font-semibold text-foreground">Overall Satisfaction</Text>
                  <Rating rating={complaint.feedback.overallRating || (complaint.feedback as any).rating || 5} size={16} />
                </View>

                {complaint.feedback.technicianRating ? (
                  <View className="flex-row items-center justify-between gap-3">
                    <Text className="min-w-0 flex-1 text-xs font-medium text-muted-foreground">Technician Professionalism</Text>
                    <Rating rating={complaint.feedback.technicianRating} size={14} />
                  </View>
                ) : null}

                {complaint.feedback.cleanlinessRating ? (
                  <View className="flex-row items-center justify-between gap-3">
                    <Text className="min-w-0 flex-1 text-xs font-medium text-muted-foreground">Work Cleanliness</Text>
                    <Rating rating={complaint.feedback.cleanlinessRating} size={14} />
                  </View>
                ) : null}

                {complaint.feedback.remarks ? (
                  <View className="mt-1 border-t border-success/20 pt-3">
                    <Text className="text-xs font-medium italic text-foreground text-start">"{complaint.feedback.remarks}"</Text>
                  </View>
                ) : null}
              </View>
            </View>
          ) : null}

          {/* RESIDENT: work finished, please confirm or reopen */}
          {effectiveViewMode === 'resident' && isPendingResidentConfirmation && (
            <View className="gap-3 rounded-2xl border border-warning/20 bg-warning-soft p-4">
              <View className="flex-row items-start gap-3">
                <Icon as={Sparkles} size={18} className="mt-0.5 text-warning" />
                <View className="min-w-0 flex-1">
                  <Text className="text-base font-bold text-foreground text-start">
                    Work finished. Is it fixed?
                  </Text>
                  <Text className="mt-0.5 text-xs font-medium text-muted-foreground text-start">
                    {(complaint.assignedTechnicianName || 'The assigned employee')} marked this complete.
                    Please check and confirm.
                  </Text>
                </View>
              </View>

              {/* What the employee reported */}
              {completionProof && (completionProof.remarks || (completionProof.attachments || []).length > 0) ? (
                <View className="gap-2 rounded-xl bg-card p-3">
                  <Text className={overlineClass}>Work report</Text>
                  {completionProof.remarks ? (
                    <Text className="text-xs font-medium text-foreground text-start">{completionProof.remarks}</Text>
                  ) : null}
                  {(completionProof.attachments || []).length > 0 ? (
                    <View className="flex-row flex-wrap gap-2">
                      {(completionProof.attachments || []).map((url: string, i: number) => (
                        <TouchableOpacity
                          key={`${url}-${i}`}
                          activeOpacity={0.8}
                          onPress={() => setPreviewImageUrl(url)}
                          accessibilityRole="imagebutton"
                          accessibilityLabel={`View work photo ${i + 1}`}
                        >
                          <Image
                            accessible accessibilityLabel="Complaint photo"
                            source={{ uri: getImageUrl(url) }}
                            className="h-[4.5rem] w-[4.5rem] rounded-lg bg-muted"
                            resizeMode="cover"
                          />
                        </TouchableOpacity>
                      ))}
                    </View>
                  ) : null}
                </View>
              ) : null}

              {confirmError ? (
                <Text accessibilityRole="alert" className="text-xs font-semibold text-danger text-start">{confirmError}</Text>
              ) : null}

              {!showReopenInput ? (
                <>
                  {showRating ? (
                    <View className="gap-2 rounded-xl bg-card p-3">
                      <Text className="text-xs font-semibold text-foreground text-start">How was the service?</Text>
                      <Rating rating={overallRating} onRatingChange={setOverallRating} size={24} />
                      <TextInput
                        accessibilityLabel={"How was the service?"}
                        placeholder="Add a comment (optional)"
                        value={feedbackRemarks}
                        onChangeText={setFeedbackRemarks}
                        multiline
                        numberOfLines={2}
                      />
                    </View>
                  ) : (
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => setShowRating(true)}
                      accessibilityRole="button"
                      className="min-h-touch items-center justify-center"
                    >
                      <Text className="text-center text-xs font-bold text-warning">
                        Rate the service (optional)
                      </Text>
                    </TouchableOpacity>
                  )}

                  <Button
                    variant="success"
                    size="default"
                    loading={isSubmittingFeedback}
                    onPress={handleConfirmAndRate}
                  >
                    Yes, it is fixed: close ticket
                  </Button>
                  {onReopenTicket ? (
                    <Button
                      variant="destructive-outline"
                      size="default"
                      onPress={() => {
                        setConfirmError(null);
                        setShowReopenInput(true);
                      }}
                    >
                      No, it is not fixed
                    </Button>
                  ) : null}
                  <Text className="text-center text-2xs font-medium text-muted-foreground">
                    No reply? The ticket closes automatically after a few days.
                  </Text>
                </>
              ) : (
                <View className="gap-2 rounded-xl bg-card p-3">
                  <Text className="text-xs font-semibold text-foreground text-start">What is still not fixed?</Text>
                  <TextInput
                    accessibilityLabel={"What is still not fixed?"}
                    placeholder="e.g. The tap is still leaking under the sink"
                    value={reopenRemarks}
                    onChangeText={setReopenRemarks}
                    multiline
                    numberOfLines={3}
                  />
                  <View className="flex-row items-center justify-end gap-2">
                    <Button variant="ghost" size="sm" onPress={() => setShowReopenInput(false)}>
                      Back
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      loading={isSubmittingReopen}
                      disabled={reopenRemarks.trim().length < 5}
                      onPress={handleReopenTicketAction}
                    >
                      Send back to employee
                    </Button>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* STAFF / MANAGER: nothing to do, the resident has the next move */}
          {effectiveViewMode !== 'resident' && isPendingResidentConfirmation && (
            <View className="flex-row items-center gap-3 rounded-xl border border-warning/20 bg-warning-soft p-3">
              <Icon as={Clock} size={16} className="text-warning" />
              <Text className="flex-1 text-xs font-medium text-foreground text-start">
                Work submitted. Waiting for the resident to confirm. It closes automatically if they do not reply.
              </Text>
            </View>
          )}

          <View className="h-px bg-border" />

          {/* ACTIVITY TIMELINE FLOW */}
          <View className="gap-3">
            <Text className={overlineClass}>
              Activity Timeline Flow ({complaint.timeline?.length || 1} Steps)
            </Text>

            <View>
              {complaint.timeline && complaint.timeline.length > 0 ? (
                complaint.timeline.map((item, idx) => {
                  const isLastStep = idx >= (complaint.timeline?.length || 1) - 1;
                  return (
                    <View key={idx} className="flex-row gap-3">
                      <View className="items-center">
                        <View className="h-7 w-7 items-center justify-center rounded-full bg-primary/10">
                          <Icon as={CheckCircle} size={14} className="text-primary" />
                        </View>
                        {!isLastStep && <View className="my-1 w-px flex-1 bg-border" />}
                      </View>
                      <View className={cn('min-w-0 flex-1 pt-1', isLastStep ? 'pb-0' : 'pb-4')}>
                        <View className="flex-row items-start justify-between gap-2">
                          <Text className="min-w-0 flex-1 text-sm font-semibold text-foreground text-start">
                            {item.status || item.action}
                          </Text>
                          <Text className="text-2xs font-medium text-muted-foreground">
                            {item.date ? new Date(item.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                          </Text>
                        </View>
                        {item.remarks ? (
                          <Text className="mt-1 text-xs font-medium text-muted-foreground text-start">{item.remarks}</Text>
                        ) : null}
                        {item.userName ? (
                          <Text className="mt-1 text-2xs font-semibold text-foreground text-start">
                            By {item.userName} {item.userRole ? `(${item.userRole})` : ''}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  );
                })
              ) : (
                <View className="flex-row gap-3">
                  <View className="h-7 w-7 items-center justify-center rounded-full bg-primary/10">
                    <Icon as={CheckCircle} size={14} className="text-primary" />
                  </View>
                  <View className="min-w-0 flex-1 pt-1">
                    <Text className="text-sm font-semibold text-foreground text-start">Ticket Created</Text>
                    <Text className="mt-1 text-xs font-medium text-muted-foreground text-start">Complaint ticket initiated.</Text>
                  </View>
                </View>
              )}
            </View>
          </View>

          <View className="h-px bg-border" />

          {/* COMMENTS & DISCUSSION LOG */}
          <View className="gap-3">
            <Text className={overlineClass}>
              Internal Comments & Activity Notes
            </Text>

            {commentsList && commentsList.length > 0 ? (
              <View className="gap-2">
                {commentsList.map((c: any, idx: number) => (
                  <View key={idx} className="gap-1 rounded-xl bg-muted p-3">
                    <View className="flex-row items-start justify-between gap-2">
                      <Text className="min-w-0 flex-1 text-xs font-semibold text-foreground text-start">
                        {c.userName || 'Staff Member'} {c.userRole ? `(${c.userRole})` : ''}
                      </Text>
                      <Text className="text-2xs font-medium text-muted-foreground">
                        {c.createdAt ? new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                      </Text>
                    </View>
                    <Text className="text-xs font-medium leading-snug text-muted-foreground text-start">{c.comment}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text className="text-xs font-medium italic text-muted-foreground text-start">No internal notes added yet.</Text>
            )}

            <View className="gap-2">
              <TextInput
                accessibilityLabel={"Comment or work note"}
                placeholder="Write a comment or internal work note..."
                value={commentText}
                onChangeText={setCommentText}
                multiline
                numberOfLines={2}
              />
              <Button
                variant="default"
                size="sm"
                loading={isSubmittingComment}
                onPress={handleSendComment}
                className="self-end px-4"
              >
                Add Comment
              </Button>
            </View>
          </View>

          {/* RESIDENT CANCEL / REOPEN ACTIONS */}
          {effectiveViewMode === 'resident' && (
            <View className="gap-2">
              {isOpenState ? (
                <Button
                  variant="destructive-outline"
                  size="default"
                  loading={isSubmittingCancel}
                  onPress={handleCancelTicketAction}
                >
                  Cancel Complaint Request
                </Button>
              ) : null}

              {['Closed', 'Cancelled'].includes(complaint.status) ? (
                <View className="gap-2">
                  {!showReopenInput ? (
                    <View className="flex-row items-center gap-2">
                      {complaint.status === 'Closed' ? (
                        <Button
                          variant="warning"
                          size="default"
                          onPress={() => setShowReopenInput(true)}
                          className="flex-1"
                        >
                          Reopen this complaint
                        </Button>
                      ) : null}

                      {onDeleteTicket && (
                        <Button
                          variant="destructive-outline"
                          size="default"
                          onPress={() => setShowDeleteConfirm(true)}
                          className="flex-1"
                        >
                          Delete Ticket
                        </Button>
                      )}
                    </View>
                  ) : (
                    <View className="gap-2 rounded-2xl border border-warning/20 bg-warning-soft p-3">
                      <Text className="text-xs font-semibold text-foreground text-start">
                        Reason for Reopening Ticket
                      </Text>
                      <TextInput
                        accessibilityLabel={"Reason for Reopening Ticket"}
                        placeholder="Explain why the issue was not completely resolved..."
                        value={reopenRemarks}
                        onChangeText={setReopenRemarks}
                        multiline
                        numberOfLines={2}
                      />
                      <View className="flex-row items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onPress={() => setShowReopenInput(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          variant="warning-solid"
                          size="sm"
                          loading={isSubmittingReopen}
                          onPress={handleReopenTicketAction}
                        >
                          Confirm Reopen
                        </Button>
                      </View>
                    </View>
                  )}
                </View>
              ) : null}
            </View>
          )}
        </View>
      </BottomSheet>

      {/* DELETE CONFIRMATION MODAL */}
      <ConfirmationModal
        visible={showDeleteConfirm}
        onCancel={() => !isSubmittingDelete && setShowDeleteConfirm(false)}
        onConfirm={handleDeleteTicketAction}
        loading={isSubmittingDelete}
        title="Delete Ticket?"
        message="Are you sure you want to delete this ticket? This action cannot be undone."
        confirmLabel="Yes, Delete Ticket"
        cancelLabel="Cancel"
        variant="danger"
      />

      {/* Internal Manager Assign Technician Fallback Drawer */}
      <AssignTechnicianSheet
        visible={showAssignSheet}
        complaint={complaint}
        onClose={() => setShowAssignSheet(false)}
        onAssign={async (id, payload) => {
          await assignTechnician(id, payload);
          setShowAssignSheet(false);
          onClose();
        }}
      />

      {/* FULLSCREEN PHOTO PREVIEW MODAL */}
      <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={!!previewImageUrl} transparent animationType="fade" onRequestClose={() => setPreviewImageUrl(null)}>
        <View className="flex-1 bg-black/90 items-center justify-center p-4">
          <TouchableOpacity
            onPress={() => setPreviewImageUrl(null)}
            accessibilityRole="button"
            accessibilityLabel="Close photo preview"
            className="absolute right-4 h-11 w-11 items-center justify-center rounded-full bg-white/20"
            style={{ top: Math.max(insets.top, 12) + 8 }}
          >
            <Icon as={X} size={24} className="text-white" />
          </TouchableOpacity>
          {previewImageUrl ? (
            <Image accessible accessibilityLabel="Complaint photo" source={{ uri: getImageUrl(previewImageUrl) }} className="w-full h-4/6 object-contain rounded-2xl" />
          ) : null}
        </View>
      </Modal>
    </>
  );
};

export default ComplaintDetailSheet;
