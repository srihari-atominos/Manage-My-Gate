import React, { useState } from 'react';
import { View, Pressable, Alert } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { Button } from '@/components/common/Button';
import { StatusBadge, StatusVariant } from '@/components/ui/StatusBadge';
import { User, Phone, Mail, ChevronDown, ChevronUp, Bell, AlertCircle, CheckCircle2 } from 'lucide-react-native';
import billingService from '../../services/billingService';

interface ResidentInvoiceItem {
  _id: string;
  invoiceNumber: string;
  unitNumber?: string;
  billingPeriodString?: string;
  assessmentName?: string;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  status: string;
  dueDate?: string;
  createdAt?: string;
}

export interface ResidentGroupData {
  _id: string;
  residentId?: string;
  residentName: string;
  phone?: string;
  email?: string;
  units: string[];
  totalPortfolioDue: number;
  totalPaid: number;
  totalBilled: number;
  invoiceCount: number;
  pendingCount?: number;
  overdueCount?: number;
  invoices: ResidentInvoiceItem[];
}

interface ResidentLedgerGroupCardProps {
  residentGroup: ResidentGroupData;
  onSelectInvoice: (invoice: any) => void;
}

export const ResidentLedgerGroupCard: React.FC<ResidentLedgerGroupCardProps> = ({
  residentGroup,
  onSelectInvoice,
}) => {
  const [expanded, setExpanded] = useState(false);

  const totalPortfolioDue = Number(
    residentGroup?.totalPortfolioDue ??
      (residentGroup as any)?.outstandingBalance ??
      (residentGroup as any)?.outstandingAmount ??
      (residentGroup as any)?.totalDue ??
      0
  );
  const totalBilled = Number(
    residentGroup?.totalBilled ??
      (residentGroup as any)?.totalAmount ??
      (residentGroup as any)?.totalDue ??
      0
  );
  const totalPaid = Number(
    residentGroup?.totalPaid ??
      (residentGroup as any)?.paidAmount ??
      0
  );
  const invoiceCount = Number(
    residentGroup?.invoiceCount ??
      residentGroup?.invoices?.length ??
      1
  );

  const hasDues = totalPortfolioDue > 0;
  const statusVariant: StatusVariant = hasDues ? 'danger' : 'success';
  const statusLabel = hasDues
    ? `₹${totalPortfolioDue.toLocaleString('en-IN')} Due`
    : 'All Clear';

  const residentName = residentGroup?.residentName || (residentGroup as any)?.targetUser || 'Resident';
  const phone = residentGroup?.phone || (residentGroup as any)?.primaryResidentPhone || '';
  const email = residentGroup?.email || '';
  const units: string[] = Array.isArray(residentGroup?.units)
    ? residentGroup.units
    : (residentGroup as any)?.unitNumber
    ? [(residentGroup as any).unitNumber]
    : [];

  const invoicesList: ResidentInvoiceItem[] = Array.isArray(residentGroup?.invoices)
    ? residentGroup.invoices
    : (residentGroup as any)?.invoiceNumber
    ? [residentGroup as any]
    : [];

  const [isSendingReminder, setIsSendingReminder] = useState(false);
  const residentUserId = residentGroup?.residentId || (residentGroup?._id && residentGroup._id !== 'unassigned' ? residentGroup._id : undefined);

  const handleSendInAppReminder = async () => {
    if (!residentUserId || isSendingReminder) return;
    setIsSendingReminder(true);
    try {
      await billingService.notifyResidentPortfolio({
        residentUserId,
        residentName,
        totalDue: totalPortfolioDue,
        units,
      });
      setIsSendingReminder(false);
      Alert.alert(
        'Reminder Sent',
        `In-app notification reminder sent to ${residentName} for outstanding portfolio balance of ₹${totalPortfolioDue.toLocaleString('en-IN')}.`
      );
    } catch (err: any) {
      setIsSendingReminder(false);
      Alert.alert('Reminder Failed', err?.message || err || 'Could not send reminder notification.');
    }
  };

  return (
    <View className="bg-card rounded-2xl p-4 mb-3 shadow-xs">
      {/* Header */}
      <View className="flex-row items-start justify-between">
        <View className="flex-1 me-3">
          <View className="flex-row items-center gap-3 mb-2">
            <View className="h-9 w-9 items-center justify-center rounded-full bg-primary/10">
              <Icon as={User} size={18} className="text-primary" />
            </View>
            <Text className="text-sm font-bold text-foreground" numberOfLines={1}>
              {residentName}
            </Text>
          </View>
          <View className="flex-row items-center gap-3 mt-0.5">
            {phone && phone !== '—' ? (
              <View className="flex-row items-center gap-1">
                <Icon as={Phone} size={11} className="text-muted-foreground" />
                <Text className="text-xs text-muted-foreground">{phone}</Text>
              </View>
            ) : null}
            {email && email !== '—' ? (
              <View className="flex-row items-center gap-1">
                <Icon as={Mail} size={11} className="text-muted-foreground" />
                <Text className="text-xs text-muted-foreground" numberOfLines={1}>{email}</Text>
              </View>
            ) : null}
          </View>
        </View>

        <StatusBadge label={statusLabel} variant={statusVariant} size="sm" />
      </View>

      {/* Associated Units Tag Strip */}
      {units.length > 0 && (
        <View className="flex-row flex-wrap items-center gap-2 mt-3">
          <Text className="text-2xs font-bold text-muted-foreground me-1">Units:</Text>
          {units.map((u) => (
            <View key={u} className="bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-md">
              <Text className="text-2xs font-bold text-primary-ink">Unit {u}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Financial Metrics Strip */}
      <View className="flex-row items-center justify-between bg-muted rounded-xl p-3 mt-3">
        <View className="items-center flex-1">
          <Text className="text-micro uppercase font-bold text-muted-foreground tracking-widest">Invoices</Text>
          <Text className="text-sm font-semibold text-foreground mt-0.5">{invoiceCount}</Text>
        </View>
        <View className="h-6 w-px bg-border" />
        <View className="items-center flex-1">
          <Text className="text-micro uppercase font-bold text-muted-foreground tracking-widest">Total Billed</Text>
          <Text className="text-sm font-semibold text-foreground mt-0.5">₹{totalBilled.toLocaleString('en-IN')}</Text>
        </View>
        <View className="h-6 w-px bg-border" />
        <View className="items-center flex-1">
          <Text className="text-micro uppercase font-bold text-muted-foreground tracking-widest">Total Paid</Text>
          <Text className="text-sm font-semibold text-success mt-0.5">₹{totalPaid.toLocaleString('en-IN')}</Text>
        </View>
      </View>

      {/* Action Footer */}
      <View className="min-h-touch flex-row items-center justify-between pt-3 mt-1 border-t border-border active:opacity-80"
        accessibilityRole="button"
        accessibilityState={{ expanded }}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setExpanded(!expanded)}
          className="flex-row items-center gap-1 min-h-[2.75rem] active:opacity-70"
        >
          <Text className="text-xs font-bold text-primary-ink">
            {expanded ? 'Hide Invoices' : `Invoices (${invoicesList.length})`}
          </Text>
          <Icon as={expanded ? ChevronUp : ChevronDown} size={16} className="text-primary" />
        </Pressable>

        {hasDues && residentUserId ? (
          <Button
            variant="outline"
            size="sm"
            loading={isSendingReminder}
            disabled={isSendingReminder}
            onPress={handleSendInAppReminder}
            leftIcon={Bell}
            className="px-3 rounded-full"
            textClassName="text-xs font-semibold text-foreground"
            accessibilityRole="button"
            accessibilityLabel="Send in-app reminder to resident"
          >
            {isSendingReminder ? 'Sending...' : 'In-App Reminder'}
          </Button>
        ) : null}
      </View>

      {/* Expandable Invoice History Roster */}
      {expanded && (
        <View className="mt-3 pt-2 border-t border-border gap-2">
          {invoicesList.map((inv, idx) => {
            const isPaid = inv?.status === 'PAID';
            const itemVariant: StatusVariant = isPaid ? 'success' : 'danger';
            const invAmount = Number(inv?.totalAmount ?? (inv as any)?.totalDue ?? (inv as any)?.amount ?? 0);

            return (
              <Pressable
                key={String(inv?._id || inv?.invoiceNumber || `inv-${idx}`)}
                onPress={() =>
                  onSelectInvoice({
                    ...inv,
                    targetUser: residentName,
                  })
                }
                className="min-h-touch flex-row items-center justify-between p-3 rounded-2xl bg-muted active:opacity-80"
                accessibilityRole="button"
              >
                <View className="flex-1 me-2">
                  <View className="flex-row items-center gap-2">
                    <Icon
                      as={isPaid ? CheckCircle2 : AlertCircle}
                      size={13}
                      className={isPaid ? 'text-success' : 'text-danger'}
                    />
                    <Text className="text-xs font-bold text-foreground">
                      Unit {inv?.unitNumber || '—'} • #{inv?.invoiceNumber || '—'}
                    </Text>
                  </View>
                  <Text className="text-2xs text-muted-foreground mt-0.5">
                    {inv?.assessmentName || 'Assessment'} {inv?.billingPeriodString ? `• ${inv.billingPeriodString}` : ''}
                  </Text>
                </View>

                <View className="items-end gap-1">
                  <Text className="text-xs font-bold text-foreground">
                    ₹{invAmount.toLocaleString('en-IN')}
                  </Text>
                  <StatusBadge label={(inv?.status || 'UNPAID').replace(/_/g, ' ')} variant={itemVariant} size="sm" />
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
};

export default ResidentLedgerGroupCard;
