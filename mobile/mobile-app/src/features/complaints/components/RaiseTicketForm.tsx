import React, { useState, useCallback } from 'react';
import { View, Platform } from 'react-native';
import { useRouter } from '@/src/utils/safeRouter';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';

import { ScreenShell } from '@/components/ui/ScreenShell';
import { ScrollContainer } from '@/components/layout/ScrollContainer';
import { TextInput } from '@/components/forms/TextInput';
import { DropdownSelect } from '@/components/forms/DropdownSelect';
import { AttachmentPicker, Attachment } from '@/components/ui/AttachmentPicker';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ActionBar } from '@/components/ui/ActionBar';
import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { PressableScale } from '@/lib/theme/motion';
import { cn } from '@/lib/utils';

import { useComplaints } from '../hooks/useComplaints';
import { SimilarComplaints } from './SimilarComplaints';
import complaintService from '../services/complaintService';
import { parseBackendError } from '@/src/utils/validation';
import { useFormErrorFocus } from '@/src/hooks/useFormErrorFocus';

const CATEGORY_OPTIONS = [
  { label: 'Plumbing (Leaks, Pipes, Taps)', value: 'Plumbing' },
  { label: 'Electrical (Wiring, Lighting, Power)', value: 'Electrical' },
  { label: 'Carpentry & Civil (Doors, Walls, Tiles)', value: 'Civil' },
  { label: 'HVAC & Appliances (AC, Heater, Lift)', value: 'HVAC' },
  { label: 'Noise & Disturbance', value: 'Noise' },
  { label: 'Security & Common Area Gate', value: 'Security' },
  { label: 'Other Maintenance Request', value: 'Other' },
];

const PRIORITY_OPTIONS = [
  { label: 'Low', value: 'Low', color: 'border-foreground/30 bg-muted', text: 'text-foreground' },
  { label: 'Medium', value: 'Medium', color: 'border-info/40 bg-info-soft', text: 'text-info' },
  { label: 'High', value: 'High', color: 'border-warning/40 bg-warning-soft', text: 'text-warning' },
  { label: 'Critical', value: 'Critical', color: 'border-danger/40 bg-danger-soft', text: 'text-danger' },
];

const schema = yup.object({
  title: yup
    .string()
    .trim()
    .required('Incident title is required')
    .min(5, 'Title must be at least 5 characters')
    .max(100, 'Title cannot exceed 100 characters'),
  category: yup.string().required('Please select a category'),
  priority: yup.string().required('Please select a priority level'),
  location: yup.string().trim().default(''),
  description: yup
    .string()
    .trim()
    .required('Please describe the issue')
    .min(10, 'Description must be at least 10 characters'),
});

type FormData = yup.InferType<typeof schema>;

export function RaiseTicketForm() {
  const router = useRouter();
  const { createComplaint, error, clearErrors } = useComplaints();

  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successModalOpen, setSuccessModalOpen] = useState(false);
  const [createdTicketId, setCreatedTicketId] = useState<string | null>(null);
  const { scrollViewRef, setFieldRef, setInputRef, focusFirstError, scrollToField, lastErrorField } =
    useFormErrorFocus();

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormData>({
    resolver: yupResolver(schema) as any,
    mode: 'onTouched',
    defaultValues: {
      title: '',
      category: 'Plumbing',
      priority: 'Medium',
      location: '',
      description: '',
    },
  });

  const selectedPriority = watch('priority');
  const typedTitle = watch('title');
  const selectedCategory = watch('category');

  const handleAddAttachments = useCallback((newFiles: Attachment[]) => {
    setAttachments((prev) => {
      const combined = [...prev, ...newFiles];
      return combined.slice(0, 5); // Enforce max 5 attachments
    });
  }, []);

  const handleRemoveAttachment = useCallback((index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const onSubmit = async (data: FormData) => {
    setSubmitError(null);
    clearErrors();
    setIsSubmitting(true);

    try {
      let photoUrls: string[] = [];
      if (attachments.length > 0) {
        const formData = new FormData();
        for (let i = 0; i < attachments.length; i++) {
          const item = attachments[i];
          if (item.uri) {
            if (Platform.OS === 'web' && item.file) {
              formData.append('attachments', item.file);
            } else {
              formData.append('attachments', {
                uri: item.uri,
                name: item.name || `photo_${Date.now()}_${i}.jpg`,
                type: item.type || 'image/jpeg',
              } as any);
            }
          }
        }
        try {
          const uploadRes: any = await complaintService.uploadAttachments(formData);
          const resData = uploadRes?.data || uploadRes || [];
          photoUrls = Array.isArray(resData) ? resData : [];
        } catch (uploadErr) {
          console.warn('[RaiseTicketForm] Attachment upload fallback to raw URIs:', uploadErr);
          photoUrls = attachments.map((a) => a.uri).filter(Boolean) as string[];
        }
      }

      const payload: any = {
        title: data.title.trim(),
        category: data.category,
        priority: data.priority,
        description: data.description.trim(),
        location: data.location?.trim() ? { unit: data.location.trim() } : undefined,
        attachments: photoUrls,
      };

      const result = await createComplaint(payload);
      const ticketId = (result as any)?._id || (result as any)?.id || 'NEW';
      setCreatedTicketId(ticketId);
      setIsSubmitting(false);
      setSuccessModalOpen(true);
    } catch (err: any) {
      setIsSubmitting(false);
      const parsed = parseBackendError(err, 'Failed to submit maintenance ticket. Please try again.');
      setSubmitError(parsed.userMessage);
    }
  };

  const handleSuccessClose = () => {
    setSuccessModalOpen(false);
    router.replace('/(resident)/complaints/my-tickets' as any);
  };

  return (
    <ScreenShell
      title="Raise Ticket"
      subtitle="Report a maintenance issue or community incident"
      iconName="PlusCircle"
    >
      <ScrollContainer
        ref={scrollViewRef}
        contentContainerStyle={{ paddingVertical: 16, paddingBottom: 110 }}
      >
        <ResponsiveContainer size="form">
        {/* Error Banner */}
        {submitError || error ? (
          <PressableScale
            className="mb-4"
            onPress={() => {
              if (lastErrorField) scrollToField(lastErrorField);
            }}
            disabled={!lastErrorField}
          >
            <ErrorBanner
              message={submitError || error || 'An error occurred'}
              onDismiss={() => {
                setSubmitError(null);
                clearErrors();
              }}
            />
          </PressableScale>
        ) : null}

        <SimilarComplaints title={typedTitle || ''} category={selectedCategory} />

        {/* Section 1: Issue Classification */}
        <View className="mb-4 gap-4 rounded-2xl bg-card border border-border/60 p-4 shadow-xs">
          <Text accessibilityRole="header" className="text-lg font-bold tracking-tight text-foreground">Issue Classification</Text>

          {/* Category Dropdown */}
          <View ref={setFieldRef('category')} collapsable={false}>
            <Controller
              control={control}
              name="category"
              render={({ field: { onChange, value } }) => (
                <DropdownSelect
                  label="Maintenance Category *"
                  options={CATEGORY_OPTIONS}
                  value={value}
                  onValueChange={onChange}
                  error={errors.category?.message}
                />
              )}
            />
          </View>

          {/* Priority Level Selector */}
          <View ref={setFieldRef('priority')} collapsable={false} className="gap-2">
            <Text className="text-xs font-semibold text-foreground">Priority Level *</Text>
            <View className="flex-row gap-2">
              {PRIORITY_OPTIONS.map((p) => {
                const isSelected = selectedPriority === p.value;
                return (
                  <PressableScale
                    key={p.value}
                    onPress={() => setValue('priority', p.value, { shouldValidate: true })}
                    className={cn(
                      'min-h-touch flex-1 items-center justify-center rounded-xl border px-2 py-3',
                      isSelected ? p.color : 'border-border bg-card'
                    )}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`Set priority to ${p.label}`}
                  >
                    <Text
                      numberOfLines={1}
                      className={cn('text-xs', isSelected ? cn('font-bold', p.text) : 'font-medium text-muted-foreground')}
                    >
                      {p.label}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>
            {errors.priority ? (
              <Text accessibilityRole="alert" className="mt-0.5 text-xs font-medium text-danger">{errors.priority.message}</Text>
            ) : null}
          </View>
        </View>

        {/* Section 2: Issue Details */}
        <View className="mb-4 gap-4 rounded-2xl bg-card border border-border/60 p-4 shadow-xs">
          <Text accessibilityRole="header" className="text-lg font-bold tracking-tight text-foreground">Incident Details</Text>

          {/* Title Input */}
          <View ref={setFieldRef('title')} collapsable={false}>
            <Controller
              control={control}
              name="title"
              render={({ field: { onChange, onBlur, value } }) => {
                const trimmedLen = (value || '').trim().length;
                let status: 'idle' | 'incomplete' | 'valid' | 'invalid' = 'idle';
                let helperText: string | undefined = undefined;

                if (errors.title?.message) {
                  status = 'invalid';
                } else if (trimmedLen > 0 && trimmedLen < 5) {
                  status = 'incomplete';
                  helperText = `${trimmedLen}/5 characters (at least 5 required)`;
                } else if (trimmedLen >= 5) {
                  status = 'valid';
                  helperText = `${(value || '').length}/100 characters`;
                }

                return (
                  <TextInput
                    ref={setInputRef('title')}
                    label="Issue Title"
                    required
                    placeholder="E.g., Water leakage under bathroom sink"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    status={status}
                    helperText={helperText}
                    error={errors.title?.message}
                    clearable
                    onClear={() => onChange('')}
                  />
                );
              }}
            />
          </View>

          {/* Location Input */}
          <Controller
            control={control}
            name="location"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                label="Specific Location (Optional)"
                placeholder="E.g., Master Bathroom / Villa 104 Kitchen"
                value={value}
                onBlur={onBlur}
                onChangeText={onChange}
                error={errors.location?.message}
              />
            )}
          />

          {/* Description Input */}
          <View ref={setFieldRef('description')} collapsable={false}>
            <Controller
              control={control}
              name="description"
              render={({ field: { onChange, onBlur, value } }) => {
                const trimmedLen = (value || '').trim().length;
                let status: 'idle' | 'incomplete' | 'valid' | 'invalid' = 'idle';
                let helperText: string | undefined = undefined;

                if (errors.description?.message) {
                  status = 'invalid';
                } else if (trimmedLen > 0 && trimmedLen < 10) {
                  status = 'incomplete';
                  helperText = `${trimmedLen}/10 characters (at least 10 required)`;
                } else if (trimmedLen >= 10) {
                  status = 'valid';
                  helperText = `${(value || '').length} characters`;
                }

                return (
                  <TextInput
                    ref={setInputRef('description')}
                    label="Detailed Description"
                    required
                    placeholder="Describe the issue, when it started, and any immediate hazards..."
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    multiline
                    numberOfLines={4}
                    className="min-h-[6.25rem] text-start"
                    status={status}
                    helperText={helperText}
                    error={errors.description?.message}
                  />
                );
              }}
            />
          </View>
        </View>

        {/* Section 3: Photo Attachments */}
        <View className="mb-4 gap-3 rounded-2xl bg-card border border-border/60 p-4 shadow-xs">
          <View>
            <Text accessibilityRole="header" className="text-lg font-bold tracking-tight text-foreground">Photo Attachments</Text>
            <Text className="mt-0.5 text-xs font-medium text-muted-foreground">
              Attach up to 5 photos to help technicians diagnose the issue faster.
            </Text>
          </View>

          <AttachmentPicker
            attachments={attachments}
            onAdd={handleAddAttachments}
            onRemove={handleRemoveAttachment}
            maxFiles={5}
            accept="images"
          />
        </View>
        </ResponsiveContainer>
      </ScrollContainer>

      {/* Sticky Bottom Action Bar */}
      <ActionBar>
        <Button
          variant="outline"
          className="flex-1"
          onPress={() => router.back()}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button
          variant="default"
          className="flex-1 ms-2"
          onPress={() =>
            void handleSubmit(onSubmit, (invalidErrors) => {
              focusFirstError(invalidErrors as Record<string, unknown>, [
                'category',
                'priority',
                'title',
                'description',
              ]);
            })()
          }
          loading={isSubmitting}
          disabled={isSubmitting}
        >
          Submit Ticket
        </Button>
      </ActionBar>

      {/* Success Modal */}
      <ConfirmationModal
        visible={successModalOpen}
        title="Ticket Submitted Successfully!"
        message="Your maintenance request has been logged and queued for facility assignment. You can track progress in My Tickets."
        confirmLabel="View My Tickets"
        cancelLabel="Done"
        variant="info"
        onConfirm={handleSuccessClose}
        onCancel={handleSuccessClose}
      />
    </ScreenShell>
  );
}

export default RaiseTicketForm;
