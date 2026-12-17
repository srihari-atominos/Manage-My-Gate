import React, { useState } from 'react';
import { View, TextInput as RNTextInput, Pressable, Platform } from 'react-native';
import {
  Wrench,
  AlertCircle,
  Check,
  CheckCircle2,
  MapPin,
  ArrowUpRight,
  Image as ImageIcon,
  X,
} from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { useTheme } from '@/lib/theme';
import { AttachmentPicker, Attachment } from '@/components/ui/AttachmentPicker';
import complaintService from '@/src/features/complaints/services/complaintService';

export interface AIComplaintCreationTemplateData {
  title?: string;
  category?: string;
  priority?: string;
  location?: string;
  description?: string;
  preferredVisitDate?: string;
  preferredVisitTime?: string;
  attachments?: Attachment[];
  availableCategories?: string[];
  availablePriorities?: string[];
  allowCustomCategory?: boolean;
  maxPhotos?: number;
}

export interface AIComplaintCreationTemplateCardProps {
  template: AIComplaintCreationTemplateData;
  disabled?: boolean;
  onNavigate?: (route: string) => void;
  onCreatedSuccess?: (result: any) => void;
  onCancel?: () => void;
}

export const AIComplaintCreationTemplateCard: React.FC<AIComplaintCreationTemplateCardProps> = ({
  template,
  disabled = false,
  onNavigate,
  onCreatedSuccess,
  onCancel,
}) => {
  const { colors } = useTheme();
  const categories = template.availableCategories || [
    'Plumbing',
    'Electrical',
    'Civil & Carpentry',
    'HVAC & AC',
    'Noise',
    'Security',
  ];
  const priorities = template.availablePriorities || ['Low', 'Medium', 'High', 'Critical'];

  // Custom Category State
  const initialIsCustomCategory = Boolean(template.category && !categories.includes(template.category));
  const [isCustomCategory, setIsCustomCategory] = useState<boolean>(initialIsCustomCategory);
  const [customCategoryText, setCustomCategoryText] = useState<string>(initialIsCustomCategory ? template.category || '' : '');
  const [category, setCategory] = useState<string>(initialIsCustomCategory ? 'Custom' : template.category || categories[0] || 'Plumbing');

  // Form Fields State
  const [title, setTitle] = useState<string>(template.title || '');
  const [priority, setPriority] = useState<string>(template.priority || 'Medium');
  const [location, setLocation] = useState<string>(template.location || '');
  const [description, setDescription] = useState<string>(template.description || '');

  // Media / Photo Attachments (Max 5)
  const [attachments, setAttachments] = useState<Attachment[]>(template.attachments || []);

  // UI State
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<any | null>(null);

  const getPriorityStyle = (p: string) => {
    if (priority !== p) return 'bg-card border-border active:bg-muted';
    switch (p.toLowerCase()) {
      case 'critical':
      case 'urgent':
        return 'bg-danger-soft border-danger';
      case 'high':
        return 'bg-warning-soft border-warning';
      case 'medium':
        return 'bg-secondary border-primary';
      case 'low':
      default:
        return 'bg-info-soft border-info';
    }
  };

  const getPriorityTextStyle = (p: string) => {
    switch (p.toLowerCase()) {
      case 'critical':
      case 'urgent':
        return 'text-danger';
      case 'high':
        return 'text-warning';
      case 'medium':
        return 'text-primary-ink';
      case 'low':
      default:
        return 'text-info';
    }
  };

  const handleCreateComplaint = async () => {
    if (disabled || isSubmitting) return;

    if (!title.trim()) {
      setErrorMessage('Please enter an issue title.');
      return;
    }

    if (!description.trim() && description.length < 5) {
      setErrorMessage('Please provide a brief description (at least 5 characters).');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const finalCategory = isCustomCategory ? customCategoryText.trim() || 'General Maintenance' : category;
      let photoUrls: string[] = [];

      // If attachments exist, upload them if raw file objects are present or pass URIs
      if (attachments.length > 0) {
        const hasRawFiles = attachments.some((a) => a.file || (a.uri && !a.uri.startsWith('http')));
        if (hasRawFiles) {
          const formData = new FormData();
          attachments.forEach((att, index) => {
            if (att.file && Platform.OS === 'web') {
              formData.append('attachments', att.file);
            } else if (att.uri) {
              const fileObj = {
                uri: att.uri,
                type: att.type || 'image/jpeg',
                name: att.name || `photo_${Date.now()}_${index}.jpg`,
              };
              formData.append('attachments', fileObj as any);
            }
          });

          try {
            const uploadRes: any = await complaintService.uploadAttachments(formData);
            const resData = uploadRes?.data || uploadRes || [];
            photoUrls = Array.isArray(resData) ? resData : [];
          } catch (uploadErr) {
            console.warn('[AIComplaintCreationTemplateCard] Upload failed, falling back to URIs:', uploadErr);
            photoUrls = attachments.map((a) => a.uri).filter(Boolean) as string[];
          }
        } else {
          photoUrls = attachments.map((a) => a.url || a.uri).filter(Boolean) as string[];
        }
      }

      const payload: any = {
        title: title.trim(),
        category: finalCategory,
        priority,
        description: description.trim(),
        location: location.trim() ? { unit: location.trim() } : undefined,
        attachments: photoUrls,
      };

      const res: any = await complaintService.create(payload);
      const resData = res?.data || res || {};
      const ticketResult = {
        id: resData._id || resData.id || `CMP-${Date.now().toString().slice(-6)}`,
        title: payload.title,
        category: payload.category,
        priority: payload.priority,
        location: location.trim() || 'Resident Residence',
        photoCount: photoUrls.length,
      };

      setCreatedResult(ticketResult);
      onCreatedSuccess?.(ticketResult);
    } catch (err: any) {
      console.error('Failed to submit complaint via template card:', err);
      const msg = err?.response?.data?.message || err?.message || 'Failed to submit complaint. Please check fields and try again.';
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // If successfully created, render the instant confirmation celebration card
  if (createdResult) {
    return (
      <View className="mt-3 gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
        <View className="flex-row items-center gap-3">
          <View className="h-11 w-11 items-center justify-center rounded-full bg-success-soft">
            <Icon as={CheckCircle2} size={22} className="text-success" />
          </View>
          <View className="min-w-0 flex-1">
            <Text className="text-sm font-bold text-foreground">
              Complaint Ticket Raised Successfully!
            </Text>
            <Text className="text-2xs font-medium text-muted-foreground">
              Assigned to Society Maintenance Team
            </Text>
          </View>
          <View className="shrink-0 rounded-full bg-success-soft px-3 py-1">
            <Text className="text-2xs font-mono font-bold text-success">
              #{createdResult.id}
            </Text>
          </View>
        </View>

        <View className="gap-2 rounded-xl bg-muted p-3">
          <Text className="text-sm font-bold text-foreground">{createdResult.title || title}</Text>
          <Text className="text-xs text-muted-foreground">
            Category: {isCustomCategory ? customCategoryText || 'Custom' : category} • Priority: {priority}
          </Text>
          {location.trim() ? (
            <Text className="text-2xs text-muted-foreground">
              Location: {location}
            </Text>
          ) : null}
          {attachments.length > 0 && (
            <Text className="text-2xs font-semibold text-primary-ink">
              {attachments.length} photo{attachments.length > 1 ? 's' : ''} attached
            </Text>
          )}
        </View>

        {onNavigate && (
          <Button
            onPress={() => onNavigate('/(resident)/complaints/my-tickets')}
            size="sm"
            rightIcon={ArrowUpRight}
            className="w-full"
            accessibilityLabel="View in My Tickets"
          >
            View in My Tickets
          </Button>
        )}
      </View>
    );
  }

  return (
    <View className="mt-3 gap-4 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
      {/* Header */}
      <View className="flex-row items-start gap-3 border-b border-border pb-4">
        <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
          <Icon as={Wrench} size={20} className="text-primary" />
        </View>
        <View className="min-w-0 flex-1 gap-0.5">
          <Text className="text-base font-bold tracking-tight text-foreground" numberOfLines={1}>
            Complaint / Helpdesk Template
          </Text>
          <Text className="text-2xs font-medium text-muted-foreground">
            Modify details, enter custom category & attach photos
          </Text>
          <View className="mt-2 self-start rounded-full bg-secondary px-3 py-1">
            <Text className="text-2xs font-bold text-primary-ink" numberOfLines={1}>
              Helpdesk Ticket
            </Text>
          </View>
        </View>
        {Boolean(onCancel) && (
          <Pressable
            onPress={onCancel}
            hitSlop={8}
            className="h-8 w-8 items-center justify-center rounded-full bg-muted active:opacity-80"
            accessibilityRole="button"
            accessibilityLabel="Close template"
          >
            <Icon as={X} size={16} className="text-muted-foreground" />
          </Pressable>
        )}
      </View>

      {/* Field 1: Issue Title */}
      <View className="gap-2">
        <Text className="text-xs font-semibold text-foreground">Issue Title *</Text>
        <View className="flex-row items-center min-h-touch bg-card border border-input rounded-xl px-3">
          <RNTextInput
            accessibilityLabel={"Issue Title"}
            value={title}
            onChangeText={setTitle}
            editable={!disabled && !isSubmitting}
            placeholder="e.g. Water leak under kitchen sink"
            placeholderTextColor={colors.subtle}
            className="flex-1 text-sm text-foreground py-2"
            testID="complaint-title-input"
          />
        </View>
      </View>

      {/* Field 2: Category Chips with Custom Part */}
      <View className="gap-2">
        <View className="flex-row justify-between items-center">
          <Text className="text-xs font-semibold text-foreground">Issue Category</Text>
          {isCustomCategory && (
            <Text className="text-2xs font-bold text-primary-ink">Custom Enabled</Text>
          )}
        </View>
        <View className="flex-row flex-wrap gap-2">
          {categories.map((cat) => {
            const isSelected = !isCustomCategory && category === cat;
            return (
              <Pressable
                accessibilityState={{ selected: !!isSelected }}
                key={cat}
                disabled={disabled || isSubmitting}
                onPress={() => {
                  setIsCustomCategory(false);
                  setCategory(cat);
                }}
                className={`min-h-[2.75rem] justify-center rounded-full border px-4 ${
                  isSelected
                    ? 'bg-primary border-primary'
                    : 'bg-card border-border active:bg-muted'
                }`}
                accessibilityRole="button"
                accessibilityLabel={`Category ${cat}`}
              >
                <Text
                  className={`text-xs font-semibold ${
                    isSelected ? 'text-primary-foreground' : 'text-foreground'
                  }`}
                >
                  {cat}
                </Text>
              </Pressable>
            );
          })}

          {/* Custom Category Chip */}
          <Pressable
            accessibilityState={{ selected: !!(isCustomCategory) }}
            disabled={disabled || isSubmitting}
            onPress={() => {
              setIsCustomCategory(true);
              setCategory('Custom');
            }}
            className={`min-h-[2.75rem] justify-center rounded-full border px-4 ${
              isCustomCategory
                ? 'bg-primary border-primary'
                : 'bg-card border-border active:bg-muted'
            }`}
            accessibilityRole="button"
            accessibilityLabel="Custom Category"
          >
            <Text
              className={`text-xs font-semibold ${
                isCustomCategory ? 'text-primary-foreground' : 'text-foreground'
              }`}
            >
              + Custom
            </Text>
          </Pressable>
        </View>

        {isCustomCategory && (
          <View className="mt-1 flex-row items-center min-h-touch bg-card border border-primary rounded-xl px-3">
            <RNTextInput
              accessibilityLabel={"Custom category"}
              value={customCategoryText}
              onChangeText={setCustomCategoryText}
              editable={!disabled && !isSubmitting}
              placeholder="Enter custom category (e.g. Garden Landscaping, Intercom)..."
              placeholderTextColor={colors.subtle}
              className="flex-1 text-sm text-foreground py-2"
              testID="complaint-custom-category-input"
            />
          </View>
        )}
      </View>

      {/* Field 3: Priority */}
      <View className="gap-2">
        <Text className="text-xs font-semibold text-foreground">Priority / Urgency</Text>
        <View className="flex-row gap-2">
          {priorities.map((p) => {
            const isSelected = priority === p;
            return (
              <Pressable
                key={p}
                disabled={disabled || isSubmitting}
                onPress={() => setPriority(p)}
                className={`min-h-[2.75rem] flex-1 items-center justify-center rounded-full border px-1 ${getPriorityStyle(p)} active:opacity-70`}
                accessibilityRole="button"
                accessibilityLabel={`Priority ${p}`}
              >
                <Text
                  className={`text-xs font-semibold ${
                    isSelected ? getPriorityTextStyle(p) : 'text-foreground'
                  }`}
                >
                  {p}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Field 4: Location / Unit */}
      <View className="gap-2">
        <Text className="text-xs font-semibold text-foreground">Location / Unit</Text>
        <View className="flex-row items-center min-h-touch bg-card border border-input rounded-xl px-3 gap-2">
          <Icon as={MapPin} size={16} className="text-muted-foreground" />
          <RNTextInput
            accessibilityLabel={"Location / Unit"}
            value={location}
            onChangeText={setLocation}
            editable={!disabled && !isSubmitting}
            placeholder="e.g. Villa 104, Kitchen or Block B Lift Area"
            placeholderTextColor={colors.subtle}
            className="flex-1 text-sm text-foreground py-2"
            testID="complaint-location-input"
          />
        </View>
      </View>

      {/* Field 5: Description */}
      <View className="gap-2">
        <Text className="text-xs font-semibold text-foreground">Issue Description *</Text>
        <View className="min-h-touch bg-card border border-input rounded-xl px-3">
          <RNTextInput
            accessibilityLabel={"Issue Description"}
            value={description}
            onChangeText={setDescription}
            editable={!disabled && !isSubmitting}
            multiline
            numberOfLines={3}
            placeholder="Describe the problem, when it started, or special instructions..."
            placeholderTextColor={colors.subtle}
            className="text-sm text-foreground min-h-[4rem] py-3"
            testID="complaint-description-input"
          />
        </View>
      </View>

      {/* Field 6: Live Camera & Gallery Photo Attachments (Max 5) */}
      <View className="gap-2 border-t border-border pt-4">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <Icon as={ImageIcon} size={16} className="text-primary" />
            <Text className="text-xs font-semibold text-foreground">
              Incident Photos & Evidence
            </Text>
          </View>
          <Text className="text-2xs font-semibold text-muted-foreground">
            {attachments.length} / 5 photos
          </Text>
        </View>

        <AttachmentPicker
          attachments={attachments}
          onAdd={(newFiles) => {
            setAttachments((prev) => [...prev, ...newFiles].slice(0, 5));
          }}
          onRemove={(idx) => {
            setAttachments((prev) => prev.filter((_, i) => i !== idx));
          }}
          maxFiles={5}
          accept="images"
        />
      </View>

      {/* Error Banner */}
      {errorMessage && (
        <View
          accessibilityRole="alert"
          className="flex-row items-center gap-3 rounded-xl border border-danger/20 bg-danger-soft p-3"
        >
          <Icon as={AlertCircle} size={16} className="shrink-0 text-danger" />
          <Text className="flex-1 text-xs font-medium leading-snug text-danger">
            {errorMessage}
          </Text>
        </View>
      )}

      {/* Action CTA */}
      <View className="gap-2 border-t border-border pt-4">
        <Button
          disabled={disabled || isSubmitting}
          loading={isSubmitting}
          onPress={handleCreateComplaint}
          leftIcon={Check}
          className="w-full"
          accessibilityLabel="Confirm & Submit Ticket"
          testID="confirm-submit-complaint-cta"
        >
          {isSubmitting ? 'Submitting Ticket...' : 'Confirm & Submit Ticket'}
        </Button>
      </View>
    </View>
  );
};
