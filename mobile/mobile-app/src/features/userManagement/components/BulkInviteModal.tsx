import React, { useState, useEffect } from 'react';
import { confirmPickerDisclosure } from '@/src/utils/pickerDisclosure';
import { View, ScrollView, Modal, Platform, Alert, Pressable, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAvoidingContainer } from '@/components/layout/KeyboardAvoidingContainer';
import { X, Users, Upload, Plus, Trash2, CheckCircle2, AlertTriangle, FileSpreadsheet, Download, FileText } from 'lucide-react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as XLSX from 'xlsx';
import * as FileSystem from 'expo-file-system';

let LegacyFileSystem: any = null;
try {
  LegacyFileSystem = require('expo-file-system/legacy');
} catch (e) {
  try {
    LegacyFileSystem = require('expo-file-system');
  } catch (err) {
    LegacyFileSystem = null;
  }
}
import { TextInput } from '@/components/forms/TextInput';
import { PhoneInput } from '@/components/forms/PhoneInput';
import { DropdownSelect } from '@/components/forms/DropdownSelect';
import { Button } from '@/components/common/Button';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { AppLoader } from '@/components/ui/AppLoader';
import { cn } from '@/lib/utils';
import { useTheme } from '@/lib/theme';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { downloadCSVFile, downloadExcelFile } from '@/src/utils/downloadHelper';
import { validateEmail, validatePhone, parseBackendError } from '@/src/utils/validation';
import { isValidAadhaar, normalizeAadhaar, formatAadhaarInput } from '@/src/utils/aadhaar';
import apiClient from '../../../services/apiClient';
import { InviteUserData, downloadBulkInviteTemplate } from '../services/userService';

interface BulkInviteModalProps {
  visible: boolean;
  onClose: () => void;
  onBulkInvite: (invitations: InviteUserData[]) => Promise<any>;
  orgId?: string;
}

interface InviteRowItem {
  id: string;
  name?: string;
  email: string;
  phone: string;
  roleName: string;
  villaId?: string;
  villaName?: string;
  residentType?: string;
  department?: string;
  staffType?: string;
  designation?: string;
  staffCode?: string;
  aadhaarNumber?: string;

  isValid: boolean;
  error?: string;
}


export const BulkInviteModal: React.FC<BulkInviteModalProps> = ({
  visible,
  onClose,
  onBulkInvite,
  orgId,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isNarrowPhone = windowWidth < 390;
  const sheetHeight = Math.min(Math.round(windowHeight * 0.92), Platform.OS === 'web' ? 720 : windowHeight);
  const [activeTab, setActiveTab] = useState<'upload' | 'manual'>('upload');
  const [rows, setRows] = useState<InviteRowItem[]>([]);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [roles, setRoles] = useState<any[]>([]);
  const [villas, setVillas] = useState<any[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successResults, setSuccessResults] = useState<any | null>(null);

  // Fetch roles when the modal becomes visible
  useEffect(() => {
    if (visible) {
      setErrorMsg('');
      setSuccessResults(null);
      setSelectedFileName(null);
      setActiveTab('upload');

      setLoadingOptions(true);
      Promise.all([
          apiClient.get('/roles?limit=100').catch(() => ({ data: { data: [] } })),
          apiClient.get('/villas?limit=1000').catch(() => ({ data: { data: [] } }))
        ]).then(([rolesRes, villasRes]: any) => {
          const fetchedRoles = rolesRes.data?.data || rolesRes.data || [];
          const loadedRoles = Array.isArray(fetchedRoles) ? fetchedRoles : [];
          setRoles(loadedRoles);

          const fetchedVillas = villasRes.data?.data || villasRes.data || [];
          const loadedVillas = Array.isArray(fetchedVillas) ? fetchedVillas : [];
          setVillas(loadedVillas);

          const defaultRole = loadedRoles[0]?.name || '';
          setRows([{
            id: String(Date.now()),
            email: '',
            phone: '',
            roleName: defaultRole,
            isValid: false,
          }]);
        }).finally(() => setLoadingOptions(false));
    }
  }, [visible]);

  const isStaffRole = (roleName?: string) => {
    if (!roleName) return false;
    const lower = roleName.toLowerCase();
    return (
      lower.includes('staff') ||
      lower.includes('vendor') ||
      lower.includes('technician') ||
      lower.includes('maintenance') ||
      lower.includes('maid') ||
      lower.includes('driver') ||
      lower.includes('cook') ||
      lower.includes('gardener') ||
      lower.includes('electrician') ||
      lower.includes('plumber') ||
      lower.includes('carpenter') ||
      lower.includes('cleaner') ||
      lower.includes('housekeeping')
    );
  };

  // Validate a row item
  const validateRow = (row: InviteRowItem, currentRoles = roles, allRows: InviteRowItem[] = rows, currentVillas = villas): InviteRowItem => {
    const selectedRoleObj = currentRoles.find((r) => r.name === row.roleName);
    const isTenantRole = selectedRoleObj ? !!selectedRoleObj.isTenantRole : false;
    const isStaff =
      isStaffRole(row.roleName) ||
      selectedRoleObj?.roleScope === 'STAFF' ||
      selectedRoleObj?.roleScope === 'COMMUNITY_STAFF';
    
    const hasEmail = Boolean(row.email.trim());
    const hasPhone = Boolean(row.phone.trim());
    const isCommunityAdmin = /community\s*admin/i.test(String(row.roleName || ''));

    // For staff roles (Household Staff or Community Staff), unit is optional (assigned = unit household staff; unassigned = community facility staff)
    if (isTenantRole && !isStaff && !row.villaId) {
      return { ...row, isValid: false, error: 'Select a Unit for this role' };
    }
    if (!row.roleName) {
      return { ...row, isValid: false, error: 'Role is required' };
    }
    if (isCommunityAdmin && !hasEmail) {
      return { ...row, isValid: false, error: 'Email is required for Community Admin' };
    }
    if (!isStaff && !hasEmail && !hasPhone) {
      return { ...row, isValid: false, error: 'Provide Email or Phone number' };
    }
    if (hasEmail) {
      const emailRes = validateEmail(row.email.trim());
      if (!emailRes.isValid) {
        return { ...row, isValid: false, error: emailRes.message || 'Invalid email format' };
      }
      const hasDuplicate = allRows.some(
        (r) => r.id !== row.id && r.email.trim().toLowerCase() === row.email.trim().toLowerCase()
      );
      if (hasDuplicate) {
        return { ...row, isValid: false, error: 'Duplicate email in this list' };
      }
    }
    if (hasPhone && row.phone.trim().replace(/\D/g, '').length < 8) {
      return { ...row, isValid: false, error: 'Enter a valid phone number' };
    }
    if (isStaff && row.aadhaarNumber?.trim() && !isValidAadhaar(row.aadhaarNumber)) {
      return { ...row, isValid: false, error: 'Aadhaar number must contain 12 digits' };
    }

    return { ...row, isValid: true, error: undefined };
  };

  // Helper to parse CSV string content into InviteRowItems
  const parseCSVText = (text: string) => {
    if (!text.trim()) return;
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) return;

    // RFC-4180 quote-aware CSV splitter so headers like "Aadhaar Number (Optional, 12 digits for Staff)" stay intact.
    const splitCSVLine = (rawLine: string): string[] => {
      const cells: string[] = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < rawLine.length; i++) {
        const ch = rawLine[i];
        if (ch === '"') {
          if (inQuotes && rawLine[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === ',' && !inQuotes) {
          cells.push(current.trim());
          current = '';
        } else {
          current += ch;
        }
      }
      cells.push(current.trim());
      return cells;
    };

    // Columns are read by header so older files (without Phone) still parse; their rows show as invalid
    const firstLine = lines[0].toLowerCase();
    const hasHeader = firstLine.includes('email') || firstLine.includes('role');
    const header = hasHeader
      ? splitCSVLine(lines[0]).map((h) => h.trim().toLowerCase().replace(/\s+/g, ''))
      : ['email', 'phone', 'role', 'villanumber'];
    const col = (parts: string[], ...names: string[]) => {
      const idx = header.findIndex((h) => names.some((n) => h === n || h.startsWith(n)));
      return idx >= 0 ? (parts[idx] || '').trim() : '';
    };

    const parsed: InviteRowItem[] = [];
    lines.forEach((line, index) => {
      if (index === 0 && hasHeader) return;

      const parts = splitCSVLine(line);
      const name = col(parts, 'name', 'fullname', 'full name');
      const email = col(parts, 'email');
      const phone = col(parts, 'phone', 'phonenumber');
      const roleName = col(parts, 'role', 'rolename') || (roles[0]?.name || '');
      const rawVillaName = col(parts, 'villanumber', 'villa', 'unitnumber', 'unit');
      const department = col(parts, 'department', 'dept');
      const staffType = col(parts, 'stafftype', 'type');
      const designation = col(parts, 'designation', 'title');
      const staffCode = col(parts, 'staffcode', 'code');
      const aadhaarRaw = col(parts, 'aadhaarnumber', 'aadhaar', 'aadhar', 'aadharnumber', 'authorid');
      const aadhaarNumber = aadhaarRaw ? normalizeAadhaar(aadhaarRaw) : '';

      let matchedVillaId = undefined;
      const isNone = rawVillaName.trim().toLowerCase() === 'none' || !rawVillaName.trim();
      if (rawVillaName && !isNone) {
        const rawNorm = rawVillaName.trim().toLowerCase().replace(/^unit\s+/i, '');
        const found = villas.find((v: any) => {
          const unitNum = String(v.unitNumber || v.villaNumber || '').trim();
          const block = String(v.blockOrBuilding || '').trim();
          const candidates = [
            unitNum,
            block ? `${unitNum} (${block})` : '',
            block ? `Unit ${unitNum} (${block})` : '',
            `Unit ${unitNum}`,
          ]
            .filter(Boolean)
            .map((c) => c.toLowerCase());
          return candidates.includes(rawVillaName.trim().toLowerCase()) || candidates.includes(rawNorm);
        });
        if (found) matchedVillaId = found._id || found.id;
      }

      const row: InviteRowItem = {
        id: String(Date.now() + index),
        name: name || undefined,
        email,
        phone,
        roleName,
        villaName: rawVillaName,
        villaId: matchedVillaId,
        department: department || undefined,
        staffType: staffType || undefined,
        designation: designation || undefined,
        staffCode: staffCode || undefined,
        aadhaarNumber: aadhaarNumber || undefined,
        isValid: false,
      };

      parsed.push(validateRow(row, roles, parsed, villas));
    });

    if (parsed.length > 0) {
      setRows(parsed);
      setActiveTab('manual');
      setErrorMsg('');
    } else {
      setErrorMsg('No valid invitation records found in CSV file.');
    }
  };

  // Trigger Document Picker for CSV Upload
  const handlePickDocument = async () => {
    try {
      setErrorMsg('');
      if (!(await confirmPickerDisclosure('document'))) return;
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/comma-separated-values', 'text/plain', 'application/vnd.ms-excel', '*/*'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setSelectedFileName(asset.name);

        
        if (asset.name.toLowerCase().endsWith('.xlsx')) {
          const fs = LegacyFileSystem || FileSystem;
          let b64 = '';
          if (Platform.OS === 'web' && (asset as any).file) {
            const buffer = await (asset as any).file.arrayBuffer();
            const workbook = XLSX.read(buffer, { type: 'array' });
            const sheet = workbook.Sheets[workbook.SheetNames[0]];
            const csvText = XLSX.utils.sheet_to_csv(sheet);
            parseCSVText(csvText);
          } else if (asset.uri) {
            if (fs.readAsStringAsync) {
              b64 = await fs.readAsStringAsync(asset.uri, { encoding: fs.EncodingType?.Base64 || 'base64' });
              const workbook = XLSX.read(b64, { type: 'base64' });
              const sheet = workbook.Sheets[workbook.SheetNames[0]];
              const csvText = XLSX.utils.sheet_to_csv(sheet);
              parseCSVText(csvText);
            }
          }
        } else {
          let text = '';
          if (Platform.OS === 'web' && (asset as any).file) {
            text = await (asset as any).file.text();
          } else if (asset.uri) {
            const fs = LegacyFileSystem || FileSystem;
            if (fs.readAsStringAsync) {
              text = await fs.readAsStringAsync(asset.uri);
            }
          }
  
          if (text) {
            parseCSVText(text);
          } else {
            setErrorMsg('Could not read text content from selected file.');
          }
        }

      }
    } catch (err: any) {
      console.error('Document picker error:', err);
      setErrorMsg('Failed to select file. Please try again.');
    }
  };

  // Trigger Download / Share Sample Excel Template
  const handleDownloadSample = async () => {
    try {
      const blob = await downloadBulkInviteTemplate(orgId);
      await downloadExcelFile(blob, 'bulk_invite_users_template.xlsx');
    } catch (err) {
      console.error('Failed to download template:', err);
      // Alert.alert is already imported from react-native
      Alert.alert('Download Error', 'Could not download the Excel template.');
    }
  };

  // Add new empty row for manual tab
  const handleAddRow = () => {
    const defaultRole = roles[0]?.name || '';
    const newRow: InviteRowItem = {
      id: String(Date.now() + Math.random()),
      name: '',
      email: '',
      phone: '',
      roleName: defaultRole,
      isValid: false,
    };
    setRows((prev) => [...prev, newRow]);
  };

  // Remove row item
  const handleRemoveRow = (id: string) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  // Update row field
  const handleRowChange = (id: string, field: keyof InviteRowItem, value: any) => {
    setRows((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const updated = { ...item, [field]: value };
          return validateRow(updated);
        }
        return item;
      })
    );
  };

  // Submit Bulk Invitations
  const handleSubmit = async () => {
    const validatedRows = rows.map((r) => validateRow(r));
    setRows(validatedRows);

    const validRows = validatedRows.filter((r) => r.isValid);
    if (validRows.length === 0) {
      setErrorMsg('No valid invitation entries found. Each row needs an email, a phone number and a role.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);

    try {
      const payload: InviteUserData[] = validRows.map((r) => {
        const roleObj = roles.find((role) => role.name === r.roleName);
        const isCommunityStaff = roleObj?.roleScope === 'COMMUNITY_STAFF';
        const isStaff =
          isStaffRole(r.roleName) ||
          roleObj?.roleScope === 'STAFF' ||
          isCommunityStaff;
        const lowerRole = String(r.roleName || '').toLowerCase();
        const isGlobal =
          roleObj?.roleScope === 'GLOBAL' ||
          isCommunityStaff ||
          (!roleObj?.isTenantRole && roleObj?.roleScope !== 'STAFF' && !isStaff);
        const normalizedVillaName =
          r.villaName && r.villaName.trim().toLowerCase() !== 'none'
            ? r.villaName.trim()
            : undefined;
        let residentType = r.residentType || 'None';
        if (!r.residentType) {
          if (isStaff) {
            residentType = r.villaId && !isCommunityStaff ? 'Household Staff' : 'Community Staff';
          } else if (lowerRole.includes('owner')) {
            residentType = 'Owner';
          } else if (lowerRole.includes('tenant')) {
            residentType = 'Tenant';
          } else if (lowerRole.includes('family')) {
            residentType = 'Family';
          } else if (isGlobal) {
            residentType = 'None';
          }
        }
        return {
          email: r.email.trim(),
          name: r.name ? r.name.trim() : undefined,
          phone: r.phone.trim(),
          roleName: r.roleName || null,
          villaId: isCommunityStaff ? null : (r.villaId || null),
          ...(normalizedVillaName && !isCommunityStaff ? { villaNumber: normalizedVillaName } : {}),
          residentType,
          staffData: isStaff
            ? {
                isStaff: true,
                department: r.department || 'Others',
                staffType: r.staffType || 'In-House Staff',
                designation: r.designation || r.roleName,
                staffCode: r.staffCode || undefined,
                aadhaarNumber: r.aadhaarNumber && isValidAadhaar(r.aadhaarNumber)
                  ? normalizeAadhaar(r.aadhaarNumber)
                  : undefined,
              }
            : undefined,
        } as InviteUserData;
      });

      const res = await onBulkInvite(payload);
      setSuccessResults(res || { invitedCount: payload.length });
    } catch (err: any) {
      const parsed = parseBackendError(err, 'Failed to send bulk invitations');
      setErrorMsg(parsed.userMessage);
    } finally {
      setSubmitting(false);
    }
  };

  const roleOptions = roles.map((r) => {
    const scopeLabel = r.roleScope === 'COMMUNITY_STAFF' ? '(Community Staff · Global)'
      : r.roleScope === 'STAFF' ? '(Unit Staff · Internal)'
      : r.roleScope === 'UNIT' || r.isTenantRole ? '(Unit Scope · Residential)'
      : '(Global Scope)';
    return { label: `${r.name} ${scopeLabel}`, value: r.name };
  });


  const validCount = rows.filter((r) => r.isValid).length;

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
                <Icon as={Users} size={18} className="text-primary" />
              </View>
              <View className="min-w-0 flex-1">
                <Text accessibilityRole="header" className="text-start text-lg font-bold tracking-tight text-foreground" numberOfLines={1}>Bulk Invite Users</Text>
                <Text className="text-start text-2xs font-medium text-muted-foreground" numberOfLines={2}>Upload CSV or add multiple users</Text>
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

          {/* Success Result View */}
          {successResults ? (
            <View className="py-6 items-center">
              <View className="mb-3 h-16 w-16 items-center justify-center rounded-full bg-success-soft">
                <Icon as={CheckCircle2} size={28} className="text-success" />
              </View>
              <Text className="mb-1 text-center text-lg font-bold tracking-tight text-foreground">
                Bulk Invitations Processed
              </Text>
              {(() => {
                // Server reports each row: invited, or not invited with the reason
                const result = successResults?.data || successResults || {};
                const sent = result.successCount ?? result.successes?.length ?? validCount;
                const failures: any[] = Array.isArray(result.failures) ? result.failures : [];
                return (
                  <View className="w-full px-2 mb-4 gap-2">
                    <Text testID="bulk-invite-sent-count" className="text-center text-xs font-medium text-muted-foreground">
                      {`${sent} invitation(s) sent${failures.length ? `, ${failures.length} not sent` : ''}.`}
                    </Text>
                    {failures.map((f, i) => (
                      <View key={`${f.row ?? i}-${f.email}`} className="rounded-xl border border-danger/20 bg-danger-soft p-3">
                        <Text className="text-xs font-semibold text-foreground">
                          {f.row ? `Row ${f.row}: ` : ''}{f.email}
                        </Text>
                        <Text className="mt-0.5 text-2xs font-medium text-danger">{f.error}</Text>
                      </View>
                    ))}
                  </View>
                );
              })()}
              <Button variant="default" size="sm" onPress={onClose}>
                Done & Close
              </Button>
            </View>
          ) : (
            <>
              {/* Tab Selector: Upload CSV vs Manual Entries */}
              <View className="mb-3 flex-row rounded-xl bg-muted p-1">
                <Pressable
                  onPress={() => setActiveTab('upload')}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: activeTab === 'upload' }}
                  className={cn('min-h-[2.75rem] flex-1 items-center justify-center rounded-lg px-2', activeTab === 'upload' && 'bg-card shadow-xs', 'active:opacity-70')}
                >
                  <Text numberOfLines={1} className={cn('text-xs', activeTab === 'upload' ? 'font-bold text-foreground' : 'font-semibold text-muted-foreground')}>
                    Upload File
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setActiveTab('manual')}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: activeTab === 'manual' }}
                  className={cn('min-h-[2.75rem] flex-1 items-center justify-center rounded-lg px-2', activeTab === 'manual' && 'bg-card shadow-xs', 'active:opacity-70')}
                >
                  <Text numberOfLines={1} className={cn('text-xs', activeTab === 'manual' ? 'font-bold text-foreground' : 'font-semibold text-muted-foreground')}>
                    Manual Entries ({rows.length})
                  </Text>
                </Pressable>
              </View>

              {errorMsg ? (
                <View accessibilityRole="alert" className="mb-3 flex-row items-start gap-3 rounded-xl border border-danger/20 bg-danger-soft p-3">
                  <Icon as={AlertTriangle} size={16} className="mt-0.5 text-danger" />
                  <Text className="flex-1 text-start text-xs font-semibold text-danger">{errorMsg}</Text>
                </View>
              ) : null}

              {/* Scrollable Content Area */}
              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ flexGrow: 1, paddingBottom: 40 }}
                className="flex-1"
              >
                {loadingOptions ? (
                  <View className="py-8 items-center justify-center">
                    <AppLoader variant="inline" />
                    <Text className="mt-2 text-xs font-medium text-muted-foreground">Loading roles...</Text>
                  </View>
                ) : activeTab === 'upload' ? (
                  /* Upload CSV File Tab */
                  <View>
                    {/* Document Picker Drop Zone Card */}
                    <Pressable
                      onPress={handlePickDocument}
                      accessibilityRole="button"
                      className="mb-3 items-center justify-center rounded-2xl border border-dashed border-primary/40 bg-secondary p-6 active:opacity-80"
                    >
                      <View className="mb-3 h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                        <Icon as={FileSpreadsheet} size={24} className="text-primary" />
                      </View>
                      <Text className="mb-1 text-center text-base font-semibold text-foreground">
                        {selectedFileName ? selectedFileName : 'Tap to Choose CSV File'}
                      </Text>
                      <Text className="mb-4 text-center text-xs font-medium text-muted-foreground">
                        {selectedFileName ? 'CSV Loaded! Check Entries tab to review.' : 'Supports .csv, .txt files formatted with columns'}
                      </Text>

                      <View className="min-h-[2.5rem] flex-row items-center gap-2 rounded-xl bg-primary px-4 shadow-xs">
                        <Icon as={Upload} size={16} className="text-primary-foreground" />
                        <Text className="text-xs font-bold text-primary-foreground">
                          {selectedFileName ? 'Choose Different File' : 'Browse CSV File'}
                        </Text>
                      </View>
                    </Pressable>

                    {/* Download Sample Template Card */}
                    <View className="flex-row items-center justify-between gap-3 rounded-2xl bg-muted p-3">
                      <View className="min-w-0 flex-1 flex-row items-center gap-3">
                        <Icon as={FileText} size={20} className="text-muted-foreground" />
                        <View className="min-w-0 flex-1">
                          <Text className="text-start text-xs font-semibold text-foreground">Need a CSV template?</Text>
                          <Text className="text-start text-2xs font-medium text-muted-foreground">Download formatted CSV sample file</Text>
                        </View>
                      </View>

                      <Button variant="outline" size="sm" leftIcon={Download} onPress={handleDownloadSample}>
                        Sample
                      </Button>
                    </View>
                  </View>
                ) : (
                  /* Manual Entries Review Tab */
                  <View>
                    {rows.map((row, index) => {
                      const selectedRoleObj = roles.find((r) => r.name === row.roleName);
                      const isTenantRole = selectedRoleObj ? !!selectedRoleObj.isTenantRole : false;
                      const isStaff =
                        isStaffRole(row.roleName) ||
                        selectedRoleObj?.roleScope === 'STAFF' ||
                        selectedRoleObj?.roleScope === 'COMMUNITY_STAFF';

                      return (
                        <View
                          key={row.id}
                          className="mb-3 rounded-2xl border border-border/60 bg-card p-4 shadow-xs"
                        >
                          <View className="mb-3 flex-row items-center justify-between gap-2">
                            <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-2">
                              <Text className="text-sm font-semibold text-foreground">
                                Entry #{index + 1}
                              </Text>
                              {row.isValid ? (
                                <StatusBadge label="Valid" variant="success" size="sm" />
                              ) : (
                                <StatusBadge label={row.error || 'Incomplete'} variant="warning" size="sm" />
                              )}
                            </View>

                            {rows.length > 1 && (
                              <Pressable
                                onPress={() => handleRemoveRow(row.id)}
                                hitSlop={6}
                                accessibilityRole="button"
                                accessibilityLabel={`Remove entry ${index + 1}`}
                                className="h-9 w-9 items-center justify-center rounded-lg bg-danger-soft active:opacity-70"
                              >
                                <Icon as={Trash2} size={16} className="text-danger" />
                              </Pressable>
                            )}
                          </View>

                          {/* Full Name Field */}
                          <View className="mb-3">
                            <Text className="mb-2 text-start text-xs font-semibold text-foreground">Full Name</Text>
                            <TextInput
                              accessibilityLabel={"Full Name"}
                              placeholder="e.g. John Doe"
                              value={row.name || ''}
                              onChangeText={(val) => handleRowChange(row.id, 'name', val)}
                              autoCapitalize="words"
                            />
                          </View>

                          {/* Email Field */}
                          <View className="mb-3">
                            <Text className="mb-2 text-start text-xs font-semibold text-foreground">Email Address *</Text>
                            <TextInput
                              accessibilityLabel={"Email Address"}
                              placeholder="user@domain.com"
                              value={row.email}
                              onChangeText={(val) => handleRowChange(row.id, 'email', val)}
                              keyboardType="email-address"
                              autoCapitalize="none"
                            />
                          </View>

                          {/* Phone Field */}
                          <View className="mb-3">
                            <Text className="mb-2 text-start text-xs font-semibold text-foreground">Phone Number *</Text>
                            <TextInput
                              accessibilityLabel={"Phone Number"}
                              placeholder="+1234567890"
                              value={row.phone}
                              onChangeText={(val) => handleRowChange(row.id, 'phone', val)}
                              keyboardType="phone-pad"
                            />
                          </View>

                          {/* Role Selection */}
                          <View className="mb-3">
                            <Text className="mb-2 text-start text-xs font-semibold text-foreground">Assigned Role *</Text>
                            <DropdownSelect
                              options={roleOptions}
                              value={row.roleName || null}
                              onValueChange={(val) => handleRowChange(row.id, 'roleName', val)}
                              placeholder="-- Select Role --"
                            />
                          </View>

                          {isTenantRole || isStaff ? (
                            <View className="mb-3">
                              <Text className="mb-2 text-start text-xs font-semibold text-foreground">
                                {isStaff ? 'Assigned Unit (Optional for Staff)' : 'Unit Number *'}
                              </Text>
                              <DropdownSelect
                                options={[
                                  { label: 'None (Unassigned / Community)', value: '' },
                                  ...villas.map((v) => ({
                                    label: v.unitNumber ? `${v.unitNumber}${v.blockOrBuilding ? ` (${v.blockOrBuilding})` : ''}` : (v.villaNumber || 'Unit'),
                                    value: v._id || v.id,
                                  })),
                                ]}
                                value={row.villaId || null}
                                onValueChange={(val) => handleRowChange(row.id, 'villaId', val)}
                                placeholder="-- Select Unit Number --"
                              />
                              {isStaff && (
                                <Text className="mt-2 text-start text-2xs font-medium text-muted-foreground">
                                  Configures unit-specific household staff or community-wide access. Automatically synced to Staff Management.
                                </Text>
                              )}
                            </View>
                          ) : (
                            <View className="rounded-xl bg-muted p-3">
                              <Text className="text-start text-2xs font-medium text-muted-foreground">
                                Unit Number: <Text className="text-2xs font-semibold text-foreground">Not Required (Global Role)</Text>
                              </Text>
                            </View>
                          )}

                          {isStaff ? (
                            <View className="mb-1 mt-1">
                              <Text className="mb-2 text-start text-xs font-semibold text-foreground">
                                Aadhaar Number (Optional)
                              </Text>
                              <TextInput
                                accessibilityLabel="Aadhaar Number"
                                placeholder="1234 5678 9012"
                                value={formatAadhaarInput(row.aadhaarNumber || '')}
                                onChangeText={(val) =>
                                  handleRowChange(row.id, 'aadhaarNumber', formatAadhaarInput(val))
                                }
                                keyboardType="number-pad"
                                maxLength={14}
                                inputClassName="font-mono text-sm"
                                error={
                                  row.aadhaarNumber?.trim() && !isValidAadhaar(row.aadhaarNumber)
                                    ? 'Aadhaar number must contain exactly 12 digits'
                                    : undefined
                                }
                                helperText="Optional 12-digit ID for staff verification"
                              />
                            </View>
                          ) : null}

                          </View>
                      );
                    })}

                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={Plus}
                      onPress={handleAddRow}
                      className="mt-1"
                    >
                      Add Another User Entry
                    </Button>
                  </View>
                )}
              </ScrollView>

              {/* Footer */}
              <View
                style={{ flexDirection: isNarrowPhone ? 'column' : 'row', alignItems: isNarrowPhone ? 'stretch' : 'center' }}
                className="mt-3 justify-between gap-2 border-t border-border/60 pt-3"
              >
                <Text className="text-xs font-semibold text-muted-foreground">
                  Valid: <Text className="text-xs font-bold text-foreground">{validCount}</Text> of {rows.length}
                </Text>

                <View className="flex-row items-center justify-end gap-2">
                  <Button variant="outline" size="sm" onPress={onClose} disabled={submitting}>
                    Cancel
                  </Button>
                  <Button
                    variant="default"
                    size="sm"
                    onPress={handleSubmit}
                    loading={submitting}
                    disabled={validCount === 0 || submitting}
                  >
                    {`Send (${validCount}) Invites`}
                  </Button>
                </View>
              </View>
            </>
          )}
        </View>
      </View>
    </KeyboardAvoidingContainer>
  </Modal>
);
};

export default BulkInviteModal;
