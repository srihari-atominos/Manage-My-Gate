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
      const msg = err?.response?.data?.message || err?.message || 'Failed to issue visitor pass.';
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getArchetypeIcon = () => {
    switch (passType) {
      case 'CAB':
        return <Car size={16} className="text-primary" />;
      case 'DELIVERY':
        return <Package size={16} className="text-primary" />;
      case 'SERVICE':
        return <Wrench size={16} className="text-primary" />;
      case 'GROUP':
        return <Users size={16} className="text-primary" />;
      case 'GUEST':
      default:
        return <ShieldCheck size={16} className="text-primary" />;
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
        className="mt-3 p-4 rounded-2xl bg-card border border-emerald-500/40 shadow-sm w-full"
      >
        <View className="flex-row items-center gap-2 mb-3">
          <View className="w-8 h-8 rounded-full bg-emerald-500/10 items-center justify-center border border-emerald-500/20">
            <CheckCircle2 size={18} className="text-emerald-500" />
          </View>
          <View className="flex-1">
            <Text className="text-xs font-bold text-foreground">
              {getArchetypeTitle(passType)} Issued
            </Text>
            <Text className="text-[11px] text-muted-foreground">
              Pre-approved for gated community security gate entry
            </Text>
          </View>
        </View>

        {/* Pass Code Badge */}
        <View className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 items-center mb-3">
          <Text className="text-[10px] font-semibold text-emerald-600 uppercase tracking-widest">
            GATE ACCESS PASS CODE
          </Text>
          <Text className="text-xl font-extrabold text-foreground tracking-wider my-0.5">
            {passCode}
          </Text>
          <Text className="text-[10px] text-muted-foreground">
            Valid on {getResolvedDateString()} from {getResolvedTimeString()}
          </Text>
        </View>

        {/* Actions */}
        <View className="flex-row items-center gap-2">
          <Pressable
            testID="copy-pass-code-btn"
            onPress={() => setCopiedCode(true)}
            className="flex-1 py-2.5 px-3 rounded-xl border border-border/80 bg-secondary flex-row items-center justify-center gap-1.5 active:bg-secondary/70"
          >
            {copiedCode ? (
              <>
                <Check size={14} className="text-emerald-500" />
                <Text className="text-xs font-medium text-emerald-500">Copied!</Text>
              </>
            ) : (
              <>
                <Copy size={14} className="text-muted-foreground" />
                <Text className="text-xs font-medium text-foreground">Copy Code</Text>
              </>
            )}
          </Pressable>

          <Pressable
            testID="view-passes-btn"
            onPress={() => onNavigate?.('/(resident)/visitor/passes')}
            className="flex-1 py-2.5 px-3 rounded-xl bg-primary flex-row items-center justify-center gap-1.5 active:opacity-90"
          >
            <Text className="text-xs font-semibold text-primary-foreground">View Pass</Text>
            <ArrowUpRight size={14} color="white" />
          </Pressable>
        </View>
      </View>
    );
  }

  // INTERACTIVE CREATION CARD
  return (
    <View
      testID="ai-visitor-pass-template-card"
      className="mt-3 p-4 rounded-2xl bg-card border border-border/80 shadow-sm w-full"
    >
      {/* Header & Archetype Indicator */}
      <View className="flex-row items-center justify-between pb-3 border-b border-border/50">
        <View className="flex-row items-center gap-2">
          <View className="w-7 h-7 rounded-lg bg-primary/10 items-center justify-center">
            {getArchetypeIcon()}
          </View>
          <View>
            <Text className="text-xs font-bold text-foreground">
              {getArchetypeTitle(passType)}
            </Text>
            <Text className="text-[10px] text-muted-foreground">Pre-approved entry pass for security gate</Text>
          </View>
        </View>
      </View>

      {/* Archetype Quick Switcher Pills */}
      <View className="flex-row flex-wrap gap-1.5 my-3">
        {(['GUEST', 'CAB', 'DELIVERY', 'SERVICE', 'GROUP'] as VisitorArchetypeKey[]).map((type) => {
          const isSelected = passType === type;
          return (
            <Pressable
              key={type}
              testID={`archetype-chip-${type}`}
              disabled={disabled || isSubmitting}
              onPress={() => {
                setPassType(type);
                setErrorMessage(null);
              }}
              className={`px-2.5 py-1 rounded-full border ${
                isSelected
                  ? 'bg-primary border-primary'
                  : 'bg-card border-border/80 active:bg-secondary'
              }`}
            >
              <Text
                className={`text-[11px] font-medium ${
                  isSelected ? 'text-primary-foreground font-semibold' : 'text-foreground'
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
        <View className="gap-2.5 mb-3">
          <View>
            <Text className="text-[11px] font-semibold text-foreground mb-1">
              Visitor Full Name <Text className="text-rose-500 font-bold">*</Text>
            </Text>
            <RNTextInput
              testID="input-visitor-name"
              placeholder="e.g. Ramesh Chandra, Priya Sharma"
              placeholderTextColor="#9ca3af"
              value={visitorName}
              onChangeText={(text) => {
                setVisitorName(text);
                if (errorMessage) setErrorMessage(null);
              }}
              editable={!disabled && !isSubmitting}
              className="px-3 py-2 rounded-xl border border-border/80 bg-background text-foreground text-xs"
            />
          </View>

          <View>
            <Text className="text-[11px] font-semibold text-foreground mb-1">Contact Phone (Optional)</Text>
            <RNTextInput
              testID="input-phone"
              placeholder="10-digit mobile number"
              placeholderTextColor="#9ca3af"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
              editable={!disabled && !isSubmitting}
              className="px-3 py-2 rounded-xl border border-border/80 bg-background text-foreground text-xs"
            />
          </View>

          <View>
            <Text className="text-[11px] font-semibold text-foreground mb-1">Purpose of Visit</Text>
            <View className="flex-row flex-wrap gap-1.5">
              {PURPOSE_PRESETS.map((p) => (
                <Pressable
                  key={p}
                  onPress={() => setPurpose(p)}
                  className={`px-2 py-1 rounded-lg border ${
                    purpose === p ? 'bg-primary/10 border-primary' : 'bg-card border-border/70'
                  }`}
                >
                  <Text
                    className={`text-[10px] ${
                      purpose === p ? 'text-primary font-bold' : 'text-foreground'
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
        <View className="gap-2.5 mb-3">
          <View>
            <Text className="text-[11px] font-semibold text-foreground mb-1">
              Cab Provider <Text className="text-rose-500 font-bold">*</Text>
            </Text>
            <View className="flex-row flex-wrap gap-1.5 mb-1.5">
              {cabProviders.map((prov) => {
                const isSelected = !isCustomCab && vendor === prov;
                return (
                  <Pressable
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
                    className={`px-2.5 py-1 rounded-lg border ${
                      isSelected
                        ? 'bg-primary border-primary'
                        : 'bg-card border-border/80 active:bg-secondary'
                    }`}
                  >
                    <Text
                      className={`text-[11px] ${
                        isSelected ? 'text-primary-foreground font-semibold' : 'text-foreground'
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
                testID="input-custom-cab-vendor"
                placeholder="Type provider name (e.g. Local City Taxi)..."
                placeholderTextColor="#9ca3af"
                value={customCabText}
                onChangeText={(text) => {
                  setCustomCabText(text);
                  if (errorMessage) setErrorMessage(null);
                }}
                className="px-3 py-2 rounded-xl border border-border/80 bg-background text-foreground text-xs mt-1"
              />
            )}
          </View>

          <View>
            <Text className="text-[11px] font-semibold text-foreground mb-1">Driver Name</Text>
            <RNTextInput
              testID="input-cab-driver-name"
              placeholder="e.g. Uber Driver or driver name"
              placeholderTextColor="#9ca3af"
              value={driverName}
              onChangeText={setDriverName}
              editable={!disabled && !isSubmitting}
              className="px-3 py-2 rounded-xl border border-border/80 bg-background text-foreground text-xs"
            />
          </View>

          <View>
            <Text className="text-[11px] font-semibold text-foreground mb-1">
              Vehicle Registration No (Recommended for Auto-Barrier Lift)
            </Text>
            <RNTextInput
              testID="input-cab-vehicle"
              placeholder="e.g. KA01AB1234"
              placeholderTextColor="#9ca3af"
              autoCapitalize="characters"
              value={vehicleNumber}
              onChangeText={setVehicleNumber}
              editable={!disabled && !isSubmitting}
              className="px-3 py-2 rounded-xl border border-border/80 bg-background text-foreground text-xs uppercase"
            />
          </View>
        </View>
      )}

      {/* 3. DELIVERY FORM */}
      {passType === 'DELIVERY' && (
        <View className="gap-2.5 mb-3">
          <View>
            <Text className="text-[11px] font-semibold text-foreground mb-1">
              Delivery Partner <Text className="text-rose-500 font-bold">*</Text>
            </Text>
            <View className="flex-row flex-wrap gap-1.5 mb-1.5">
              {deliveryPartners.map((partner) => {
                const isSelected = !isCustomDelivery && deliveryPartner === partner;
                return (
                  <Pressable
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
                    className={`px-2.5 py-1 rounded-lg border ${
                      isSelected
                        ? 'bg-primary border-primary'
                        : 'bg-card border-border/80 active:bg-secondary'
                    }`}
                  >
                    <Text
                      className={`text-[11px] ${
                        isSelected ? 'text-primary-foreground font-semibold' : 'text-foreground'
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
                testID="input-custom-delivery-partner"
                placeholder="Type delivery platform or courier name..."
                placeholderTextColor="#9ca3af"
                value={customDeliveryText}
                onChangeText={(text) => {
                  setCustomDeliveryText(text);
                  if (errorMessage) setErrorMessage(null);
                }}
                className="px-3 py-2 rounded-xl border border-border/80 bg-background text-foreground text-xs mt-1"
              />
            )}
          </View>

          <View>
            <Text className="text-[11px] font-semibold text-foreground mb-1">Agent / Delivery Name</Text>
            <RNTextInput
              testID="input-delivery-agent-name"
              placeholder="e.g. Swiggy Delivery"
              placeholderTextColor="#9ca3af"
              value={agentName}
              onChangeText={setAgentName}
              editable={!disabled && !isSubmitting}
              className="px-3 py-2 rounded-xl border border-border/80 bg-background text-foreground text-xs"
            />
          </View>

          <View>
            <Text className="text-[11px] font-semibold text-foreground mb-1">Drop-off Instruction</Text>
            <View className="flex-row flex-wrap gap-1.5">
              {['Leave at Door', 'Meet at Gate', 'Handover'].map((action) => (
                <Pressable
                  key={action}
                  onPress={() => setDeliveryAction(action)}
                  className={`px-2.5 py-1 rounded-lg border ${
                    deliveryAction === action ? 'bg-primary/10 border-primary' : 'bg-card border-border/70'
                  }`}
                >
                  <Text
                    className={`text-[10px] ${
                      deliveryAction === action ? 'text-primary font-bold' : 'text-foreground'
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
        <View className="gap-2.5 mb-3">
          <View>
            <Text className="text-[11px] font-semibold text-foreground mb-1">
              Service Trade / Category <Text className="text-rose-500 font-bold">*</Text>
            </Text>
            <View className="flex-row flex-wrap gap-1.5 mb-1.5">
              {serviceCategories.map((cat) => {
                const isSelected = !isCustomService && serviceCategory === cat;
                return (
                  <Pressable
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
                    className={`px-2.5 py-1 rounded-lg border ${
                      isSelected
                        ? 'bg-primary border-primary'
                        : 'bg-card border-border/80 active:bg-secondary'
                    }`}
                  >
                    <Text
                      className={`text-[11px] ${
                        isSelected ? 'text-primary-foreground font-semibold' : 'text-foreground'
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
                testID="input-custom-service-cat"
                placeholder="Type service category (e.g. AC Mechanic)..."
                placeholderTextColor="#9ca3af"
                value={customServiceText}
                onChangeText={(text) => {
                  setCustomServiceText(text);
                  if (errorMessage) setErrorMessage(null);
                }}
                className="px-3 py-2 rounded-xl border border-border/80 bg-background text-foreground text-xs mt-1"
              />
            )}
          </View>

          <View>
            <Text className="text-[11px] font-semibold text-foreground mb-1">
              Staff / Technician Name <Text className="text-rose-500 font-bold">*</Text>
            </Text>
            <RNTextInput
              testID="input-service-staff-name"
              placeholder="e.g. Suresh Kumar"
              placeholderTextColor="#9ca3af"
              value={staffName}
              onChangeText={(text) => {
                setStaffName(text);
                if (errorMessage) setErrorMessage(null);
              }}
              editable={!disabled && !isSubmitting}
              className="px-3 py-2 rounded-xl border border-border/80 bg-background text-foreground text-xs"
            />
          </View>

          <View>
            <Text className="text-[11px] font-semibold text-foreground mb-1">Staff Phone (Optional)</Text>
            <RNTextInput
              testID="input-service-phone"
              placeholder="10-digit mobile number"
              placeholderTextColor="#9ca3af"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
              editable={!disabled && !isSubmitting}
              className="px-3 py-2 rounded-xl border border-border/80 bg-background text-foreground text-xs"
            />
          </View>
        </View>
      )}

      {/* 5. GROUP FORM */}
      {passType === 'GROUP' && (
        <View className="gap-2.5 mb-3">
          <View>
            <Text className="text-[11px] font-semibold text-foreground mb-1">
              Group / Event Title <Text className="text-rose-500 font-bold">*</Text>
            </Text>
            <RNTextInput
              testID="input-group-title"
              placeholder="e.g. Birthday Party Guests, Family Gathering"
              placeholderTextColor="#9ca3af"
              value={groupTitle}
              onChangeText={(text) => {
                setGroupTitle(text);
                if (errorMessage) setErrorMessage(null);
              }}
              editable={!disabled && !isSubmitting}
              className="px-3 py-2 rounded-xl border border-border/80 bg-background text-foreground text-xs"
            />
          </View>

          <View>
            <Text className="text-[11px] font-semibold text-foreground mb-1">
              Expected Number of Guests <Text className="text-rose-500 font-bold">*</Text>
            </Text>
            <View className="flex-row items-center gap-2 mb-1.5">
              {[2, 5, 10, 15, 20].map((cnt) => {
                const isSelected = visitorCount === cnt;
                return (
                  <Pressable
                    key={cnt}
                    testID={`guest-count-chip-${cnt}`}
                    disabled={disabled || isSubmitting}
                    onPress={() => {
                      setVisitorCount(cnt);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg border ${
                      isSelected
                        ? 'bg-primary border-primary'
                        : 'bg-card border-border/80 active:bg-secondary'
                    }`}
                  >
                    <Text
                      className={`text-xs ${
                        isSelected ? 'text-primary-foreground font-bold' : 'text-foreground'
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
                testID="btn-decrement-guests"
                onPress={() => setVisitorCount((prev) => Math.max(2, prev - 1))}
                className="w-8 h-8 rounded-lg border border-border/80 bg-secondary items-center justify-center active:bg-secondary/70"
              >
                <Minus size={14} className="text-foreground" />
              </Pressable>
              <Text className="text-xs font-semibold text-foreground px-2">
                {visitorCount} Total Guests
              </Text>
              <Pressable
                testID="btn-increment-guests"
                onPress={() => setVisitorCount((prev) => prev + 1)}
                className="w-8 h-8 rounded-lg border border-border/80 bg-secondary items-center justify-center active:bg-secondary/70"
              >
                <Plus size={14} className="text-foreground" />
              </Pressable>
            </View>
          </View>

          <View>
            <Text className="text-[11px] font-semibold text-foreground mb-1">Event Purpose (Optional)</Text>
            <RNTextInput
              testID="input-group-purpose"
              placeholder="e.g. Anniversary Celebration"
              placeholderTextColor="#9ca3af"
              value={purpose}
              onChangeText={setPurpose}
              editable={!disabled && !isSubmitting}
              className="px-3 py-2 rounded-xl border border-border/80 bg-background text-foreground text-xs"
            />
          </View>
        </View>
      )}

      {/* UNIVERSAL DATE & TIME SECTION */}
      <View className="pt-3 border-t border-border/50 gap-3">
        {/* Visit Date */}
        <View>
          <View className="flex-row items-center gap-1.5 mb-1.5">
            <Calendar size={13} className="text-primary" />
            <Text className="text-[11px] font-bold text-foreground">
              Visit Date <Text className="text-rose-500 font-bold">*</Text>
            </Text>
          </View>

          <View className="flex-row flex-wrap gap-1.5 mb-1.5">
            {datePresets.map((preset) => {
              const isSelected = !isCustomDate && datePreset === preset;
              return (
                <Pressable
                  key={preset}
                  testID={`date-preset-chip-${preset}`}
                  disabled={disabled || isSubmitting}
                  onPress={() => {
                    setIsCustomDate(false);
                    setDatePreset(preset);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  className={`px-2.5 py-1 rounded-lg border ${
                    isSelected
                      ? 'bg-primary border-primary'
                      : 'bg-card border-border/80 active:bg-secondary'
                  }`}
                >
                  <Text
                    className={`text-[10px] ${
                      isSelected ? 'text-primary-foreground font-bold' : 'text-foreground'
                    }`}
                  >
                    {preset}
                  </Text>
                </Pressable>
              );
            })}

            {/* Custom Date Pill */}
            <Pressable
              testID="date-preset-chip-custom"
              disabled={disabled || isSubmitting}
              onPress={() => {
                setIsCustomDate(true);
                if (errorMessage) setErrorMessage(null);
              }}
              className={`px-2.5 py-1 rounded-lg border ${
                isCustomDate
                  ? 'bg-primary border-primary'
                  : 'bg-card border-border/80 active:bg-secondary'
              }`}
            >
              <Text
                className={`text-[10px] ${
                  isCustomDate ? 'text-primary-foreground font-bold' : 'text-foreground'
                }`}
              >
                Custom Date...
              </Text>
            </Pressable>
          </View>

          {isCustomDate && (
            <View className="mt-1">
              <RNTextInput
                testID="input-custom-date"
                placeholder="YYYY-MM-DD (e.g. 2026-11-12)"
                placeholderTextColor="#9ca3af"
                value={customDateInput}
                onChangeText={(text) => {
                  setCustomDateInput(text);
                  if (errorMessage) setErrorMessage(null);
                }}
                className="px-3 py-2 rounded-xl border border-border/80 bg-background text-foreground text-xs"
              />
              <Text className="text-[10px] text-muted-foreground mt-0.5 ms-1">
                Selected date: {getResolvedDateString()}
              </Text>
            </View>
          )}
        </View>

        {/* Arrival Time */}
        <View>
          <View className="flex-row items-center gap-1.5 mb-1.5">
            <Clock size={13} className="text-primary" />
            <Text className="text-[11px] font-bold text-foreground">
              Arrival Time <Text className="text-rose-500 font-bold">*</Text>
            </Text>
          </View>

          <View className="flex-row flex-wrap gap-1.5 mb-1.5">
            {timePresets.map((preset) => {
              const isSelected = !isCustomTime && timePreset === preset;
              return (
                <Pressable
                  key={preset}
                  testID={`time-preset-chip-${preset}`}
                  disabled={disabled || isSubmitting}
                  onPress={() => {
                    setIsCustomTime(false);
                    setTimePreset(preset);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  className={`px-2.5 py-1 rounded-lg border ${
                    isSelected
                      ? 'bg-primary border-primary'
                      : 'bg-card border-border/80 active:bg-secondary'
                  }`}
                >
                  <Text
                    className={`text-[10px] ${
                      isSelected ? 'text-primary-foreground font-bold' : 'text-foreground'
                    }`}
                  >
                    {preset}
                  </Text>
                </Pressable>
              );
            })}

            {/* Custom Time Pill */}
            <Pressable
              testID="time-preset-chip-custom"
              disabled={disabled || isSubmitting}
              onPress={() => {
                setIsCustomTime(true);
                if (errorMessage) setErrorMessage(null);
              }}
              className={`px-2.5 py-1 rounded-lg border ${
                isCustomTime
                  ? 'bg-primary border-primary'
                  : 'bg-card border-border/80 active:bg-secondary'
              }`}
            >
              <Text
                className={`text-[10px] ${
                  isCustomTime ? 'text-primary-foreground font-bold' : 'text-foreground'
                }`}
              >
                Custom Time...
              </Text>
            </Pressable>
          </View>

          {isCustomTime && (
            <View className="flex-row items-center gap-2 mt-1">
              <RNTextInput
                testID="input-custom-time"
                placeholder="e.g. 05:30 or 17:30"
                placeholderTextColor="#9ca3af"
                value={customTimeInput}
                onChangeText={(text) => {
                  setCustomTimeInput(text);
                  if (errorMessage) setErrorMessage(null);
                }}
                className="flex-1 px-3 py-2 rounded-xl border border-border/80 bg-background text-foreground text-xs"
              />

              {/* AM/PM switcher */}
              <View className="flex-row rounded-lg border border-border/80 bg-secondary overflow-hidden">
                <Pressable
                  testID="meridian-am"
                  onPress={() => setTimeMeridian('AM')}
                  className={`px-2.5 py-1.5 ${timeMeridian === 'AM' ? 'bg-primary' : 'bg-transparent'}`}
                >
                  <Text
                    className={`text-[10px] font-bold ${
                      timeMeridian === 'AM' ? 'text-primary-foreground' : 'text-foreground'
                    }`}
                  >
                    AM
                  </Text>
                </Pressable>
                <Pressable
                  testID="meridian-pm"
                  onPress={() => setTimeMeridian('PM')}
                  className={`px-2.5 py-1.5 ${timeMeridian === 'PM' ? 'bg-primary' : 'bg-transparent'}`}
                >
                  <Text
                    className={`text-[10px] font-bold ${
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
          className="flex-row items-center gap-1.5 mt-3 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30"
        >
          <AlertCircle size={14} className="text-rose-500 shrink-0" />
          <Text className="text-[11px] font-medium text-rose-600 flex-1 leading-tight">
            {errorMessage}
          </Text>
        </View>
      )}

      {/* ACTION CTAs */}
      <View className="pt-3 mt-3 border-t border-border/50 gap-2">
        <Pressable
          testID="btn-generate-security-pass"
          disabled={disabled || isSubmitting}
          onPress={handleGeneratePass}
          className={`w-full py-3 rounded-xl flex-row items-center justify-center gap-2 ${
            disabled || isSubmitting ? 'bg-primary/50' : 'bg-primary active:opacity-90'
          }`}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color="white" />
          ) : (
            <>
              <ShieldCheck size={15} color="white" />
              <Text className="text-xs font-bold text-primary-foreground">
                Generate Security Pass
              </Text>
            </>
          )}
        </Pressable>

        <View className="flex-row items-center justify-between px-1">
          {onCancel && (
            <Pressable
              testID="btn-cancel-pass-card"
              disabled={disabled || isSubmitting}
              onPress={onCancel}
              className="py-1 active:opacity-75"
            >
              <Text className="text-[11px] font-medium text-muted-foreground">Cancel</Text>
            </Pressable>
          )}

          {onNavigate && (
            <Pressable
              testID="btn-open-full-wizard"
              disabled={disabled || isSubmitting}
              onPress={() => onNavigate(`/(resident)/visitor/invite?type=${passType.toLowerCase()}`)}
              className="py-1 flex-row items-center gap-1 active:opacity-75 ms-auto"
            >
              <Text className="text-[11px] font-semibold text-primary">Open 5-Step Wizard</Text>
              <ArrowUpRight size={12} className="text-primary" />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
};

export default AIVisitorPassTemplateCard;
