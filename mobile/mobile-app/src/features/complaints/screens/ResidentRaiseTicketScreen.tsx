import { useBackInterceptor } from '@/components/navigation/useBackInterceptor';
import { useKeyboard } from '@/components/layout/useKeyboard';
import { SubmitStatusButton } from '@/components/ui/SubmitStatusButton';
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { confirmPickerDisclosure } from '@/src/utils/pickerDisclosure';
import { View, ScrollView, Alert, Pressable, Platform, Image as RNImage, Keyboard } from 'react-native';
import Animated from 'react-native-reanimated';
import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SuccessToast } from '@/components/feedback/SuccessToast';
import { useSelector } from 'react-redux';
import * as ImagePicker from 'expo-image-picker';
import { prepareImageForUpload } from '@/src/utils/imageUpload';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { TextInput } from '@/components/forms/TextInput';
import { DropdownSelect } from '@/components/forms/DropdownSelect';
import { DatePicker } from '@/components/common/DatePicker';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { Button } from '@/components/ui/button';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { EnterView, PressableScale, enter } from '@/lib/theme';
import { cn } from '@/lib/utils';
import {
  Camera,
  Image as ImageIcon,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  X
} from 'lucide-react-native';
import { useComplaints } from '../hooks/useComplaints';
import complaintService from '../services/complaintService';
import { isRetryableSendError, queueComplaint } from '../services/complaintOfflineQueue';
import { getNetworkStatus } from '@/src/services/networkStatus';
import * as Crypto from 'expo-crypto';
import { useTranslation } from '@/src/utils/i18n';
import { useFormErrorFocus } from '@/src/hooks/useFormErrorFocus';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
interface PhotoAttachment {
  uri: string;
  name: string;
  type: string;
  file?: any;
}

const CATEGORY_OPTIONS = [
  { label: 'Plumbing & Water', value: 'Plumbing' },
  { label: 'Electrical & Lighting', value: 'Electrical' },
  { label: 'Carpentry & Woodwork', value: 'Carpentry' },
  { label: 'Elevator & Lifts', value: 'Elevators' },
  { label: 'Air Conditioning / HVAC', value: 'AC & HVAC' },
  { label: 'Security & Access Gate', value: 'Security' },
  { label: 'Housekeeping & Cleaning', value: 'Housekeeping' },
  { label: 'Parking & Vehicles', value: 'Parking' },
  { label: 'Amenities & Facilities', value: 'Amenities' },
  { label: 'Gardening & Landscaping', value: 'Landscaping' },
  { label: 'Others (Please Specify)', value: 'Others' },
];

const SUGGESTED_ISSUES_MAP: Record<string, string[]> = {
  Plumbing: [
    'Kitchen Tap Leakage',
    'Bathroom Tap Leakage',
    'Flush Tank Not Working',
    'Washbasin Pipe Blocked',
    'Kitchen Sink Blocked',
    'No Water Supply in Bathroom',
    'Low Water Pressure',
    'Pipe Burst in Utility',
  ],
  Electrical: [
    'Power Outage in Flat',
    'MCB Tripping Frequently',
    'Tube Light Replacement',
    'Fan Regulator Not Working',
    'Switch Board Sparking',
    'Socket Not Working',
    'Intercom Dead',
    'Door Bell Not Working',
  ],
  Carpentry: [
    'Main Door Handle Broken',
    'Cabinet Hinge Loose',
    'Window Latch Stuck',
    'Wooden Door Swollen',
    'Drawer Track Damaged',
  ],
  Elevators: [
    'Lift Stuck',
    'Lift Making Noise',
    'Lift Fan Not Working',
    'Lift Light Not Working',
    'Lift Buttons Unresponsive',
  ],
  'AC & HVAC': [
    'AC Water Leakage',
    'AC Cooling Low',
    'AC Making Loud Noise',
    'Remote Control Not Responding',
  ],
  Security: [
    'Guard Not Present at Gate',
    'Unattended Delivery Package',
    'Visitor Allowed Without Approval',
    'Main Gate Boom Barrier Broken',
  ],
  Housekeeping: [
    'Corridor Not Swept',
    'Garbage Not Collected',
    'Dustbin Smelling in Lobby',
    'Staircase Dirty',
    'Lift Not Cleaned',
  ],
  Parking: [
    'Someone Parked in My Slot',
    'Unknown Vehicle in Visitor Parking',
    'Car Wash Area Dirty',
    'Basement Light Not Working',
  ],
  Amenities: [
    'Gym AC Not Working',
    'Treadmill Belt Broken',
    'Swimming Pool Water Unclean',
    'Badminton Court Net Torn',
  ],
  Landscaping: [
    'Plants Drying in Garden',
    'Grass Needs Trimming',
    'Sprinkler Broken',
    'Mosquito Fogging Required',
  ],
};

export function ResidentRaiseTicketScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ category?: string }>();
  const { t, translateText } = useTranslation();
  const { createComplaint, error, clearErrors } = useComplaints();

  // Auto-populate resident location from Redux auth user profile
  const authUser = useSelector((state: any) => state.auth?.user);
  const defaultFlat = authUser?.villaNumber || authUser?.flat || '';
  const defaultBuilding = authUser?.villaBlock || authUser?.building || authUser?.block || '';
  const defaultName = authUser?.username || authUser?.name || authUser?.firstName || '';

  // 3-Step Guided Wizard Form State
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [category, setCategory] = useState<string>(
    params.category && typeof params.category === 'string' ? params.category : 'Plumbing'
  );

  useEffect(() => {
    if (params.category && typeof params.category === 'string') {
      setCategory(params.category);
    }
  }, [params.category]);

  const [customCategory, setCustomCategory] = useState('');
  const [title, setTitle] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ title?: string; customCategory?: string }>({});
  const { scrollViewRef, setFieldRef, setInputRef, focusFirstError } = useFormErrorFocus();
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<'Low' | 'Medium' | 'High' | 'Critical'>('Medium');
  const [preferredVisitDate, setPreferredVisitDate] = useState<Date | null>(null);
  const [preferredVisitTime, setPreferredVisitTime] = useState('Morning (09:00 AM - 12:00 PM)');
  const [attachments, setAttachments] = useState<PhotoAttachment[]>([]);
  // One id per submission: a resend (offline queue, retry after a timeout) never creates a second ticket.
  const clientRequestIdRef = useRef<string>(Crypto.randomUUID());

  // Web Live Camera Viewfinder State & Refs
  const [showCameraModal, setShowCameraModal] = useState(false);
  const videoRef = useRef<any>(null);
  const mediaStreamRef = useRef<any>(null);

  // Workflow State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { keyboardShown } = useKeyboard();
  const [submitSucceeded, setSubmitSucceeded] = useState(false);
  // Confirmation toast shown on the receipt right after the ticket is sent (or saved offline).
  const [submitToast, setSubmitToast] = useState<string | null>(null);
  const [showDuplicateWarning, setShowDuplicateWarning] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState<any>(null);

  // Clean up camera stream on unmount
  useEffect(() => {
    return () => {
      stopWebCamera();
    };
  }, []);

  // Filter suggested issues by search term or category
  const activeSuggestedIssues = useMemo(() => {
    const issues = SUGGESTED_ISSUES_MAP[category] || [];
    if (!title.trim()) return issues;
    return issues.filter((i) => i.toLowerCase().includes(title.toLowerCase()));
  }, [category, title]);

  // Start Web Live Camera Stream
  const startWebCamera = async () => {
    try {
      setShowCameraModal(true);
      if (typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        mediaStreamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
      }
    } catch (err) {
      console.error('[WebCamera] Error starting live stream:', err);
      Alert.alert('Camera Error', 'Could not access web camera stream.');
      stopWebCamera();
    }
  };

  // Capture Photo from Live Web Camera
  const captureWebPhoto = () => {
    if (!videoRef.current) return;
    try {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        const newFile: PhotoAttachment = {
          uri: dataUrl,
          name: `live_camera_${Date.now()}.jpg`,
          type: 'image/jpeg',
        };
        setAttachments((prev) => [...prev, newFile]);
      }
    } catch (err) {
      console.error('[WebCamera] Error capturing frame:', err);
    } finally {
      stopWebCamera();
    }
  };

  // Stop Web Camera Stream
  const stopWebCamera = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track: any) => track.stop());
      mediaStreamRef.current = null;
    }
    setShowCameraModal(false);
  };

  // Live Camera Photo Capture Handler (Web Browser & Mobile Phone Support)
  const handleTakePhoto = async () => {
    if (attachments.length >= 5) {
      Alert.alert('Limit Reached', 'Maximum 5 photos allowed.');
      return;
    }

    if (Platform.OS === 'web') {
      startWebCamera();
      return;
    }

    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert('Permission Needed', 'Camera permission is required to capture live photos.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setAttachments((prev) => [
          ...prev,
          {
            uri: asset.uri,
            name: asset.fileName || `camera_photo_${Date.now()}.jpg`,
            type: asset.mimeType || 'image/jpeg',
          },
        ]);
      }
    } catch (err) {
      console.error('[Camera] Error capturing photo:', err);
      Alert.alert('Camera Error', 'Failed to open camera.');
    }
  };

  // Phone Gallery Image Picker Handler
  const handleChooseGallery = async () => {
    if (attachments.length >= 5) {
      Alert.alert('Limit Reached', 'Maximum 5 photos allowed.');
      return;
    }

    if (Platform.OS === 'web') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.multiple = true;
      input.onchange = (e: any) => {
        const files = e.target.files;
        if (files && files.length > 0) {
          const remainingSlots = 5 - attachments.length;
          const filesToSelect = Math.min(files.length, remainingSlots);
          const newFiles: PhotoAttachment[] = [];
          for (let i = 0; i < filesToSelect; i++) {
            const file = files[i];
            newFiles.push({
              uri: URL.createObjectURL(file),
              name: file.name || `gallery_photo_${Date.now()}_${i}.jpg`,
              type: file.type || 'image/jpeg',
              file: file,
            });
          }
          setAttachments((prev) => [...prev, ...newFiles]);
        }
      };
      input.click();
      return;
    }

    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert('Permission Needed', 'Photo gallery permission is required to choose photos.');
        return;
      }
      if (!(await confirmPickerDisclosure('photo'))) return;
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        quality: 0.8,
      });
      if (!result.canceled && result.assets) {
        const remainingSlots = 5 - attachments.length;
        const selectedAssets = result.assets.slice(0, remainingSlots);
        const newFiles = await Promise.all(selectedAssets.map((asset) => prepareImageForUpload(asset, { prefix: 'complaint' })));
        setAttachments((prev) => [...prev, ...newFiles]);
      }
    } catch (err) {
      console.error('[Gallery] Error picking photo:', err);
      Alert.alert('Gallery Error', 'Failed to pick photos.');
    }
  };

  const handleRemovePhoto = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const handleNextStep = () => {
    if (step === 1) {
      const nextErrors: { title?: string; customCategory?: string } = {};
      if (category === 'Others' && !customCategory.trim()) {
        nextErrors.customCategory = 'Please specify your custom category.';
      }
      if (!title.trim()) {
        nextErrors.title = 'Please enter an Issue Title / Subject.';
      }
      if (Object.keys(nextErrors).length > 0) {
        setFieldErrors(nextErrors);
        focusFirstError(nextErrors, ['customCategory', 'title']);
        return;
      }
      setFieldErrors({});
    }

    if (step < 3) {
      setStep((prev) => (prev + 1) as any);
    } else {
      handleSubmit();
    }
  };

  const handlePrevStep = () => {
    if (step > 1) {
      setStep((prev) => (prev - 1) as any);
    }
  };

  // Android back goes to the previous step instead of discarding the ticket.
  useBackInterceptor(() => {
    if (step === 1 || submitSucceeded || submittedTicket) return false;
    if (!isSubmitting) handlePrevStep();
    return true;
  });

  // Convert Base64/DataURL to Blob for web upload
  const dataURLtoFile = (dataurl: string, filename: string) => {
    const arr = dataurl.split(',');
    const mime = arr[0].match(/:(.*?);/)?.[1] || 'image/jpeg';
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new File([u8arr], filename, { type: mime });
  };

  // Upload local attachment files before complaint payload submission
  const uploadPhotos = async (files: PhotoAttachment[]) => {
    if (!files || files.length === 0) return [];
    
    const existingUrls = files.filter(p => p.uri && (p.uri.startsWith('http') || p.uri.startsWith('/uploads'))).map(p => p.uri!);
    const localFiles = files.filter(p => p.uri && !p.uri.startsWith('http') && !p.uri.startsWith('/uploads'));

    if (localFiles.length === 0) return existingUrls;

    try {
      const formData = new FormData();
      localFiles.forEach((fileObj, index) => {
        if (fileObj.file) {
          formData.append('attachments', fileObj.file);
        } else if (fileObj.uri && fileObj.uri.startsWith('data:image')) {
          const file = dataURLtoFile(fileObj.uri, fileObj.name || `photo_${Date.now()}_${index}.jpg`);
          formData.append('attachments', file);
        } else {
          const fileUri = fileObj.uri;
          const fileName = fileObj.name || `photo_${Date.now()}_${index}.jpg`;
          const fileType = fileObj.type || 'image/jpeg';
          formData.append('attachments', {
            uri: fileUri,
            name: fileName,
            type: fileType,
          } as any);
        }
      });

      const uploadRes: any = await complaintService.uploadAttachments(formData);
      const uploadedUrls = uploadRes?.data || uploadRes || [];
      const newUrls = Array.isArray(uploadedUrls) ? uploadedUrls : [uploadedUrls];
      return [...existingUrls, ...newUrls];
    } catch (err) {
      // Device file paths are meaningless to the server; let the caller queue or report the failure.
      throw err;
    }
  };

  const handleSubmit = async (ignoreWarning = false) => {
    const finalCategory = category === 'Others' ? customCategory.trim() : category;
    const isRemote = (p: PhotoAttachment) => Boolean(p.uri && (p.uri.startsWith('http') || p.uri.startsWith('/uploads')));
    const buildPayload = (photoUrls: string[]) => ({
      category: finalCategory,
      department: finalCategory,
      title: title.trim(),
      description: description.trim() || undefined,
      priority,
      isEmergency: priority === 'Critical',
      location: {
        flat: defaultFlat || undefined,
        building: defaultBuilding || undefined,
      },
      residentName: defaultName || undefined,
      preferredVisitDate: preferredVisitDate ? preferredVisitDate.toISOString() : undefined,
      preferredVisitTime,
      attachments: photoUrls,
      clientRequestId: clientRequestIdRef.current,
      ignoreDuplicateWarning: ignoreWarning,
    });
    // Offline (or the server is down): keep the ticket on the phone and send it when back online.
    const saveForLater = async () => {
      const userId = String(authUser?.id || authUser?._id || '');
      if (Platform.OS === 'web' || !userId) return false;
      await queueComplaint({
        clientRequestId: clientRequestIdRef.current,
        complaint: buildPayload(attachments.filter(isRemote).map((p) => p.uri!)),
        localAttachments: attachments
          .filter((p) => !isRemote(p) && p.uri && !p.uri.startsWith('data:'))
          .map((p) => ({ uri: p.uri!, name: p.name, type: p.type })),
        userId,
        orgId: authUser?.orgId || authUser?.activeOrgId || null,
      });
      setSubmittedTicket({ complaintNumber: '', status: 'Queued', priority, queued: true });
      setSubmitToast(t('ticket_saved_offline_toast', 'Ticket saved. It will be sent when you are back online.'));
      return true;
    };

    try {
      setIsSubmitting(true);
      if (!getNetworkStatus().isOnline && (await saveForLater())) return;
      let photoUrls: string[];
      try {
        photoUrls = await uploadPhotos(attachments);
      } catch (uploadErr: any) {
        if (isRetryableSendError(uploadErr) && (await saveForLater())) return;
        Alert.alert('Photo upload failed', 'Your photos could not be uploaded. Please try again.');
        return;
      }

      const payload = buildPayload(photoUrls);

      const res = await createComplaint(payload);
      // Let the button show its tick before the receipt replaces the form.
      setSubmitSucceeded(true);
      await new Promise((resolve) => setTimeout(resolve, 900));
      setSubmittedTicket(
        res || {
          complaintNumber: '',
          status: 'Submitted',
          priority: payload.priority,
        }
      );
      setSubmitToast(t('ticket_submitted_toast', 'Ticket submitted successfully'));
      setShowDuplicateWarning(false);
    } catch (err: any) {
      // A similar open ticket already exists: ask before raising another one.
      const msg = err?.message?.toLowerCase() || '';
      if (err?.status === 409 || msg.includes('duplicate') || msg.includes('similar')) {
        setShowDuplicateWarning(true);
        return;
      }
      // The thunk rejects with { status, message }; no status means the request never got an answer.
      const noAnswer = !err?.status || [502, 503, 504, 408, 429].includes(Number(err?.status));
      if (noAnswer && (await saveForLater())) return;
      console.error('Failed to raise ticket:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setSubmittedTicket(null);
    setSubmitSucceeded(false);
    setSubmitToast(null);
    setShowDuplicateWarning(false);
    clientRequestIdRef.current = Crypto.randomUUID();
    setStep(1);
    setCategory('Plumbing');
    setCustomCategory('');
    setTitle('');
    setDescription('');
    setAttachments([]);
    setPriority('Medium');
  };

  // TICKET SUBMITTED CONFIRMATION RECEIPT VIEW
  if (submittedTicket) {
    const slaLabel =
      submittedTicket.priority === 'Critical'
        ? t('sla_immediate_emergency', 'Immediate Response (Emergency SLA)')
        : submittedTicket.priority === 'High'
        ? t('sla_within_24h', 'Within 24 Hours (High SLA)')
        : t('sla_within_48h', 'Within 48 Hours (Standard SLA)');

    return (
      <ScreenShell title={t('ticket_submitted', 'Ticket Submitted')} subtitle={t('request_routed_maintenance', 'Request routed to maintenance')} iconName="CheckCircle2">
        {submitToast ? (
          <View pointerEvents="box-none" className="absolute inset-x-4 top-3 z-50">
            <SuccessToast message={submitToast} onDismiss={() => setSubmitToast(null)} />
          </View>
        ) : null}
        <View className="flex-1 justify-center bg-background py-6">
          <ResponsiveContainer size="form" className="items-center">
            <Animated.View
              entering={enter.pop(0)}
              className="mb-4 h-20 w-20 items-center justify-center rounded-full bg-success-soft"
            >
              <Icon as={CheckCircle2} size={40} className="text-success" />
            </Animated.View>
            <Text accessibilityRole="header" className="mb-1 text-center text-2xl font-bold tracking-tight text-foreground">
              {t('ticket_submitted_success', 'Ticket Submitted!')}
            </Text>
            <Text className="mb-4 text-center text-sm font-medium text-muted-foreground">
              {t('ticket_assigned_desc', 'Your request has been logged and assigned to the maintenance team.')}
            </Text>

            <View className="mb-6 rounded-full bg-primary/10 px-4 py-2">
              <Text className="text-xs font-bold text-primary-ink">
                {submittedTicket.queued
                  ? t('ticket_saved_offline', "Saved on your phone. It will be sent automatically when you're back online.")
                  : `${t('ticket_id', 'Ticket ID')}: #${submittedTicket.complaintNumber || '—'}`}
              </Text>
            </View>

            <EnterView index={1} className="mb-6 w-full rounded-3xl bg-card border border-border px-4 py-1 shadow-sm">
              <View className="flex-row items-center justify-between gap-3 border-b border-border py-3">
                <Text className="text-xs font-medium text-muted-foreground">{t('category', 'Category')}</Text>
                <Text className="min-w-0 flex-1 text-right text-sm font-semibold text-foreground" numberOfLines={1}>
                  {translateText(category === 'Others' ? customCategory : category)}
                </Text>
              </View>

              <View className="flex-row items-center justify-between gap-3 border-b border-border py-3">
                <Text className="text-xs font-medium text-muted-foreground">{t('priority_level', 'Priority Level')}</Text>
                <StatusBadge
                  label={submittedTicket.priority || priority}
                  variant={priority === 'Critical' ? 'danger' : priority === 'High' ? 'warning' : 'info'}
                />
              </View>

              <View className="flex-row items-center justify-between gap-3 py-3">
                <Text className="text-xs font-medium text-muted-foreground">{t('expected_sla', 'Expected SLA')}</Text>
                <Text className="min-w-0 flex-1 text-right text-sm font-bold text-warning">{slaLabel}</Text>
              </View>
            </EnterView>

            <EnterView index={2} className="w-full gap-3">
              <Button
                variant="default"
                size="lg"
                onPress={() => router.replace('/(resident)/complaints/my-tickets' as any)}
              >
                {t('track_request_status', 'Track Request Status')}
              </Button>
              <Button
                variant="outline"
                size="lg"
                onPress={resetForm}
              >
                {t('raise_another_ticket', 'Raise Another Ticket')}
              </Button>
            </EnterView>
          </ResponsiveContainer>
        </View>
      </ScreenShell>
    );
  }

  const stepTitles = {
    1: t('issue_category_details', 'Issue Category & Details'),
    2: t('evidence_visit_schedule', 'Evidence & Visit Schedule'),
    3: t('urgency_review_summary', 'Urgency & Review Summary'),
  };

  return (
    <ScreenShell
      title={t('raise_ticket', 'Raise Ticket')}
      subtitle={t('raise_maintenance_ticket_subtitle', 'Report plumbing, electrical, carpentry or common area issues')}
      iconName="PlusCircle"
      hideBottomNav={true}
    >
      <View className="flex-1 bg-background">
        {/* 3-STEP PROGRESS BAR (WITHOUT PERCENTAGE TEXT) */}
        {/* pt-5: at pt-3 the step line sat under the content sheet's rounded
            top edge and was clipped in half. */}
        <View className="px-4 tablet:px-6 pb-3 pt-5">
          <ResponsiveContainer size="form" noGutter>
            <Text className="mb-2 text-xs font-bold text-foreground">
              {`${t('step', 'Step')} ${step} ${t('of', 'of')} 3: ${stepTitles[step]}`}
            </Text>

            {/* 3 Segmented Progress Line Bars */}
            <View className="h-1.5 w-full flex-row gap-2">
              <View className={cn('flex-1 rounded-full', step >= 1 ? 'bg-primary' : 'bg-muted')} />
              <View className={cn('flex-1 rounded-full', step >= 2 ? 'bg-primary' : 'bg-muted')} />
              <View className={cn('flex-1 rounded-full', step >= 3 ? 'bg-primary' : 'bg-muted')} />
            </View>
          </ResponsiveContainer>
        </View>

        {/* MAIN FORM SCROLL AREA */}
        <KeyboardAwareScrollView {...screenScrollProps}
          ref={scrollViewRef}
          extraScrollHeight={56}
          className="flex-1 px-4 tablet:px-6 py-2"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingBottom: 130 }}
        >
          <ResponsiveContainer size="form" noGutter>
          {error ? (
            <View className="mb-3">
              <ErrorBanner message={error} onDismiss={clearErrors} />
            </View>
          ) : null}

          {/* STEP 1: ISSUE CATEGORY & SUBJECT */}
          {step === 1 && (
            <EnterView key="step-1" className="gap-4 rounded-3xl bg-card border border-border p-4 shadow-sm">
              <View>
                <Text accessibilityRole="header" className="text-lg font-bold tracking-tight text-foreground">Issue Information</Text>
                <Text className="mt-0.5 text-xs font-medium text-muted-foreground">Select category and describe your maintenance issue.</Text>
              </View>

              {/* 1. Category Dropdown */}
              <DropdownSelect
                label="Category *"
                value={category}
                options={CATEGORY_OPTIONS}
                onValueChange={(val) => setCategory(val)}
              />

              {/* Custom Category Input if 'Others' */}
              {category === 'Others' && (
                <View ref={setFieldRef('customCategory')} collapsable={false}>
                  <TextInput
                    ref={setInputRef('customCategory')}
                    label="Specify Custom Category *"
                    placeholder="e.g. Pest Control, Roofing, Intercom"
                    value={customCategory}
                    onChangeText={(text) => {
                      setCustomCategory(text);
                      if (fieldErrors.customCategory) {
                        setFieldErrors((prev) => ({ ...prev, customCategory: undefined }));
                      }
                    }}
                    error={fieldErrors.customCategory}
                  />
                </View>
              )}

              {/* 2. Issue Title / Subject */}
              <View ref={setFieldRef('title')} collapsable={false}>
                <TextInput
                  ref={setInputRef('title')}
                  label="Issue Title / Subject *"
                  placeholder="e.g. Water leak under kitchen sink"
                  value={title}
                  onChangeText={(text) => {
                    setTitle(text);
                    if (fieldErrors.title) {
                      setFieldErrors((prev) => ({ ...prev, title: undefined }));
                    }
                  }}
                  error={fieldErrors.title}
                />

                {/* SUGGESTED ISSUE CHIPS BELOW INPUT */}
                {activeSuggestedIssues.length > 0 && (
                  <View className="mt-2 rounded-2xl bg-muted p-3">
                    <View className="mb-3 flex-row items-center gap-2">
                      <Icon as={Sparkles} size={14} className="text-primary" />
                      <Text className="min-w-0 flex-1 text-2xs font-bold uppercase tracking-wider text-muted-foreground">
                        Suggested Common Issues ({category})
                      </Text>
                    </View>
                    <View className="flex-row flex-wrap gap-2">
                      {activeSuggestedIssues.map((issue, index) => (
                        <Animated.View key={issue} entering={enter.pop(Math.min(index, 8))}>
                          <Pressable
                            onPress={() => setTitle(issue)}
                            accessibilityRole="button"
                            accessibilityState={{ selected: title === issue }}
                            hitSlop={4}
                            className={cn(
                              'min-h-9 items-center justify-center rounded-full px-4 active:opacity-80',
                              title === issue ? 'bg-chip' : 'border border-border bg-card'
                            )}
                          >
                            <Text
                              className={cn(
                                'text-xs',
                                title === issue ? 'font-bold text-chip-foreground' : 'font-semibold text-muted-foreground'
                              )}
                            >
                              {issue}
                            </Text>
                          </Pressable>
                        </Animated.View>
                      ))}
                    </View>
                  </View>
                )}
              </View>

              {/* 3. Detailed Description */}
              <TextInput
                label="Detailed Description"
                placeholder="Describe what happened, exact location, or specific instructions..."
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={3}
              />
            </EnterView>
          )}

          {/* STEP 2: EVIDENCE & VISIT SCHEDULE */}
          {step === 2 && (
            <EnterView key="step-2" className="gap-4 rounded-3xl bg-card border border-border p-4 shadow-sm">
              <View>
                <Text accessibilityRole="header" className="text-lg font-bold tracking-tight text-foreground">{'Evidence & Preferred Schedule'}</Text>
                <Text className="mt-0.5 text-xs font-medium text-muted-foreground">Attach photos and select your preferred visit time window.</Text>
              </View>

              {/* DUAL CAMERA & GALLERY ACTION BUTTONS */}
              <View>
                <Text className="mb-2 text-2xs font-bold uppercase tracking-wider text-muted-foreground">
                  ISSUE PHOTOS / EVIDENCE ({attachments.length}/5)
                </Text>

                <View className="mb-3 flex-row gap-3">
                  <Button variant="secondary" leftIcon={Camera} onPress={handleTakePhoto} className="min-w-0 flex-1 px-3" numberOfLines={1}>
                    Take Photo
                  </Button>

                  <Button variant="secondary" leftIcon={ImageIcon} onPress={handleChooseGallery} className="min-w-0 flex-1 px-3" numberOfLines={1}>
                    Choose Photo
                  </Button>
                </View>

                {/* ATTACHMENT PHOTO THUMBNAILS */}
                {attachments.length > 0 && (
                  <View className="flex-row flex-wrap gap-3">
                    {attachments.map((item, index) => (
                      <View key={index} className="relative h-20 w-20 overflow-hidden rounded-2xl bg-muted">
                        <RNImage accessible accessibilityLabel="Attached photo" source={{ uri: item.uri }} className="h-full w-full object-cover" />
                        <Pressable
                          onPress={() => handleRemovePhoto(index)}
                          accessibilityRole="button"
                          accessibilityLabel="Remove photo"
                          hitSlop={10}
                          className="absolute right-1 top-1 h-6 w-6 items-center justify-center rounded-full bg-destructive active:opacity-80"
                        >
                          <Icon as={X} size={14} className="text-destructive-foreground" />
                        </Pressable>
                      </View>
                    ))}
                  </View>
                )}
              </View>

              {/* Preferred Visit Scheduling */}
              <View className="gap-4 border-t border-border pt-4">
                <DatePicker
                  label="Preferred Visit Date (Optional)"
                  value={preferredVisitDate}
                  onChange={(d) => setPreferredVisitDate(d)}
                />

                <DropdownSelect
                  label="Preferred Time Window"
                  value={preferredVisitTime}
                  options={[
                    { label: 'Morning (09:00 AM - 12:00 PM)', value: 'Morning (09:00 AM - 12:00 PM)' },
                    { label: 'Afternoon (12:00 PM - 04:00 PM)', value: 'Afternoon (12:00 PM - 04:00 PM)' },
                    { label: 'Evening (04:00 PM - 07:00 PM)', value: 'Evening (04:00 PM - 07:00 PM)' },
                  ]}
                  onValueChange={(val) => setPreferredVisitTime(val)}
                />
              </View>
            </EnterView>
          )}

          {/* STEP 3: URGENCY & REVIEW SUMMARY */}
          {step === 3 && (
            <View className="gap-4">
              <EnterView key="step-3" className="gap-4 rounded-3xl bg-card border border-border p-4 shadow-sm">
                <View>
                  <Text accessibilityRole="header" className="text-lg font-bold tracking-tight text-foreground">{'Set Urgency & Review'}</Text>
                  <Text className="mt-0.5 text-xs font-medium text-muted-foreground">Select priority level for SLA response timeline.</Text>
                </View>

                {/* Priority Selection Cards */}
                <View className="flex-row gap-2">
                  <PressableScale
                    onPress={() => setPriority('Medium')}
                    accessibilityRole="button"
                    accessibilityState={{ selected: (priority === 'Low' || priority === 'Medium') }}
                    className={cn(
                      'min-h-touch flex-1 items-center justify-center rounded-2xl border p-3',
                      (priority === 'Low' || priority === 'Medium') ? 'border-info bg-info-soft' : 'border-transparent bg-muted'
                    )}
                  >
                    <Text className={cn('text-sm font-bold', (priority === 'Low' || priority === 'Medium') ? 'text-info' : 'text-foreground')}>Standard</Text>
                    <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">48h SLA</Text>
                  </PressableScale>

                  <PressableScale
                    onPress={() => setPriority('High')}
                    accessibilityRole="button"
                    accessibilityState={{ selected: priority === 'High' }}
                    className={cn(
                      'min-h-touch flex-1 items-center justify-center rounded-2xl border p-3',
                      priority === 'High' ? 'border-warning bg-warning-soft' : 'border-transparent bg-muted'
                    )}
                  >
                    <Text className={cn('text-sm font-bold', priority === 'High' ? 'text-warning' : 'text-foreground')}>High</Text>
                    <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">24h SLA</Text>
                  </PressableScale>

                  <PressableScale
                    onPress={() => setPriority('Critical')}
                    accessibilityRole="button"
                    accessibilityState={{ selected: priority === 'Critical' }}
                    className={cn(
                      'min-h-touch flex-1 items-center justify-center rounded-2xl border p-3',
                      priority === 'Critical' ? 'border-danger bg-danger-soft' : 'border-transparent bg-muted'
                    )}
                  >
                    <Text className={cn('text-sm font-bold', priority === 'Critical' ? 'text-danger' : 'text-foreground')}>Critical</Text>
                    <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">Immediate</Text>
                  </PressableScale>
                </View>

                {/* Ticket Summary Review */}
                <View className="gap-2 border-t border-border pt-4">
                  <Text className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">Ticket Summary Review</Text>

                  <View className="gap-3 rounded-2xl bg-muted p-4">
                    <View className="flex-row items-center justify-between gap-3">
                      <Text className="text-xs font-medium text-muted-foreground">Category:</Text>
                      <Text className="min-w-0 flex-1 text-right text-xs font-bold text-foreground" numberOfLines={1}>{category === 'Others' ? customCategory : category}</Text>
                    </View>
                    <View className="flex-row items-center justify-between gap-3">
                      <Text className="text-xs font-medium text-muted-foreground">Subject:</Text>
                      <Text className="min-w-0 flex-1 text-right text-xs font-bold text-foreground" numberOfLines={1}>{title}</Text>
                    </View>
                    <View className="flex-row items-center justify-between gap-3">
                      <Text className="text-xs font-medium text-muted-foreground">Attachments:</Text>
                      <Text className="text-xs font-bold text-foreground">{attachments.length} file(s)</Text>
                    </View>
                  </View>
                </View>
              </EnterView>

              {/* DUPLICATE TICKET WARNING CARD */}
              {showDuplicateWarning && (
                <EnterView accessibilityRole="alert" className="gap-3 rounded-3xl bg-warning-soft p-4">
                  <View className="flex-row items-center gap-2">
                    <Icon as={AlertTriangle} size={18} className="text-warning" />
                    <Text className="min-w-0 flex-1 text-sm font-bold text-foreground">
                      Similar Issue Already Reported
                    </Text>
                  </View>
                  <Text className="text-xs font-medium leading-snug text-foreground">
                    An active ticket with a similar subject already exists for your unit. Would you still like to lodge this request?
                  </Text>
                  <View className="mt-1 flex-row gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="min-w-0 flex-1"
                      onPress={() => router.navigate('/(resident)/complaints/my-tickets' as any)}
                    >
                      View Existing
                    </Button>
                    <Button
                      variant="warning-solid"
                      size="sm"
                      className="min-w-0 flex-1"
                      onPress={() => handleSubmit(true)}
                    >
                      Continue Anyway
                    </Button>
                  </View>
                </EnterView>
              )}
            </View>
          )}
          </ResponsiveContainer>
        </KeyboardAwareScrollView>

        {/* STICKY BOTTOM ACTION FOOTER (hidden while typing so the form keeps its room) */}
        {!keyboardShown ? (
        <View>
          <View
            className="z-30 bg-card px-4 tablet:px-6 pt-3 shadow-md"
            style={{ paddingBottom: Math.max(insets.bottom, 16) }}
          >
            <ResponsiveContainer size="form" noGutter className="flex-row items-center gap-3">
              {step > 1 ? (
                <Button
                  variant="outline"
                  size="lg"
                  onPress={handlePrevStep}
                  disabled={isSubmitting}
                  className="w-28"
                >
                  ← Back
                </Button>
              ) : null}

              {step === 3 ? (
                <SubmitStatusButton
                  status={submitSucceeded ? 'success' : isSubmitting ? 'loading' : 'idle'}
                  label={t('submit_ticket', 'Submit Ticket')}
                  loadingLabel={t('submitting', 'Submitting…')}
                  successLabel={t('submitted', 'Submitted')}
                  onPress={handleNextStep}
                  className="min-w-0 flex-1"
                />
              ) : (
                <Button
                  variant="default"
                  size="lg"
                  onPress={handleNextStep}
                  className="min-w-0 flex-1"
                >
                  Continue →
                </Button>
              )}
            </ResponsiveContainer>
          </View>
        </View>
        ) : null}

        {/* LIVE WEB CAMERA VIEWFINDER MODAL */}
        {showCameraModal && (
          <View className="absolute inset-0 z-50 items-center justify-center bg-black/90 p-4">
            <View className="w-full max-w-[480px] overflow-hidden rounded-3xl bg-navy">
              <View className="flex-row items-center justify-between px-5 py-4">
                <View className="min-w-0 flex-1 flex-row items-center gap-2">
                  <Icon as={Camera} size={18} className="text-primary" />
                  <Text className="text-sm font-bold text-navy-foreground" numberOfLines={1}>Live Camera Photo Capture</Text>
                </View>
                <Pressable
                  onPress={stopWebCamera}
                  accessibilityRole="button"
                  accessibilityLabel="Close camera"
                  hitSlop={8}
                  className="h-9 w-9 items-center justify-center rounded-full active:opacity-70"
                >
                  <Icon as={X} size={20} className="text-navy-foreground" />
                </Pressable>
              </View>

              <View className="relative h-80 w-full items-center justify-center bg-black">
                {Platform.OS === 'web' && (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                )}
              </View>

              <View className="items-center justify-center py-5">
                <Pressable
                  onPress={captureWebPhoto}
                  accessibilityRole="button"
                  accessibilityLabel="Capture photo"
                  className="h-16 w-16 items-center justify-center rounded-full border-4 border-white/40 bg-white active:opacity-80"
                >
                  <View className="h-12 w-12 rounded-full border-2 border-navy" />
                </Pressable>
                <Text className="mt-2 text-2xs font-semibold text-navy-foreground/70">
                  Tap shutter to capture live photo
                </Text>
              </View>
            </View>
          </View>
        )}
      </View>
    </ScreenShell>
  );
}

export default ResidentRaiseTicketScreen;
