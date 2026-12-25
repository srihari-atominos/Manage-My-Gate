import React, { useCallback, useEffect, useState } from 'react';
import { View, ScrollView, Switch, Pressable, TextInput, Alert, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Check, X } from 'lucide-react-native';
import { communityFinanceService } from '../services/communityFinanceService';
import { type MonthlyReportSettings, type MonthlyReportAdmin } from '../types';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
import { useTheme } from '@/lib/theme';
const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;

const Section: React.FC<{ title: string; hint?: string; children: React.ReactNode }> = ({ title, hint, children }) => (
  <View className="mb-4 rounded-2xl border border-border bg-card p-4">
    <Text className="font-bold text-base text-foreground">{title}</Text>
    {hint ? <Text className="mb-3 mt-0.5 text-xs text-muted-foreground">{hint}</Text> : <View className="h-2" />}
    {children}
  </View>
);

const ToggleRow: React.FC<{ label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }> = ({ label, hint, value, onChange }) => (
  <View className="flex-row items-center justify-between py-2">
    <View className="mr-3 flex-1">
      <Text className="text-sm text-foreground">{label}</Text>
      {hint ? <Text className="text-xs text-muted-foreground">{hint}</Text> : null}
    </View>
    <Switch value={value} onValueChange={onChange} accessibilityLabel={label} />
  </View>
);

const Choice: React.FC<{ label: string; selected: boolean; onPress: () => void }> = ({ label, selected, onPress }) => (
  <Pressable
    onPress={onPress}
    className={`mb-2 flex-row items-center rounded-xl border px-3 py-3 ${selected ? 'border-primary bg-primary/10' : 'border-border'}`}
    accessibilityRole="radio"
    accessibilityState={{ selected }}
    accessibilityLabel={label}>
    <View className={`mr-3 h-5 w-5 items-center justify-center rounded-full border ${selected ? 'border-primary bg-primary' : 'border-border'}`}>
      {selected ? <Icon as={Check} size={12} className="text-primary-foreground" /> : null}
    </View>
    <Text className="flex-1 text-sm text-foreground">{label}</Text>
  </Pressable>
);

export const MonthlyReportSettingsScreen: React.FC = () => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<MonthlyReportSettings | null>(null);
  const [admins, setAdmins] = useState<MonthlyReportAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [emailDraft, setEmailDraft] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await communityFinanceService.fetchMonthlyReportSettings();
      setSettings(data.settings);
      setAdmins(data.admins || []);
      setDirty(false);
    } catch (e: any) {
      setLoadError(e?.message || 'Could not load the report settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const change = (patch: Partial<MonthlyReportSettings>) => {
    setSettings((s) => (s ? { ...s, ...patch } : s));
    setDirty(true);
  };

  const toggleFormat = (f: 'pdf' | 'xlsx') => {
    if (!settings) return;
    const has = settings.formats.includes(f);
    if (has && settings.formats.length === 1) {
      Alert.alert('Keep one format', 'The report needs at least one attachment: PDF or Excel.');
      return;
    }
    change({ formats: has ? settings.formats.filter((x) => x !== f) : [...settings.formats, f] });
  };

  const toggleAdmin = (id: string) => {
    if (!settings) return;
    const has = settings.recipientUserIds.includes(id);
    change({ recipientUserIds: has ? settings.recipientUserIds.filter((x) => x !== id) : [...settings.recipientUserIds, id] });
  };

  const addEmail = () => {
    if (!settings) return;
    const e = emailDraft.trim().toLowerCase();
    if (!e) return;
    if (!EMAIL_RE.test(e)) return setEmailError('That does not look like an email address.');
    if (settings.extraEmails.includes(e)) return setEmailError('Already added.');
    if (settings.extraEmails.length >= 20) return setEmailError('You can add up to 20 extra emails.');
    setEmailError(null);
    setEmailDraft('');
    change({ extraEmails: [...settings.extraEmails, e] });
  };

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      setSettings(await communityFinanceService.saveMonthlyReportSettings(settings));
      setDirty(false);
      Alert.alert('Saved', 'The monthly report will use these settings from the next 1st of the month.');
    } catch (e: any) {
      Alert.alert('Could not save', e?.response?.data?.message || e?.message || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const preview = async () => {
    if (dirty) {
      Alert.alert('Save first', 'Save your changes, then send a preview so it matches what you set.');
      return;
    }
    setPreviewing(true);
    try {
      const r = await communityFinanceService.sendMonthlyReportPreview();
      Alert.alert('Preview sent', r.status === 'PREVIEW_SENT' ? "Last month's report was emailed to you only." : 'The preview could not be sent.');
    } catch (e: any) {
      Alert.alert('Could not send', e?.response?.data?.message || e?.message || 'Please try again.');
    } finally {
      setPreviewing(false);
    }
  };

  return (
    <ScreenShell title="Monthly report" subtitle="Emailed on the 1st of each month" iconName="Mail" domainName="Financial Operations" showBackButton loading={loading && !settings}>
      <KeyboardAwareScrollView {...screenScrollProps} className="flex-1 bg-background" contentContainerClassName="px-4 pt-2" contentContainerStyle={{ paddingBottom: insets.bottom + 120 }} keyboardShouldPersistTaps="handled">
        {loadError ? (
          <Pressable onPress={load} className="py-10" accessibilityRole="button">
            <Text className="text-center text-sm text-destructive">{loadError}</Text>
            <Text className="mt-1 text-center font-semibold text-sm text-primary-ink">Tap to try again</Text>
          </Pressable>
        ) : null}

        {settings ? (
          <>
            <Section title="Send it automatically" hint="At 9:00 AM on the 1st, covering the month that just ended.">
              <ToggleRow label="Send the monthly report" value={settings.enabled} onChange={(v) => change({ enabled: v })} />
            </Section>

            <Section title="Who receives it" hint="Choose the people who get the email.">
              <Choice label="All community admins" selected={settings.recipientMode === 'ALL_ADMINS'} onPress={() => change({ recipientMode: 'ALL_ADMINS' })} />
              <Choice label="Only the people I choose" selected={settings.recipientMode === 'SELECTED'} onPress={() => change({ recipientMode: 'SELECTED' })} />
              {settings.recipientMode === 'SELECTED' ? (
                <View className="mt-1">
                  {admins.length === 0 ? <Text className="text-xs text-muted-foreground">No admins with an email address were found.</Text> : null}
                  {admins.map((a) => {
                    const on = settings.recipientUserIds.includes(a.userId);
                    return (
                      <Pressable key={a.userId} onPress={() => toggleAdmin(a.userId)} className="flex-row items-center py-2" accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`${a.name}, ${a.email}`}>
                        <View className={`mr-3 h-5 w-5 items-center justify-center rounded border ${on ? 'border-primary bg-primary' : 'border-border'}`}>
                          {on ? <Icon as={Check} size={12} className="text-primary-foreground" /> : null}
                        </View>
                        <View className="flex-1">
                          <Text className="text-sm text-foreground">{a.name}</Text>
                          <Text className="text-xs text-muted-foreground">{a.email}</Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              <Text className="mb-1 mt-3 text-xs font-semibold text-foreground">Also send to (optional)</Text>
              <View className="flex-row items-center gap-2">
                <TextInput
                  value={emailDraft}
                  onChangeText={(t) => {
                    setEmailDraft(t);
                    setEmailError(null);
                  }}
                  onSubmitEditing={addEmail}
                  placeholder="treasurer@example.com"
                  // A raw slate literal read as 2.6:1 on the card; the token is the one
                  // placeholder colour the rest of the app uses.
                  placeholderTextColor={colors.mutedForeground}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  className="h-11 flex-1 rounded-xl border border-border bg-background px-3 text-sm text-foreground"
                  accessibilityLabel="Add an email address"
                />
                <Pressable onPress={addEmail} className="h-11 justify-center rounded-xl bg-primary px-4" accessibilityRole="button" accessibilityLabel="Add email">
                  <Text className="font-semibold text-sm text-primary-foreground">Add</Text>
                </Pressable>
              </View>
              {emailError ? <Text className="mt-1 text-xs text-destructive">{emailError}</Text> : null}
              <View className="mt-2 flex-row flex-wrap gap-2">
                {settings.extraEmails.map((e) => (
                  <Pressable key={e} onPress={() => change({ extraEmails: settings.extraEmails.filter((x) => x !== e) })} className="flex-row items-center gap-1.5 rounded-full bg-muted px-3 py-1.5" accessibilityRole="button" accessibilityLabel={`Remove ${e}`}>
                    <Text className="text-xs text-foreground">{e}</Text>
                    <Icon as={X} size={12} className="text-muted-foreground" />
                  </Pressable>
                ))}
              </View>
            </Section>

            <Section title="Attachments" hint="Each one holds the full statement: charts, category breakdowns, trend and every transaction.">
              <ToggleRow label="PDF statement" hint="Easy to read and print" value={settings.formats.includes('pdf')} onChange={() => toggleFormat('pdf')} />
              <ToggleRow label="Excel workbook" hint="For your own sorting and checking" value={settings.formats.includes('xlsx')} onChange={() => toggleFormat('xlsx')} />
            </Section>

            <Section title="What to include" hint="Pick what appears in the email and in the files.">
              <ToggleRow label="Summary figures in the email" hint="Collected, spent, left over, still to collect" value={settings.include.summary} onChange={(v) => change({ include: { ...settings.include, summary: v } })} />
              <ToggleRow label="Top 5 homes owing the most" hint="Shown in the email" value={settings.include.topDefaulters} onChange={(v) => change({ include: { ...settings.include, topDefaulters: v } })} />
              <ToggleRow label="Full list of homes with dues" hint="Added to the PDF and Excel" value={settings.include.outstandingDues} onChange={(v) => change({ include: { ...settings.include, outstandingDues: v } })} />
            </Section>

            <Button onPress={save} disabled={saving || !dirty} accessibilityRole="button" accessibilityLabel="Save report settings">
              {saving ? 'Saving…' : dirty ? 'Save settings' : 'Saved'}
            </Button>
            <Pressable onPress={preview} disabled={previewing} className="mt-3 items-center rounded-xl border border-border py-3" accessibilityRole="button" accessibilityLabel="Email last month's report to me only">
              {previewing ? <ActivityIndicator size="small" /> : <Text className="font-semibold text-sm text-foreground">Email me last month's report now</Text>}
            </Pressable>
            <Text className="mt-2 text-center text-xs text-muted-foreground">The preview goes only to you. Nobody else is emailed.</Text>
          </>
        ) : null}
      </KeyboardAwareScrollView>
    </ScreenShell>
  );
};

export default MonthlyReportSettingsScreen;
