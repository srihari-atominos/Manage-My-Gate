import { firstFieldError } from '@/src/utils/validation';
import React, { useState } from 'react';
import { View, TextInput as RNTextInput, Pressable, ActivityIndicator } from 'react-native';
import {
  ShieldCheck,
  Car,
  Package,
  Wrench,
  Users,
  Calendar,
  Clock,
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ArrowUpRight,
  Plus,
  Minus,
} from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { useTheme } from '@/lib/theme';
import visitorService from '@/src/features/visitor/services/visitorService';

export type VisitorArchetypeKey = 'GUEST' | 'CAB' | 'DELIVERY' | 'SERVICE' | 'GROUP';

export interface AIVisitorPassTemplateData {
  passType?: VisitorArchetypeKey;
  visitorName?: string;
  phone?: string;
  vendor?: string;
  deliveryPartner?: string;
  serviceCategory?: string;
  visitorCount?: number;
  purpose?: string;
  vehicleNumber?: string;
  date?: string;
  dateLabel?: string;
  slotTime?: string;
  datePresets?: string[];
  timePresets?: string[];
  cabProviders?: string[];
  deliveryPartners?: string[];
  serviceCategories?: string[];
  allowCustomDate?: boolean;
  allowCustomTime?: boolean;
}

export interface AIVisitorPassTemplateCardProps {
  template: AIVisitorPassTemplateData;
  disabled?: boolean;
  onNavigate?: (route: string) => void;
  onCreatedSuccess?: (result: any) => void;
  onCancel?: () => void;
}

const DEFAULT_CAB_PROVIDERS = ['Uber', 'Ola', 'Rapido', 'BluSmart', 'Auto / Local Taxi', 'Other'];
const DEFAULT_DELIVERY_PARTNERS = ['Swiggy', 'Zomato', 'Amazon', 'Flipkart', 'Blinkit', 'Courier', 'Other'];
const DEFAULT_SERVICE_CATEGORIES = ['Maid', 'Cook', 'Plumber', 'Electrician', 'Carpenter', 'Pest Control', 'Other'];
const DEFAULT_DATE_PRESETS = ['Today', 'Tomorrow', 'This Saturday', 'This Sunday'];
const DEFAULT_TIME_PRESETS = ['Immediate (Right Now)', 'In 15 Mins', 'In 30 Mins', 'In 1 Hour', 'Evening (6:00 PM)'];
const PURPOSE_PRESETS = ['Personal Visit', 'Family', 'Party / Event', 'Meeting'];

/**
 * Calculates ISO date strings for quick date presets
 */
function getDateFromPreset(preset: string): string {
  const d = new Date();
  if (preset === 'Tomorrow') {
    d.setDate(d.getDate() + 1);
  } else if (preset === 'This Saturday') {
    const day = d.getDay();
    const diff = (6 - day + 7) % 7 || 7;
    d.setDate(d.getDate() + diff);
  } else if (preset === 'This Sunday') {
    const day = d.getDay();
    const diff = (7 - day) % 7 || 7;
    d.setDate(d.getDate() + diff);
  }
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const dateStr = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${dateStr}`;
}

/**
 * Converts a 12-hour or 24-hour time string into a 24-hour HH:mm string
 */
function resolveTime24(raw: string, defaultMeridian: 'AM' | 'PM' = 'PM'): string {
  if (!raw) return '10:00';
  const clean = raw.trim().toLowerCase();

  // 1. 12-hour with explicit meridian in string (e.g. "6:30 pm", "06:30am")
  const m12 = clean.match(/^(0?[1-9]|1[0-2])(?::([0-5]\d))?\s*(am|pm)$/);
  if (m12) {
    let h = parseInt(m12[1], 10);
    const m = m12[2] || '00';
    const mer = m12[3];
    if (mer === 'pm' && h < 12) h += 12;
    if (mer === 'am' && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${m}`;
  }

  // 2. Unambiguous 24-hour time (hour >= 13, e.g. "17:30", "22:00")
  const m24Strict = clean.match(/^(1[3-9]|2[0-3]):([0-5]\d)$/);
  if (m24Strict) {
    return `${m24Strict[1]}:${m24Strict[2]}`;
  }

  // 3. Ambiguous time (1 to 12 with optional minutes, e.g. "6", "06:30", "12:00")
  // Use selected defaultMeridian
  const mAmbiguous = clean.match(/^(0?[1-9]|1[0-2])(?::([0-5]\d))?$/);
  if (mAmbiguous) {
    let h = parseInt(mAmbiguous[1], 10);
    const m = mAmbiguous[2] || '00';
    if (defaultMeridian === 'PM' && h < 12) h += 12;
    if (defaultMeridian === 'AM' && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${m}`;
  }

  // 4. Fallback 24-hour matching (e.g. "00:30")
  const m24 = clean.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (m24) {
    return `${m24[1]}:${m24[2]}`;
  }

  return '10:00';
}

export function getArchetypeTitle(type: VisitorArchetypeKey): string {
  switch (type) {
    case 'CAB':
      return 'Cab & Taxi Gate Pass';
    case 'DELIVERY':
      return 'Delivery Agent Pass';
    case 'SERVICE':
      return 'Staff & Service Pass';
    case 'GROUP':
      return 'Group Visit Pass';
    case 'GUEST':
    default:
      return 'Guest Security Pass';
  }
}

export function getArchetypeChipLabel(type: VisitorArchetypeKey): string {
  switch (type) {
    case 'CAB':
      return 'Cab / Auto';
    case 'DELIVERY':
      return 'Delivery';
    case 'SERVICE':
      return 'Service';
    case 'GROUP':
      return 'Group';
    case 'GUEST':
    default:
      return 'Guest';
  }
}

export const AIVisitorPassTemplateCard: React.FC<AIVisitorPassTemplateCardProps> = ({
  template,
  disabled = false,
  onNavigate,
  onCreatedSuccess,
  onCancel,
}) => {
  const { colors } = useTheme();
  // Current Archetype
  const [passType, setPassType] = useState<VisitorArchetypeKey>(template.passType || 'GUEST');

  // GUEST fields
  const [visitorName, setVisitorName] = useState<string>(template.visitorName || '');
  const [phone, setPhone] = useState<string>(template.phone || '');
  const [purpose, setPurpose] = useState<string>(template.purpose || 'Personal Visit');

  // CAB fields
  const cabProviders = template.cabProviders || DEFAULT_CAB_PROVIDERS;
  const initialIsCustomCab = Boolean(template.vendor && !cabProviders.includes(template.vendor));
  const [isCustomCab, setIsCustomCab] = useState<boolean>(initialIsCustomCab);
  const [customCabText, setCustomCabText] = useState<string>(initialIsCustomCab ? template.vendor || '' : '');
  const [vendor, setVendor] = useState<string>(
    initialIsCustomCab ? 'Other' : template.vendor !== undefined ? template.vendor : cabProviders[0]
  );
  const [driverName, setDriverName] = useState<string>(template.visitorName || `${vendor || 'Cab'} Driver`);
  const [vehicleNumber, setVehicleNumber] = useState<string>(template.vehicleNumber || '');

  // DELIVERY fields
  const deliveryPartners = template.deliveryPartners || DEFAULT_DELIVERY_PARTNERS;
  const initialIsCustomDelivery = Boolean(template.deliveryPartner && !deliveryPartners.includes(template.deliveryPartner));
  const [isCustomDelivery, setIsCustomDelivery] = useState<boolean>(initialIsCustomDelivery);
  const [customDeliveryText, setCustomDeliveryText] = useState<string>(initialIsCustomDelivery ? template.deliveryPartner || '' : '');
  const [deliveryPartner, setDeliveryPartner] = useState<string>(
    initialIsCustomDelivery ? 'Other' : template.deliveryPartner !== undefined ? template.deliveryPartner : deliveryPartners[0]
  );
  const [agentName, setAgentName] = useState<string>(template.visitorName || `${deliveryPartner || 'Delivery'} Agent`);
  const [deliveryAction, setDeliveryAction] = useState<string>('Leave at Door');

  // SERVICE fields
  const serviceCategories = template.serviceCategories || DEFAULT_SERVICE_CATEGORIES;
  const initialIsCustomService = Boolean(template.serviceCategory && !serviceCategories.includes(template.serviceCategory));
  const [isCustomService, setIsCustomService] = useState<boolean>(initialIsCustomService);
  const [customServiceText, setCustomServiceText] = useState<string>(initialIsCustomService ? template.serviceCategory || '' : '');
  const [serviceCategory, setServiceCategory] = useState<string>(
    initialIsCustomService ? 'Other' : template.serviceCategory !== undefined ? template.serviceCategory : serviceCategories[0]
  );
  const [staffName, setStaffName] = useState<string>(template.visitorName || '');

  // GROUP fields
  const [groupTitle, setGroupTitle] = useState<string>(template.visitorName || '');
  const [visitorCount, setVisitorCount] = useState<number>(template.visitorCount && template.visitorCount >= 2 ? template.visitorCount : 2);

  // Universal Date State
  const datePresets = template.datePresets || DEFAULT_DATE_PRESETS;
  const [datePreset, setDatePreset] = useState<string>(template.dateLabel || 'Today');
  const [isCustomDate, setIsCustomDate] = useState<boolean>(Boolean(template.date && !datePresets.includes(template.dateLabel || '')));
  const [customDateInput, setCustomDateInput] = useState<string>(template.date || getDateFromPreset('Today'));

  // Universal Time State
  const timePresets = template.timePresets || DEFAULT_TIME_PRESETS;
  const [timePreset, setTimePreset] = useState<string>(template.slotTime ? 'Custom' : 'Immediate (Right Now)');
  const [isCustomTime, setIsCustomTime] = useState<boolean>(Boolean(template.slotTime));
  const [customTimeInput, setCustomTimeInput] = useState<string>(template.slotTime || '17:00');
  const [timeMeridian, setTimeMeridian] = useState<'AM' | 'PM'>('PM');

  // Submission & Feedback UI state
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<any | null>(null);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  // Validate compulsory fields according to current archetype
  const validateCompulsoryFields = (): string | null => {
    if (passType === 'GUEST') {
      if (!visitorName.trim()) {
        return 'Visitor Full Name is compulsory for Guest Pass security approval.';
      }
      if (!phone.trim()) {
        return 'Visitor Phone Number is compulsory for Guest Pass security approval.';
      }
    } else if (passType === 'CAB') {
      const activeVendor = isCustomCab ? customCabText.trim() : vendor.trim();
      if (!activeVendor) {
        return 'Cab Provider is compulsory (e.g. Uber, Ola, Rapido).';
      }
    } else if (passType === 'DELIVERY') {
      const activePartner = isCustomDelivery ? customDeliveryText.trim() : deliveryPartner.trim();
      if (!activePartner) {
        return 'Delivery Partner is compulsory (e.g. Swiggy, Zomato, Amazon).';
      }
    } else if (passType === 'SERVICE') {
      const activeCat = isCustomService ? customServiceText.trim() : serviceCategory.trim();
      if (!activeCat) {
        return 'Service Category / Trade is compulsory.';
      }
      if (!staffName.trim()) {
        return 'Staff / Provider Name is compulsory for contractor entry.';
      }
    } else if (passType === 'GROUP') {
      if (!groupTitle.trim()) {
        return 'Group / Event Title is compulsory.';
      }
      if (!visitorCount || visitorCount < 2) {
        return 'Expected Guest Count is compulsory (minimum 2 visitors).';
      }
    }

    if (isCustomDate && !customDateInput.trim()) {
      return 'Please enter a valid visit date (YYYY-MM-DD).';
    }

    if (isCustomTime && !customTimeInput.trim()) {
      return 'Please enter a valid arrival time (e.g. 05:30 PM or 17:30).';
    }

    return null;
  };

  const getResolvedDateString = (): string => {
    if (isCustomDate) {
      return customDateInput.trim() || getDateFromPreset('Today');
    }
    return getDateFromPreset(datePreset);
  };

  const getResolvedTimeString = (): string => {
    if (isCustomTime) {
      return resolveTime24(customTimeInput, timeMeridian);
    }
    if (timePreset === 'In 15 Mins') {
      const d = new Date();
      d.setMinutes(d.getMinutes() + 15);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    if (timePreset === 'In 30 Mins') {
      const d = new Date();
      d.setMinutes(d.getMinutes() + 30);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    if (timePreset === 'In 1 Hour') {
      const d = new Date();
      d.setHours(d.getHours() + 1);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    if (timePreset === 'Evening (6:00 PM)') {
      return '18:00';
    }
    // Immediate (Right Now)
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  };

  const buildPassPayload = () => {
    const chosenDate = getResolvedDateString();
    const chosenTime = getResolvedTimeString();

    const [year, month, day] = chosenDate.split('-').map(Number);
    const [hour, minute] = chosenTime.split(':').map(Number);

    const startObj = new Date(year, (month || 1) - 1, day || 1, hour || 0, minute || 0, 0);
    const endObj = new Date(startObj);
    endObj.setHours(23, 59, 59, 999);

    const validity = {
      startDate: startObj.toISOString(),
      endDate: endObj.toISOString(),
      timeWindowStart: chosenTime,
      timeWindowEnd: '23:59',
    };

    if (passType === 'GUEST') {
      return {
        passType: 'GUEST',
        visitorDetails: {
          name: visitorName.trim(),
          phone: phone.trim() || undefined,
        },
        purpose: purpose.trim() || 'Personal Visit',
        validity,
        usageLimit: { maxUses: 1 },
      };
    }

    if (passType === 'CAB') {
      const activeVendor = isCustomCab ? customCabText.trim() : vendor.trim() || 'Uber';
      return {
        passType: 'CAB',
        visitorDetails: {
          name: driverName.trim() || `${activeVendor} Driver`,
        },
        vehicleDetails: {
          vendor: activeVendor,
          number: vehicleNumber.trim() || undefined,
        },
        validity,
        usageLimit: { maxUses: 1 },
      };
    }

    if (passType === 'DELIVERY') {
      const activePartner = isCustomDelivery ? customDeliveryText.trim() : deliveryPartner.trim() || 'Swiggy';
      return {
        passType: 'DELIVERY',
        visitorDetails: {
          name: agentName.trim() || `${activePartner} Delivery`,
        },
        deliveryDetails: {
          partner: activePartner,
          deliveryAction,
          packageCount: 1,
        },
        validity,
        usageLimit: { maxUses: 1 },
      };
    }

    if (passType === 'SERVICE') {
      const activeCat = isCustomService ? customServiceText.trim() : serviceCategory.trim() || 'General';
      return {
        passType: 'SERVICE',
        visitorDetails: {
          name: staffName.trim(),
          phone: phone.trim() || undefined,
        },
        serviceDetails: {
          category: activeCat,
        },
        validity,
        usageLimit: { maxUses: 1 },
      };
    }

    // GROUP Pass
    return {
      passType: 'GUEST',
      isGroupPass: true,
      visitorDetails: {
        name: groupTitle.trim(),
      },
      purpose: purpose.trim() || 'Group Event',
      validity,
      usageLimit: { maxUses: visitorCount || 2 },
    };
  };

  const handleGeneratePass = async () => {
    const validationError = validateCompulsoryFields();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const payload = buildPassPayload();
      const res = await visitorService.createPass(payload);
      const passData = res?.data?.data || res?.data || res;
      setCreatedResult(passData);
      onCreatedSuccess?.(passData);
    } catch (err: any) {
      const msg = firstFieldError(err)?.message || err?.response?.data?.message || err?.message || 'Failed to issue visitor pass.';
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getArchetypeIcon = () => {
    switch (passType) {
      case 'CAB':
        return <Icon as={Car} size={16} className="text-primary" />;
      case 'DELIVERY':
        return <Icon as={Package} size={16} className="text-primary" />;
      case 'SERVICE':
        return <Icon as={Wrench} size={16} className="text-primary" />;
      case 'GROUP':
        return <Icon as={Users} size={16} className="text-primary" />;
      case 'GUEST':
      default:
        return <Icon as={ShieldCheck} size={16} className="text-primary" />;
    }
  };

  // SUCCESS CARD
  if (createdResult) {
    const passCode =
      createdResult.passCode ||
      createdResult.code ||
      createdResult._id?.slice(-6)?.toUpperCase() ||
      'GP-VALIDATED';

    return (
      <View
        testID="ai-visitor-pass-success-card"
        className="mt-3 w-full rounded-2xl border border-success/30 bg-card p-4 shadow-xs"
      >
        <View className="flex-row items-center gap-2 mb-3">
          <View className="h-9 w-9 items-center justify-center rounded-full bg-success-soft">
            <Icon as={CheckCircle2} size={18} className="text-success" />
          </View>
          <View className="flex-1">
            <Text className="text-xs font-bold text-foreground">
              {getArchetypeTitle(passType)} Issued
            </Text>
            <Text className="text-2xs text-muted-foreground">
              Pre-approved for gated community security gate entry
            </Text>
          </View>
        </View>

        {/* Pass Code Badge */}
        <View className="mb-3 items-center rounded-xl bg-success-soft p-4">
          <Text className="text-2xs font-semibold text-success uppercase tracking-widest">
            GATE ACCESS PASS CODE
          </Text>
          <Text className="text-xl font-extrabold text-foreground tracking-wider my-0.5">
            {passCode}
          </Text>
          <Text className="text-2xs text-muted-foreground">
            Valid on {getResolvedDateString()} from {getResolvedTimeString()}
          </Text>
        </View>

        {/* Actions */}
        <View className="flex-row items-center gap-2">
          <Pressable
            accessibilityRole="button"
            testID="copy-pass-code-btn"
            onPress={() => setCopiedCode(true)}
            className="min-h-touch flex-1 py-3 px-3 rounded-full bg-secondary flex-row items-center justify-center gap-2 active:bg-secondary/70"
          >
            {copiedCode ? (
              <>
                <Icon as={Check} size={14} className="text-success" />
                <Text className="text-xs font-medium text-success">Copied!</Text>
              </>
            ) : (
              <>
                <Icon as={Copy} size={14} className="text-muted-foreground" />
                <Text className="text-xs font-medium text-foreground">Copy Code</Text>
              </>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            testID="view-passes-btn"
            onPress={() => onNavigate?.('/(resident)/visitor/resident-passes')}
            className="min-h-touch flex-1 py-3 px-3 rounded-full bg-primary flex-row items-center justify-center gap-2 active:opacity-90"
          >
            <Text className="text-xs font-semibold text-primary-foreground">View Pass</Text>
            <Icon as={ArrowUpRight} size={14} className="text-primary-foreground" />
          </Pressable>
        </View>
      </View>
    );
  }

  // INTERACTIVE CREATION CARD
  return (
    <View
      testID="ai-visitor-pass-template-card"
      className="mt-3 w-full rounded-2xl border border-border/60 bg-card p-4 shadow-xs"
    >
      {/* Header & Archetype Indicator */}
      <View className="flex-row items-center justify-between pb-3 border-b border-border">
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          <View className="h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
            {getArchetypeIcon()}
          </View>
          <View className="min-w-0 flex-1">
            <Text className="text-xs font-bold text-foreground" numberOfLines={1}>
              {getArchetypeTitle(passType)}
            </Text>
            <Text className="text-2xs text-muted-foreground" numberOfLines={2}>Pre-approved entry pass for security gate</Text>
          </View>
        </View>
      </View>

      {/* Archetype Quick Switcher Pills */}
      <View className="flex-row flex-wrap gap-2 my-3">
        {(['GUEST', 'CAB', 'DELIVERY', 'SERVICE', 'GROUP'] as VisitorArchetypeKey[]).map((type) => {
          const isSelected = passType === type;
          return (
            <Pressable
              accessibilityState={{ selected: !!isSelected }}
              accessibilityRole="button"
              key={type}
              testID={`archetype-chip-${type}`}
              disabled={disabled || isSubmitting}
              onPress={() => {
                setPassType(type);
                setErrorMessage(null);
              }}
              className={`min-h-[2.75rem] justify-center rounded-full border px-4 ${
                isSelected
                  ? 'bg-primary border-primary'
                  : 'bg-card border-border active:bg-muted'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  isSelected ? 'text-primary-foreground' : 'text-foreground'
                }`}
              >
                {getArchetypeChipLabel(type)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* DYNAMIC FORM PER ARCHETYPE */}
      {/* 1. GUEST FORM */}
      {passType === 'GUEST' && (
        <View className="gap-3 mb-3">
          <View>
            <Text className="text-xs font-semibold text-foreground mb-2">
              Visitor Full Name <Text className="text-danger font-bold">*</Text>
            </Text>
            <RNTextInput
              accessibilityLabel={"Visitor Full Name"}
              testID="input-visitor-name"
              placeholder="e.g. Ramesh Chandra, Priya Sharma"
              placeholderTextColor={colors.subtle}
              value={visitorName}
              onChangeText={(text) => {
                setVisitorName(text);
                if (errorMessage) setErrorMessage(null);
              }}
              editable={!disabled && !isSubmitting}
              className="min-h-touch px-3 py-2 rounded-xl border border-input bg-card text-foreground text-sm"
            />
          </View>

          <View>
            <Text className="text-xs font-semibold text-foreground mb-2">Contact Phone *</Text>
            <RNTextInput
              accessibilityLabel={"Contact Phone, required"}
              testID="input-phone"
              placeholder="10-digit mobile number"
              placeholderTextColor={colors.subtle}
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
              editable={!disabled && !isSubmitting}
              className="min-h-touch px-3 py-2 rounded-xl border border-input bg-card text-foreground text-sm"
            />
          </View>

          <View>
            <Text className="text-xs font-semibold text-foreground mb-2">Purpose of Visit</Text>
            <View className="flex-row flex-wrap gap-2">
              {PURPOSE_PRESETS.map((p) => (
                <Pressable
                  accessibilityState={{ selected: purpose === p }}
                  accessibilityRole="button"
                  key={p}
                  onPress={() => setPurpose(p)}
                  className={`min-h-[2.75rem] justify-center rounded-full border px-4 ${
                    purpose === p ? 'bg-primary border-primary' : 'bg-card border-border active:bg-muted'
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      purpose === p ? 'text-primary-foreground' : 'text-foreground'
                    }`}
                  >
                    {p}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      )}

      {/* 2. CAB FORM */}
      {passType === 'CAB' && (
        <View className="gap-3 mb-3">
          <View>
            <Text className="text-xs font-semibold text-foreground mb-2">
              Cab Provider <Text className="text-danger font-bold">*</Text>
            </Text>
            <View className="flex-row flex-wrap gap-2 mb-2">
              {cabProviders.map((prov) => {
                const isSelected = !isCustomCab && vendor === prov;
                return (
                  <Pressable
                    accessibilityState={{ selected: !!isSelected }}
                    accessibilityRole="button"
                    key={prov}
                    testID={`cab-provider-chip-${prov}`}
                    disabled={disabled || isSubmitting}
                    onPress={() => {
                      if (prov === 'Other') {
                        setIsCustomCab(true);
                        setVendor('Other');
                      } else {
                        setIsCustomCab(false);
                        setVendor(prov);
                        if (!driverName || driverName.includes('Driver')) {
                          setDriverName(`${prov} Driver`);
                        }
                      }
                      if (errorMessage) setErrorMessage(null);
                    }}
                    className={`min-h-[2.75rem] justify-center rounded-full border px-4 ${
                      isSelected
                        ? 'bg-primary border-primary'
                        : 'bg-card border-border active:bg-muted'
                    }`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        isSelected ? 'text-primary-foreground' : 'text-foreground'
                      }`}
                    >
                      {prov}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {isCustomCab && (
              <RNTextInput
                accessibilityLabel={"Cab Provider"}
                testID="input-custom-cab-vendor"
                placeholder="Type provider name (e.g. Local City Taxi)..."
                placeholderTextColor={colors.subtle}
                value={customCabText}
                onChangeText={(text) => {
                  setCustomCabText(text);
                  if (errorMessage) setErrorMessage(null);
                }}
                className="min-h-touch px-3 py-2 rounded-xl border border-input bg-card text-foreground text-sm mt-1"
              />
            )}
          </View>

          <View>
            <Text className="text-xs font-semibold text-foreground mb-2">Driver Name</Text>
            <RNTextInput
              accessibilityLabel={"Driver Name"}
              testID="input-cab-driver-name"
              placeholder="e.g. Uber Driver or driver name"
              placeholderTextColor={colors.subtle}
              value={driverName}
              onChangeText={setDriverName}
              editable={!disabled && !isSubmitting}
              className="min-h-touch px-3 py-2 rounded-xl border border-input bg-card text-foreground text-sm"
            />
          </View>

          <View>
            <Text className="text-xs font-semibold text-foreground mb-2">
              Vehicle Registration No (Recommended for Auto-Barrier Lift)
            </Text>
            <RNTextInput
              accessibilityLabel={"Vehicle number"}
              testID="input-cab-vehicle"
              placeholder="e.g. KA01AB1234"
              placeholderTextColor={colors.subtle}
              autoCapitalize="characters"
              value={vehicleNumber}
              onChangeText={setVehicleNumber}
              editable={!disabled && !isSubmitting}
              className="min-h-touch px-3 py-2 rounded-xl border border-input bg-card text-foreground text-sm uppercase"
            />
          </View>
        </View>
      )}

      {/* 3. DELIVERY FORM */}
      {passType === 'DELIVERY' && (
        <View className="gap-3 mb-3">
          <View>
            <Text className="text-xs font-semibold text-foreground mb-2">
              Delivery Partner <Text className="text-danger font-bold">*</Text>
            </Text>
            <View className="flex-row flex-wrap gap-2 mb-2">
              {deliveryPartners.map((partner) => {
                const isSelected = !isCustomDelivery && deliveryPartner === partner;
                return (
                  <Pressable
                    accessibilityState={{ selected: !!isSelected }}
                    accessibilityRole="button"
                    key={partner}
                    testID={`delivery-partner-chip-${partner}`}
                    disabled={disabled || isSubmitting}
                    onPress={() => {
                      if (partner === 'Other') {
                        setIsCustomDelivery(true);
                        setDeliveryPartner('Other');
                      } else {
                        setIsCustomDelivery(false);
                        setDeliveryPartner(partner);
                        if (!agentName || agentName.includes('Delivery')) {
                          setAgentName(`${partner} Delivery`);
                        }
                      }
                      if (errorMessage) setErrorMessage(null);
                    }}
                    className={`min-h-[2.75rem] justify-center rounded-full border px-4 ${
                      isSelected
                        ? 'bg-primary border-primary'
                        : 'bg-card border-border active:bg-muted'
                    }`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        isSelected ? 'text-primary-foreground' : 'text-foreground'
                      }`}
                    >
                      {partner}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {isCustomDelivery && (
              <RNTextInput
                accessibilityLabel={"Delivery Partner"}
                testID="input-custom-delivery-partner"
                placeholder="Type delivery platform or courier name..."
                placeholderTextColor={colors.subtle}
                value={customDeliveryText}
                onChangeText={(text) => {
                  setCustomDeliveryText(text);
                  if (errorMessage) setErrorMessage(null);
                }}
                className="min-h-touch px-3 py-2 rounded-xl border border-input bg-card text-foreground text-sm mt-1"
              />
            )}
          </View>

          <View>
            <Text className="text-xs font-semibold text-foreground mb-2">Agent / Delivery Name</Text>
            <RNTextInput
              accessibilityLabel={"Agent / Delivery Name"}
              testID="input-delivery-agent-name"
              placeholder="e.g. Swiggy Delivery"
              placeholderTextColor={colors.subtle}
              value={agentName}
              onChangeText={setAgentName}
              editable={!disabled && !isSubmitting}
              className="min-h-touch px-3 py-2 rounded-xl border border-input bg-card text-foreground text-sm"
            />
          </View>

          <View>
            <Text className="text-xs font-semibold text-foreground mb-2">Drop-off Instruction</Text>
            <View className="flex-row flex-wrap gap-2">
              {['Leave at Door', 'Meet at Gate', 'Handover'].map((action) => (
                <Pressable
                  accessibilityState={{ selected: deliveryAction === action }}
                  accessibilityRole="button"
                  key={action}
                  onPress={() => setDeliveryAction(action)}
                  className={`min-h-[2.75rem] justify-center rounded-full border px-4 ${
                    deliveryAction === action ? 'bg-primary border-primary' : 'bg-card border-border active:bg-muted'
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      deliveryAction === action ? 'text-primary-foreground' : 'text-foreground'
                    }`}
                  >
                    {action}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      )}

      {/* 4. SERVICE FORM */}
      {passType === 'SERVICE' && (
        <View className="gap-3 mb-3">
          <View>
            <Text className="text-xs font-semibold text-foreground mb-2">
              Service Trade / Category <Text className="text-danger font-bold">*</Text>
            </Text>
            <View className="flex-row flex-wrap gap-2 mb-2">
              {serviceCategories.map((cat) => {
                const isSelected = !isCustomService && serviceCategory === cat;
                return (
                  <Pressable
                    accessibilityState={{ selected: !!isSelected }}
                    accessibilityRole="button"
                    key={cat}
                    testID={`service-cat-chip-${cat}`}
                    disabled={disabled || isSubmitting}
                    onPress={() => {
                      if (cat === 'Other') {
                        setIsCustomService(true);
                        setServiceCategory('Other');
                      } else {
                        setIsCustomService(false);
                        setServiceCategory(cat);
                      }
                      if (errorMessage) setErrorMessage(null);
                    }}
                    className={`min-h-[2.75rem] justify-center rounded-full border px-4 ${
                      isSelected
                        ? 'bg-primary border-primary'
                        : 'bg-card border-border active:bg-muted'
                    }`}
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
            </View>

            {isCustomService && (
              <RNTextInput
                accessibilityLabel={"Service Trade / Category"}
                testID="input-custom-service-cat"
                placeholder="Type service category (e.g. AC Mechanic)..."
                placeholderTextColor={colors.subtle}
                value={customServiceText}
                onChangeText={(text) => {
                  setCustomServiceText(text);
                  if (errorMessage) setErrorMessage(null);
                }}
                className="min-h-touch px-3 py-2 rounded-xl border border-input bg-card text-foreground text-sm mt-1"
              />
            )}
          </View>

          <View>
            <Text className="text-xs font-semibold text-foreground mb-2">
              Staff / Technician Name <Text className="text-danger font-bold">*</Text>
            </Text>
            <RNTextInput
              accessibilityLabel={"Staff / Technician Name"}
              testID="input-service-staff-name"
              placeholder="e.g. Suresh Kumar"
              placeholderTextColor={colors.subtle}
              value={staffName}
              onChangeText={(text) => {
                setStaffName(text);
                if (errorMessage) setErrorMessage(null);
              }}
              editable={!disabled && !isSubmitting}
              className="min-h-touch px-3 py-2 rounded-xl border border-input bg-card text-foreground text-sm"
            />
          </View>

          <View>
            <Text className="text-xs font-semibold text-foreground mb-2">Staff Phone (Optional)</Text>
            <RNTextInput
              accessibilityLabel={"Staff Phone (Optional)"}
              testID="input-service-phone"
              placeholder="10-digit mobile number"
              placeholderTextColor={colors.subtle}
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
              editable={!disabled && !isSubmitting}
              className="min-h-touch px-3 py-2 rounded-xl border border-input bg-card text-foreground text-sm"
            />
          </View>
        </View>
      )}

      {/* 5. GROUP FORM */}
      {passType === 'GROUP' && (
        <View className="gap-3 mb-3">
          <View>
            <Text className="text-xs font-semibold text-foreground mb-2">
              Group / Event Title <Text className="text-danger font-bold">*</Text>
            </Text>
            <RNTextInput
              accessibilityLabel={"Group / Event Title"}
              testID="input-group-title"
              placeholder="e.g. Birthday Party Guests, Family Gathering"
              placeholderTextColor={colors.subtle}
              value={groupTitle}
              onChangeText={(text) => {
                setGroupTitle(text);
                if (errorMessage) setErrorMessage(null);
              }}
              editable={!disabled && !isSubmitting}
              className="min-h-touch px-3 py-2 rounded-xl border border-input bg-card text-foreground text-sm"
            />
          </View>

          <View>
            <Text className="text-xs font-semibold text-foreground mb-2">
              Expected Number of Guests <Text className="text-danger font-bold">*</Text>
            </Text>
            <View className="flex-row items-center gap-2 mb-2">
              {[2, 5, 10, 15, 20].map((cnt) => {
                const isSelected = visitorCount === cnt;
                return (
                  <Pressable
                    accessibilityState={{ selected: !!isSelected }}
                    accessibilityRole="button"
                    key={cnt}
                    testID={`guest-count-chip-${cnt}`}
                    disabled={disabled || isSubmitting}
                    onPress={() => {
                      setVisitorCount(cnt);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    className={`min-h-[2.75rem] min-w-[2.75rem] items-center justify-center rounded-full border px-3 ${
                      isSelected
                        ? 'bg-primary border-primary'
                        : 'bg-card border-border active:bg-muted'
                    }`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        isSelected ? 'text-primary-foreground' : 'text-foreground'
                      }`}
                    >
                      {cnt}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Stepper for custom counts */}
            <View className="flex-row items-center gap-2 mt-1">
              <Pressable
                accessibilityRole="button"
                testID="btn-decrement-guests"
        accessibilityLabel="Decrease guest count"
                onPress={() => setVisitorCount((prev) => Math.max(2, prev - 1))}
                className="w-11 h-11 rounded-lg border border-border/80 bg-secondary items-center justify-center active:bg-secondary/70 min-h-[2.75rem] min-w-[2.75rem]"
              >
                <Icon as={Minus} size={14} className="text-foreground" />
              </Pressable>
              <Text className="text-xs font-semibold text-foreground px-2">
                {visitorCount} Total Guests
              </Text>
              <Pressable
                accessibilityRole="button"
                testID="btn-increment-guests"
        accessibilityLabel="Increase guest count"
                onPress={() => setVisitorCount((prev) => prev + 1)}
                className="w-11 h-11 rounded-lg border border-border/80 bg-secondary items-center justify-center active:bg-secondary/70 min-h-[2.75rem] min-w-[2.75rem]"
              >
                <Icon as={Plus} size={14} className="text-foreground" />
              </Pressable>
            </View>
          </View>

          <View>
            <Text className="text-xs font-semibold text-foreground mb-2">Event Purpose (Optional)</Text>
            <RNTextInput
              accessibilityLabel={"Event Purpose (Optional)"}
              testID="input-group-purpose"
              placeholder="e.g. Anniversary Celebration"
              placeholderTextColor={colors.subtle}
              value={purpose}
              onChangeText={setPurpose}
              editable={!disabled && !isSubmitting}
              className="min-h-touch px-3 py-2 rounded-xl border border-input bg-card text-foreground text-sm"
            />
          </View>
        </View>
      )}

      {/* UNIVERSAL DATE & TIME SECTION */}
      <View className="pt-3 border-t border-border gap-3">
        {/* Visit Date */}
        <View>
          <View className="flex-row items-center gap-2 mb-2">
            <Icon as={Calendar} size={14} className="text-primary" />
            <Text className="text-xs font-semibold text-foreground">
              Visit Date <Text className="text-danger font-bold">*</Text>
            </Text>
          </View>

          <View className="flex-row flex-wrap gap-2 mb-2">
            {datePresets.map((preset) => {
              const isSelected = !isCustomDate && datePreset === preset;
              return (
                <Pressable
                  accessibilityState={{ selected: !!isSelected }}
                  accessibilityRole="button"
                  key={preset}
                  testID={`date-preset-chip-${preset}`}
                  disabled={disabled || isSubmitting}
                  onPress={() => {
                    setIsCustomDate(false);
                    setDatePreset(preset);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  className={`min-h-[2.75rem] justify-center rounded-full border px-4 ${
                    isSelected
                      ? 'bg-primary border-primary'
                      : 'bg-card border-border active:bg-muted'
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      isSelected ? 'text-primary-foreground' : 'text-foreground'
                    }`}
                  >
                    {preset}
                  </Text>
                </Pressable>
              );
            })}

            {/* Custom Date Pill */}
            <Pressable
              accessibilityState={{ selected: !!(isCustomDate) }}
              accessibilityRole="button"
              testID="date-preset-chip-custom"
              disabled={disabled || isSubmitting}
              onPress={() => {
                setIsCustomDate(true);
                if (errorMessage) setErrorMessage(null);
              }}
              className={`min-h-[2.75rem] justify-center rounded-full border px-4 ${
                isCustomDate
                  ? 'bg-primary border-primary'
                  : 'bg-card border-border active:bg-muted'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  isCustomDate ? 'text-primary-foreground' : 'text-foreground'
                }`}
              >
                Custom Date...
              </Text>
            </Pressable>
          </View>

          {isCustomDate && (
            <View className="mt-1">
              <RNTextInput
                accessibilityLabel={"Custom Date..."}
                testID="input-custom-date"
                placeholder="YYYY-MM-DD (e.g. 2026-11-12)"
                placeholderTextColor={colors.subtle}
                value={customDateInput}
                onChangeText={(text) => {
                  setCustomDateInput(text);
                  if (errorMessage) setErrorMessage(null);
                }}
                className="min-h-touch px-3 py-2 rounded-xl border border-input bg-card text-foreground text-sm"
              />
              <Text className="text-2xs text-muted-foreground mt-0.5 ms-1">
                Selected date: {getResolvedDateString()}
              </Text>
            </View>
          )}
        </View>

        {/* Arrival Time */}
        <View>
          <View className="flex-row items-center gap-2 mb-2">
            <Icon as={Clock} size={14} className="text-primary" />
            <Text className="text-xs font-semibold text-foreground">
              Arrival Time <Text className="text-danger font-bold">*</Text>
            </Text>
          </View>

          <View className="flex-row flex-wrap gap-2 mb-2">
            {timePresets.map((preset) => {
              const isSelected = !isCustomTime && timePreset === preset;
              return (
                <Pressable
                  accessibilityState={{ selected: !!isSelected }}
                  accessibilityRole="button"
                  key={preset}
                  testID={`time-preset-chip-${preset}`}
                  disabled={disabled || isSubmitting}
                  onPress={() => {
                    setIsCustomTime(false);
                    setTimePreset(preset);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  className={`min-h-[2.75rem] justify-center rounded-full border px-4 ${
                    isSelected
                      ? 'bg-primary border-primary'
                      : 'bg-card border-border active:bg-muted'
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      isSelected ? 'text-primary-foreground' : 'text-foreground'
                    }`}
                  >
                    {preset}
                  </Text>
                </Pressable>
              );
            })}

            {/* Custom Time Pill */}
            <Pressable
              accessibilityState={{ selected: !!(isCustomTime) }}
              accessibilityRole="button"
              testID="time-preset-chip-custom"
              disabled={disabled || isSubmitting}
              onPress={() => {
                setIsCustomTime(true);
                if (errorMessage) setErrorMessage(null);
              }}
              className={`min-h-[2.75rem] justify-center rounded-full border px-4 ${
                isCustomTime
                  ? 'bg-primary border-primary'
                  : 'bg-card border-border active:bg-muted'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  isCustomTime ? 'text-primary-foreground' : 'text-foreground'
                }`}
              >
                Custom Time...
              </Text>
            </Pressable>
          </View>

          {isCustomTime && (
            <View className="flex-row items-center gap-2 mt-1">
              <RNTextInput
                accessibilityLabel={"Custom Time..."}
                testID="input-custom-time"
                placeholder="e.g. 05:30 or 17:30"
                placeholderTextColor={colors.subtle}
                value={customTimeInput}
                onChangeText={(text) => {
                  setCustomTimeInput(text);
                  if (errorMessage) setErrorMessage(null);
                }}
                className="flex-1 min-h-touch px-3 py-2 rounded-xl border border-input bg-card text-foreground text-sm"
              />

              {/* AM/PM switcher */}
              <View className="flex-row rounded-lg border border-border/80 bg-secondary overflow-hidden">
                <Pressable
                  accessibilityState={{ selected: timeMeridian === 'AM' }}
                  accessibilityRole="button"
                  testID="meridian-am"
                  onPress={() => setTimeMeridian('AM')}
                  className={`px-3 py-2 ${timeMeridian === 'AM' ? 'bg-primary' : 'bg-transparent'} min-h-[2.75rem] justify-center active:opacity-70`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      timeMeridian === 'AM' ? 'text-primary-foreground' : 'text-foreground'
                    }`}
                  >
                    AM
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityState={{ selected: timeMeridian === 'PM' }}
                  accessibilityRole="button"
                  testID="meridian-pm"
                  onPress={() => setTimeMeridian('PM')}
                  className={`px-3 py-2 ${timeMeridian === 'PM' ? 'bg-primary' : 'bg-transparent'} min-h-[2.75rem] justify-center active:opacity-70`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      timeMeridian === 'PM' ? 'text-primary-foreground' : 'text-foreground'
                    }`}
                  >
                    PM
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </View>

      {/* ERROR MESSAGE ALERT */}
      {errorMessage && (
        <View
          testID="visitor-pass-error-alert"
          className="mt-4 flex-row items-center gap-3 rounded-xl border border-danger/20 bg-danger-soft p-3"
        >
          <Icon as={AlertCircle} size={14} className="text-danger shrink-0" />
          <Text className="text-2xs font-medium text-danger flex-1 leading-tight">
            {errorMessage}
          </Text>
        </View>
      )}

      {/* ACTION CTAs */}
      <View className="pt-3 mt-3 border-t border-border gap-2">
        <Pressable
          accessibilityRole="button"
          testID="btn-generate-security-pass"
          disabled={disabled || isSubmitting}
          onPress={handleGeneratePass}
          className={`min-h-touch w-full py-3 rounded-full flex-row items-center justify-center gap-2 ${
            disabled || isSubmitting ? 'bg-primary/50' : 'bg-primary active:opacity-90'
          }`}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color={colors.onPrimary} />
          ) : (
            <>
              <Icon as={ShieldCheck} size={15} className="text-primary-foreground" />
              <Text className="text-xs font-bold text-primary-foreground">
                Generate Security Pass
              </Text>
            </>
          )}
        </Pressable>

        <View className="flex-row items-center justify-between px-1">
          {onCancel && (
            <Pressable
              accessibilityRole="button"
              testID="btn-cancel-pass-card"
              disabled={disabled || isSubmitting}
              onPress={onCancel}
              hitSlop={12}
              className="py-1 active:opacity-75"
            >
              <Text className="text-2xs font-medium text-muted-foreground">Cancel</Text>
            </Pressable>
          )}

          {onNavigate && (
            <Pressable
              accessibilityRole="button"
              testID="btn-open-full-wizard"
              disabled={disabled || isSubmitting}
              onPress={() => onNavigate(`/(resident)/visitor/invite?type=${passType.toLowerCase()}`)}
              hitSlop={12}
              className="py-1 flex-row items-center gap-1 active:opacity-75 ms-auto"
            >
              <Text className="text-2xs font-semibold text-primary-ink">Open 5-Step Wizard</Text>
              <Icon as={ArrowUpRight} size={14} className="text-primary" />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
};

export default AIVisitorPassTemplateCard;
