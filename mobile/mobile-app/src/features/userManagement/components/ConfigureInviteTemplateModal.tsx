import React, { useState, useEffect, useMemo } from 'react';
import { View, ScrollView, Modal, Platform, Pressable, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAvoidingContainer } from '@/components/layout/KeyboardAvoidingContainer';
import { X, Mail, CheckCircle2, AlertTriangle, Plus } from 'lucide-react-native';
import { TextInput } from '@/components/forms/TextInput';
import { DropdownSelect } from '@/components/forms/DropdownSelect';
import { Button } from '@/components/common/Button';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { AppLoader } from '@/components/ui/AppLoader';
import { useTheme } from '@/lib/theme';
import apiClient from '../../../services/apiClient';

interface ConfigureInviteTemplateModalProps {
  visible: boolean;
  onClose: () => void;
}

const DEFAULT_INVITE_BODY = `Hello,

You have been invited to join our secure gated community management workspace.

Click the activation link below to set up your password and access account:
{{invite_link}}

Regards,
Community Operations Team`;

export const ConfigureInviteTemplateModal: React.FC<ConfigureInviteTemplateModalProps> = ({
  visible,
  onClose,
}) => {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const isNarrowPhone = windowWidth < 390;
  const sheetHeight = Math.min(Math.round(windowHeight * 0.92), Platform.OS === 'web' ? 720 : windowHeight);
  const [connections, setConnections] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Form State
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [name, setName] = useState('Standard User Invitation');
  const [type, setType] = useState<'email' | 'sms'>('email');
  const [subject, setSubject] = useState('Invitation to join Workspace');
  const [cc, setCc] = useState('');
  const [bcc, setBcc] = useState('');
  const [body, setBody] = useState(DEFAULT_INVITE_BODY);

  // Fetch connections & templates on open
  useEffect(() => {
    if (visible) {
      setErrorMsg('');
      setSuccessMsg('');
      setLoading(true);

      Promise.all([
        apiClient.get('/integrations', { params: { limit: 100 } }).catch(() => ({ data: [] })),
        apiClient.get('/templates?purpose=user_invitation').catch(() => ({ data: [] })),
      ])
        .then(([connRes, tmplRes]: any[]) => {
          // The server answers { data: { data: [...connections], pagination } }
          const connPayload = connRes?.data ?? connRes;
          const fetchedConns = Array.isArray(connPayload) ? connPayload : connPayload?.data || [];
          const fetchedTmpls = tmplRes.data?.data || tmplRes.data || [];
          setConnections(Array.isArray(fetchedConns) ? fetchedConns : []);
          setTemplates(Array.isArray(fetchedTmpls) ? fetchedTmpls : []);

          if (Array.isArray(fetchedTmpls) && fetchedTmpls.length > 0) {
            const match = fetchedTmpls.find((t: any) => t.purpose === 'user_invitation') || fetchedTmpls[0];
            setTemplateId(match._id || match.id);
            setName(match.name || 'Standard User Invitation');
            setType(match.type || 'email');
            setSubject(match.subject || 'Invitation to join Workspace');
            setCc(match.cc || '');
            setBcc(match.bcc || '');
            setBody(match.body || DEFAULT_INVITE_BODY);
          }
        })
        .finally(() => setLoading(false));
    }
  }, [visible]);

  // Compute available channel options based on active integrations
  const availableTypes = useMemo(() => {
    const activeProviders = connections
      .filter((c: any) => c && c.provider)
      .map((c: any) => String(c.provider).toLowerCase());

    const channels = [];
    if (activeProviders.includes('smtp') || activeProviders.includes('resend') || activeProviders.length === 0) {
      channels.push({ label: 'Email Channel (SMTP/Resend)', value: 'email' });
    }
    if (activeProviders.includes('twilio')) {
      channels.push({ label: 'SMS Channel (Twilio)', value: 'sms' });
    }
    if (channels.length === 0) {
      channels.push({ label: 'Email Channel (Default)', value: 'email' });
    }
    return channels;
  }, [connections]);

  const handleInsertPlaceholder = () => {
    if (!body.includes('{{invite_link}}')) {
      setBody((prev) => `${prev.trim()}\n\n{{invite_link}}`);
    }
  };

  const handleSave = async () => {
    if (!body.includes('{{invite_link}}')) {
      setErrorMsg('Invitation templates MUST contain the placeholder {{invite_link}}');
      return;
    }

    if (!name.trim()) {
      setErrorMsg('Template label is required');
      return;
    }

    if (type === 'email' && !subject.trim()) {
      setErrorMsg('Email subject line is required');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);

    try {
      const payload = {
        name: name.trim(),
        type,
        purpose: 'user_invitation',
        subject: type === 'email' ? subject.trim() : undefined,
        cc: type === 'email' ? cc.trim() : undefined,
        bcc: type === 'email' ? bcc.trim() : undefined,
        body: body.trim(),
      };

      if (templateId) {
        await apiClient.put(`/templates/${templateId}`, payload);
      } else {
        await apiClient.post('/templates', payload);
      }

      setSuccessMsg('Invitation email template saved successfully!');
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err: any) {
      setErrorMsg(typeof err === 'string' ? err : err?.message || 'Failed to save invitation template');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={visible} transparent statusBarTranslucent={false} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingContainer
        style={{ flex: 1 }}
      >
        <View className="flex-1 items-center justify-end" style={{ backgroundColor: colors.overlay }}>
          <Pressable accessibilityRole="button" accessibilityLabel={'Close'} className="absolute inset-0" onPress={onClose} />
          <View
            style={{ height: sheetHeight, maxHeight: '100%', width: '100%', maxWidth: 560, paddingBottom: Math.max(insets.bottom, 12) }}
            className="flex-col rounded-t-3xl bg-popover px-4 pt-4 shadow-2xl sm:mb-4 sm:rounded-3xl sm:px-5 sm:pt-5"
          >
          {/* Header */}
          <View className="mb-3 flex-row items-center justify-between gap-3 border-b border-border/60 pb-4">
            <View className="min-w-0 flex-1 flex-row items-center gap-3">
              <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                <Icon as={Mail} size={18} className="text-primary" />
              </View>
              <View className="min-w-0 flex-1">
                <Text accessibilityRole="header" className="text-start text-lg font-bold tracking-tight text-foreground" numberOfLines={1}>Configure Invitation Mail</Text>
                <Text className="text-start text-2xs font-medium text-muted-foreground" numberOfLines={2}>Customize invitation email & SMS template</Text>
              </View>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              className="h-9 w-9 items-center justify-center rounded-full bg-muted active:opacity-80"
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Icon as={X} size={18} className="text-muted-foreground" />
            </Pressable>
          </View>

          {errorMsg ? (
            <View accessibilityRole="alert" className="mb-3 flex-row items-start gap-3 rounded-xl border border-danger/20 bg-danger-soft p-3">
              <Icon as={AlertTriangle} size={16} className="mt-0.5 text-danger" />
              <Text className="flex-1 text-start text-xs font-semibold text-danger">{errorMsg}</Text>
            </View>
          ) : null}

          {successMsg ? (
            <View className="mb-3 flex-row items-center gap-3 rounded-xl border border-success/20 bg-success-soft p-3">
              <Icon as={CheckCircle2} size={16} className="text-success" />
              <Text className="flex-1 text-start text-xs font-semibold text-success">{successMsg}</Text>
            </View>
          ) : null}

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 40 }}
            className="flex-1"
          >
            {loading ? (
              <View className="py-8 items-center justify-center">
                <AppLoader variant="inline" />
                <Text className="mt-2 text-xs font-medium text-muted-foreground">Loading template configuration...</Text>
              </View>
            ) : (
              <View>
                {/* Template Label */}
                <View className="mb-4">
                  <Text className="mb-2 text-start text-xs font-semibold text-foreground">
                    Template Label *
                  </Text>
                  <TextInput
                    accessibilityLabel={"Template Label"}
                    placeholder="e.g. Standard Org Welcome"
                    value={name}
                    onChangeText={setName}
                  />
                </View>

                {/* Channel Selector */}
                <View className="mb-4">
                  <Text className="mb-2 text-start text-xs font-semibold text-foreground">
                    Dispatch Channel (Integration Hub Derived)
                  </Text>
                  <DropdownSelect
                    options={availableTypes}
                    value={type}
                    onValueChange={(val: any) => setType(val)}
                  />
                </View>

                {/* Subject Line (Email Channel) */}
                {type === 'email' && (
                  <>
                    <View className="mb-4">
                      <Text className="mb-2 text-start text-xs font-semibold text-foreground">
                        Email Subject Line *
                      </Text>
                      <TextInput
                        accessibilityLabel={"Email Subject Line"}
                        placeholder="Invitation to join Workspace"
                        value={subject}
                        onChangeText={setSubject}
                      />
                    </View>

                    {/* CC / BCC fields */}
                    <View
                      style={{ flexDirection: isNarrowPhone ? 'column' : 'row' }}
                      className="mb-4 gap-3"
                    >
                      <View className="flex-1">
                        <Text className="mb-2 text-start text-xs font-semibold text-foreground">
                          CC (Optional)
                        </Text>
                        <TextInput
                          accessibilityLabel={"CC (Optional)"}
                          placeholder="admin@org.com"
                          value={cc}
                          onChangeText={setCc}
                        />
                      </View>
                      <View className="flex-1">
                        <Text className="mb-2 text-start text-xs font-semibold text-foreground">
                          BCC (Optional)
                        </Text>
                        <TextInput
                          accessibilityLabel={"BCC (Optional)"}
                          placeholder="audit@org.com"
                          value={bcc}
                          onChangeText={setBcc}
                        />
                      </View>
                    </View>
                  </>
                )}

                {/* Template Body */}
                <View className="mb-4">
                  <View className="mb-2 flex-row items-center justify-between gap-2">
                    <Text className="min-w-0 flex-1 text-start text-xs font-semibold text-foreground">
                      Template Body Canvas *
                    </Text>
                    <Pressable
                      onPress={handleInsertPlaceholder}
                      hitSlop={6}
                      accessibilityRole="button"
                      className="min-h-[2rem] flex-row items-center gap-1 rounded-lg bg-primary/10 px-3 active:opacity-80"
                    >
                      <Icon as={Plus} size={14} className="text-primary-ink" />
                      <Text className="text-2xs font-bold text-primary-ink">Insert {'{{invite_link}}'}</Text>
                    </Pressable>
                  </View>

                  <TextInput
                    accessibilityLabel={"Template Body Canvas"}
                    placeholder="Write your email body template..."
                    value={body}
                    onChangeText={setBody}
                    multiline
                    numberOfLines={8}
                    className="font-mono text-xs min-h-[8.75rem]"
                  />

                  <View className="mt-2 flex-row items-center justify-between gap-2 rounded-xl bg-muted px-3 py-3">
                    <Text className="min-w-0 flex-1 text-start text-2xs font-medium text-muted-foreground">
                      Required token: <Text className="font-mono text-2xs font-bold text-primary-ink">{'{{invite_link}}'}</Text>
                    </Text>
                    {body.includes('{{invite_link}}') ? (
                      <View className="flex-row items-center gap-1">
                        <Icon as={CheckCircle2} size={14} className="text-success" />
                        <Text className="text-2xs font-bold text-success">Present</Text>
                      </View>
                    ) : (
                      <View className="flex-row items-center gap-1">
                        <Icon as={AlertTriangle} size={14} className="text-danger" />
                        <Text className="text-2xs font-bold text-danger">Missing Token</Text>
                      </View>
                    )}
                  </View>
                </View>
              </View>
            )}
          </ScrollView>

          {/* Footer */}
          <View
            style={{ flexDirection: isNarrowPhone ? 'column-reverse' : 'row', alignItems: isNarrowPhone ? 'stretch' : 'center' }}
            className="mt-2 justify-end gap-2 border-t border-border/60 pt-3"
          >
            <Button variant="outline" size="sm" onPress={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button
              variant="default"
              size="sm"
              onPress={handleSave}
              loading={submitting}
              disabled={submitting || loading || !body.includes('{{invite_link}}')}
            >
              Save Template
            </Button>
          </View>
        </View>
      </View>
    </KeyboardAvoidingContainer>
  </Modal>
  );
};

export default ConfigureInviteTemplateModal;
