import React, { useState } from 'react';
import { View, TextInput as RNTextInput, Pressable, ActivityIndicator, Platform } from 'react-native';
import {
  Wrench,
  AlertCircle,
  Check,
  CheckCircle2,
  MapPin,
  Tag,
  ArrowUpRight,
  ShieldAlert,
  Image as ImageIcon,
  X,
} from 'lucide-react-native';
import { Text } from '@/components/ui/text';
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
    switch (p.toLowerCase()) {
      case 'critical':
      case 'urgent':
        return priority === p
          ? 'bg-rose-500 border-rose-500'
          : 'bg-card border-border/80 active:bg-secondary';
      case 'high':
        return priority === p
          ? 'bg-amber-500 border-amber-500'
          : 'bg-card border-border/80 active:bg-secondary';
      case 'medium':
        return priority === p
          ? 'bg-primary border-primary'
          : 'bg-card border-border/80 active:bg-secondary';
      case 'low':
      default:
        return priority === p
          ? 'bg-blue-500 border-blue-500'
          : 'bg-card border-border/80 active:bg-secondary';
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
      <View className="mt-3 p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl shadow-xs gap-3">
        <View className="flex-row items-center gap-2">
          <View className="w-8 h-8 rounded-full bg-emerald-500/20 items-center justify-center">
            <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400" />
          </View>
          <View className="flex-1">
            <Text className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
              Complaint Ticket Raised Successfully!
            </Text>
            <Text className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80">
              Assigned to Society Maintenance Team
            </Text>
          </View>
          <View className="bg-emerald-500/20 px-2.5 py-0.5 rounded-full border border-emerald-500/40">
            <Text className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-300">
              #{createdResult.id}
            </Text>
          </View>
        </View>

        <View className="bg-card/90 rounded-xl p-3 border border-border/80 gap-1.5">
          <Text className="text-sm font-bold text-foreground">{createdResult.title || title}</Text>
          <Text className="text-xs text-muted-foreground">
            Category: {isCustomCategory ? customCategoryText || 'Custom' : category} • Priority: {priority}
          </Text>
          {location.trim() ? (
            <Text className="text-[11px] text-muted-foreground">
              Location: {location}
            </Text>
          ) : null}
          {attachments.length > 0 && (
            <Text className="text-[10px] text-primary font-semibold">
              ✓ {attachments.length} photo{attachments.length > 1 ? 's' : ''} attached
            </Text>
          )}
        </View>

        {onNavigate && (
          <Pressable
            onPress={() => onNavigate('/(resident)/complaints/my-tickets')}
            className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 active:bg-emerald-700 flex-row items-center justify-center gap-1.5 shadow-2xs"
            accessibilityRole="button"
            accessibilityLabel="View in My Tickets"
          >
            <Text className="text-xs font-bold text-white">View in My Tickets</Text>
            <ArrowUpRight size={13} color="white" />
          </Pressable>
        )}
      </View>
    );
  }

  return (
    <View className="mt-3 p-3.5 bg-secondary/40 border border-primary/30 rounded-2xl shadow-xs gap-3">
      {/* Header */}
      <View className="flex-row items-center justify-between pb-2 border-b border-border/40">
        <View className="flex-row items-center gap-2 flex-1 me-2">
          <View className="w-7 h-7 rounded-lg bg-primary/15 items-center justify-center">
            <Wrench size={16} className="text-primary" />
          </View>
          <View className="flex-1">
            <Text className="text-xs font-bold text-foreground" numberOfLines={1}>
              Complaint / Helpdesk Template
            </Text>
            <Text className="text-[10px] text-muted-foreground">
              Modify details, enter custom category & attach photos
            </Text>
          </View>
        </View>

        <View className="flex-row items-center gap-1.5">
          <View className="bg-primary/10 px-2.5 py-0.5 rounded-full border border-primary/30">
            <Text className="text-[10px] font-bold text-primary">
              Helpdesk Ticket
            </Text>
          </View>
          {Boolean(onCancel) && (
            <Pressable
              onPress={onCancel}
              hitSlop={6}
              className="p-1 rounded-full bg-secondary active:bg-secondary/80"
              accessibilityRole="button"
              accessibilityLabel="Close template"
            >
              <X size={14} className="text-muted-foreground" />
            </Pressable>
          )}
        </View>
      </View>

      {/* Field 1: Issue Title */}
      <View className="gap-1">
        <Text className="text-[11px] font-bold text-foreground">Issue Title *</Text>
        <View className="flex-row items-center bg-card border border-border/80 rounded-xl px-2.5 py-1.5 shadow-2xs">
          <RNTextInput
            value={title}
            onChangeText={setTitle}
            editable={!disabled && !isSubmitting}
            placeholder="e.g. Water leak under kitchen sink"
            placeholderTextColor="#94a3b8"
            className="flex-1 text-xs text-foreground py-0.5"
            testID="complaint-title-input"
          />
        </View>
      </View>

      {/* Field 2: Category Chips with Custom Part */}
      <View className="gap-1">
        <View className="flex-row justify-between items-center">
          <Text className="text-[11px] font-bold text-foreground">Issue Category</Text>
          {isCustomCategory && (
            <Text className="text-[10px] font-bold text-primary">Custom Enabled</Text>
          )}
        </View>
        <View className="flex-row flex-wrap gap-1.5">
          {categories.map((cat) => {
            const isSelected = !isCustomCategory && category === cat;
            return (
              <Pressable
                key={cat}
                disabled={disabled || isSubmitting}
                onPress={() => {
                  setIsCustomCategory(false);
                  setCategory(cat);
                }}
                className={`px-2.5 py-1 rounded-lg border text-xs ${
                  isSelected
                    ? 'bg-primary border-primary'
                    : 'bg-card border-border/80 active:bg-secondary'
                }`}
                accessibilityRole="button"
                accessibilityLabel={`Category ${cat}`}
              >
                <Text
                  className={`text-[11px] font-semibold ${
                    isSelected ? 'text-primary-foreground font-bold' : 'text-foreground'
                  }`}
                >
                  {cat}
                </Text>
              </Pressable>
            );
          })}

          {/* Custom Category Chip */}
          <Pressable
            disabled={disabled || isSubmitting}
            onPress={() => {
              setIsCustomCategory(true);
              setCategory('Custom');
            }}
            className={`px-2.5 py-1 rounded-lg border text-xs ${
              isCustomCategory
                ? 'bg-primary border-primary'
                : 'bg-card border-border/80 active:bg-secondary'
            }`}
            accessibilityRole="button"
            accessibilityLabel="Custom Category"
          >
            <Text
              className={`text-[11px] font-semibold ${
                isCustomCategory ? 'text-primary-foreground font-bold' : 'text-foreground'
              }`}
            >
              + Custom
            </Text>
          </Pressable>
        </View>

        {isCustomCategory && (
          <View className="mt-1 flex-row items-center bg-card border border-primary/60 rounded-xl px-2.5 py-1.5 shadow-2xs">
            <RNTextInput
              value={customCategoryText}
              onChangeText={setCustomCategoryText}
              editable={!disabled && !isSubmitting}
              placeholder="Enter custom category (e.g. Garden Landscaping, Intercom)..."
              placeholderTextColor="#94a3b8"
              className="flex-1 text-xs text-foreground py-0.5"
              testID="complaint-custom-category-input"
            />
          </View>
        )}
      </View>

      {/* Field 3: Priority */}
      <View className="gap-1">
        <Text className="text-[11px] font-bold text-foreground">Priority / Urgency</Text>
        <View className="flex-row gap-1.5">
          {priorities.map((p) => {
            const isSelected = priority === p;
            return (
              <Pressable
                key={p}
                disabled={disabled || isSubmitting}
                onPress={() => setPriority(p)}
                className={`flex-1 py-1 rounded-lg border items-center justify-center ${getPriorityStyle(p)}`}
                accessibilityRole="button"
                accessibilityLabel={`Priority ${p}`}
              >
                <Text
                  className={`text-xs ${
                    isSelected ? 'text-white font-bold' : 'text-muted-foreground font-medium'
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
      <View className="gap-1">
        <Text className="text-[11px] font-bold text-foreground">Location / Unit</Text>
        <View className="flex-row items-center bg-card border border-border/80 rounded-xl px-2.5 py-1.5 shadow-2xs gap-1.5">
          <MapPin size={13} className="text-muted-foreground" />
          <RNTextInput
            value={location}
            onChangeText={setLocation}
            editable={!disabled && !isSubmitting}
            placeholder="e.g. Villa 104, Kitchen or Block B Lift Area"
            placeholderTextColor="#94a3b8"
            className="flex-1 text-xs text-foreground py-0.5"
            testID="complaint-location-input"
          />
        </View>
      </View>

      {/* Field 5: Description */}
      <View className="gap-1">
        <Text className="text-[11px] font-bold text-foreground">Issue Description *</Text>
        <View className="bg-card border border-border/80 rounded-xl px-2.5 py-1.5 shadow-2xs">
          <RNTextInput
            value={description}
            onChangeText={setDescription}
            editable={!disabled && !isSubmitting}
            multiline
            numberOfLines={3}
            placeholder="Describe the problem, when it started, or special instructions..."
            placeholderTextColor="#94a3b8"
            className="text-xs text-foreground min-h-[50px] py-0"
            testID="complaint-description-input"
          />
        </View>
      </View>

      {/* Field 6: Live Camera & Gallery Photo Attachments (Max 5) */}
      <View className="gap-1.5 pt-2 border-t border-border/40">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-1.5">
            <ImageIcon size={13} className="text-primary" />
            <Text className="text-[11px] font-bold text-foreground">
              Incident Photos & Evidence
            </Text>
          </View>
          <Text className="text-[10px] font-semibold text-muted-foreground">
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
        <View className="p-2 bg-rose-500/10 border border-rose-500/30 rounded-xl flex-row items-center gap-1.5">
          <AlertCircle size={14} className="text-rose-500 shrink-0" />
          <Text className="text-xs text-rose-600 dark:text-rose-400 flex-1 leading-snug">
            {errorMessage}
          </Text>
        </View>
      )}

      {/* Action CTA */}
      <View className="gap-2 pt-1 border-t border-border/40">
        <Pressable
          disabled={disabled || isSubmitting}
          onPress={handleCreateComplaint}
          className={`w-full py-2.5 px-4 rounded-xl items-center justify-center flex-row gap-1.5 shadow-2xs ${
            isSubmitting ? 'bg-primary/60' : 'bg-primary active:bg-primary/90'
          }`}
          accessibilityRole="button"
          accessibilityLabel="Confirm & Submit Ticket"
          testID="confirm-submit-complaint-cta"
        >
          {isSubmitting ? (
            <>
              <ActivityIndicator size="small" color="white" />
              <Text className="text-xs font-bold text-primary-foreground">
                Submitting Ticket...
              </Text>
            </>
          ) : (
            <>
              <Check size={14} color="white" />
              <Text className="text-xs font-bold text-primary-foreground">
                Confirm & Submit Ticket
              </Text>
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
};
