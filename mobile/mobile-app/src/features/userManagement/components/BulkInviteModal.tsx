import React, { useState, useEffect } from 'react';
import { confirmPickerDisclosure } from '@/src/utils/pickerDisclosure';
import { View, ScrollView, Modal, TouchableOpacity, ActivityIndicator, Platform, Alert, KeyboardAvoidingView, Pressable, useWindowDimensions } from 'react-native';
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
import { StatusBadge } from '@/components/ui/StatusBadge';
import { downloadCSVFile, downloadExcelFile } from '@/src/utils/downloadHelper';
import { validateEmail, validatePhone, parseBackendError } from '@/src/utils/validation';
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

  isValid: boolean;
  error?: string;
}


export const BulkInviteModal: React.FC<BulkInviteModalProps> = ({
  visible,
  onClose,
  onBulkInvite,
  orgId,
}) => {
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
    const isStaff = isStaffRole(row.roleName) || selectedRoleObj?.roleScope === 'STAFF';
    
    // For staff roles (Household Staff or Community Staff), unit is optional (assigned = unit household staff; unassigned = community facility staff)
    if (isTenantRole && !isStaff && !row.villaId) {
      return { ...row, isValid: false, error: 'Select a Unit for this role' };
    }
    if (!row.email.trim()) {
      return { ...row, isValid: false, error: 'Email is required' };
    }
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
    if (!row.phone.trim()) {
      return { ...row, isValid: false, error: 'Phone number is required' };
    }
    if (row.phone.trim().replace(/\D/g, '').length < 8) {
      return { ...row, isValid: false, error: 'Enter a valid phone number' };
    }
    if (!row.roleName) {
      return { ...row, isValid: false, error: 'Role is required' };
    }

    return { ...row, isValid: true, error: undefined };
  };

  // Helper to parse CSV string content into InviteRowItems
  const parseCSVText = (text: string) => {
    if (!text.trim()) return;
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) return;

    // Columns are read by header so older files (without Phone) still parse; their rows show as invalid
    const firstLine = lines[0].toLowerCase();
    const hasHeader = firstLine.includes('email') || firstLine.includes('role');
    const header = hasHeader
      ? lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/\s+/g, ''))
      : ['email', 'phone', 'role', 'villanumber'];
    const col = (parts: string[], ...names: string[]) => {
      const idx = header.findIndex((h) => names.some((n) => h === n || h.startsWith(n)));
      return idx >= 0 ? (parts[idx] || '').trim() : '';
    };

    const parsed: InviteRowItem[] = [];
    lines.forEach((line, index) => {
      if (index === 0 && hasHeader) return;

      const parts = line.split(',').map((p) => p.trim());
      const name = col(parts, 'name', 'fullname', 'full name');
      const email = col(parts, 'email');
      const phone = col(parts, 'phone', 'phonenumber');
      const roleName = col(parts, 'role', 'rolename') || (roles[0]?.name || '');
      const rawVillaName = col(parts, 'villanumber', 'villa', 'unitnumber', 'unit');
      const department = col(parts, 'department', 'dept');
      const staffType = col(parts, 'stafftype', 'type');
      const designation = col(parts, 'designation', 'title');
      const staffCode = col(parts, 'staffcode', 'code');
      
      let matchedVillaId = undefined;
      const isNone = rawVillaName.trim().toLowerCase() === 'none' || !rawVillaName.trim();
      if (rawVillaName && !isNone) {
        const found = villas.find((v: any) => {
          const formattedName = `Unit ${v.villaNumber || ''} (${v.blockOrBuilding || ''})`.trim().toLowerCase();
          return formattedName === rawVillaName.toLowerCase() || v.villaNumber?.toLowerCase() === rawVillaName.toLowerCase();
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
        const isStaff = isStaffRole(r.roleName);
        return {
          email: r.email.trim(),
          name: r.name ? r.name.trim() : undefined,
          phone: r.phone.trim(),
          roleName: r.roleName || null,
          villaId: r.villaId || null,
          residentType: r.residentType || (r.roleName?.toLowerCase().includes('tenant') ? 'Tenant' : 'Primary'),
          staffData: isStaff
            ? {
                isStaff: true,
                department: r.department || 'Others',
                staffType: r.staffType || 'In-House Staff',
                designation: r.designation || r.roleName,
                staffCode: r.staffCode || undefined,
              }
            : undefined,
        };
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
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <View className="flex-1 justify-end items-center bg-black/50">
          <Pressable className="absolute inset-0" onPress={onClose} />
          <View
            style={{ height: sheetHeight, width: '100%', maxWidth: 560 }}
            className="bg-card rounded-t-3xl px-4 pt-4 pb-3 sm:px-5 sm:pt-5 border-t sm:border border-border flex-col sm:rounded-3xl sm:mb-4"
          >
          {/* Header */}
          <View className="flex-row items-center justify-between pb-3 border-b border-border mb-3">
            <View className="flex-row items-center flex-1 min-w-0 pe-2">
              <Users size={20} color="#6366f1" className="me-2" />
              <View className="flex-1 min-w-0">
                <Text className="text-lg font-bold text-foreground text-start" numberOfLines={1}>Bulk Invite Users</Text>
                <Text className="text-[11px] text-muted-foreground text-start" numberOfLines={2}>Upload CSV or add multiple users</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} className="p-1 rounded-full bg-muted">
              <X size={18} color="#6b7280" />
            </TouchableOpacity>
          </View>

          {/* Success Result View */}
          {successResults ? (
            <View className="py-6 items-center">
              <View className="w-14 h-14 rounded-full bg-emerald-500/10 items-center justify-center mb-3 border border-emerald-500/30">
                <CheckCircle2 size={32} color="#10b981" />
              </View>
              <Text className="text-base font-bold text-foreground mb-1 text-center">
                Bulk Invitations Processed
              </Text>
              {(() => {
                // Server reports each row: invited, or not invited with the reason
                const result = successResults?.data || successResults || {};
                const sent = result.successCount ?? result.successes?.length ?? validCount;
                const failures: any[] = Array.isArray(result.failures) ? result.failures : [];
                return (
                  <View className="w-full px-2 mb-4 gap-2">
                    <Text testID="bulk-invite-sent-count" className="text-xs text-muted-foreground text-center">
                      {`${sent} invitation(s) sent${failures.length ? `, ${failures.length} not sent` : ''}.`}
                    </Text>
                    {failures.map((f, i) => (
                      <View key={`${f.row ?? i}-${f.email}`} className="p-2.5 bg-destructive/5 border border-destructive/20 rounded-xl">
                        <Text className="text-xs font-semibold text-foreground">
                          {f.row ? `Row ${f.row}: ` : ''}{f.email}
                        </Text>
                        <Text className="text-[11px] text-destructive">{f.error}</Text>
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
              <View className="flex-row p-1 bg-muted/40 rounded-xl mb-3 border border-border/40">
                <TouchableOpacity
                  onPress={() => setActiveTab('upload')}
                  className={`flex-1 py-1.5 rounded-lg items-center ${activeTab === 'upload' ? 'bg-card shadow-xs' : ''}`}
                >
                  <Text className={`text-xs font-semibold ${activeTab === 'upload' ? 'text-primary font-bold' : 'text-muted-foreground'}`}>
                    Upload File
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setActiveTab('manual')}
                  className={`flex-1 py-1.5 rounded-lg items-center ${activeTab === 'manual' ? 'bg-card shadow-xs' : ''}`}
                >
                  <Text className={`text-xs font-semibold ${activeTab === 'manual' ? 'text-primary font-bold' : 'text-muted-foreground'}`}>
                    Manual Entries ({rows.length})
                  </Text>
                </TouchableOpacity>
              </View>

              {errorMsg ? (
                <View className="p-3 mb-3 bg-destructive/10 border border-destructive/20 rounded-xl flex-row items-start">
                  <AlertTriangle size={16} color="#ef4444" className="me-2 mt-0.5" />
                  <Text className="text-xs text-destructive font-semibold flex-1 text-start">{errorMsg}</Text>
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
                    <ActivityIndicator size="small" color="#6366f1" />
                    <Text className="text-xs text-muted-foreground mt-2">Loading roles...</Text>
                  </View>
                ) : activeTab === 'upload' ? (
                  /* Upload CSV File Tab */
                  <View className="space-y-3">
                    {/* Document Picker Drop Zone Card */}
                    <TouchableOpacity
                      onPress={handlePickDocument}
                      activeOpacity={0.8}
                      className="p-6 bg-primary/5 border-2 border-dashed border-primary/40 rounded-2xl items-center justify-center mb-3"
                    >
                      <View className="w-12 h-12 rounded-full bg-primary/10 items-center justify-center mb-2">
                        <FileSpreadsheet size={24} color="#6366f1" />
                      </View>
                      <Text className="text-sm font-bold text-foreground mb-1 text-center">
                        {selectedFileName ? selectedFileName : 'Tap to Choose CSV File'}
                      </Text>
                      <Text className="text-xs text-muted-foreground text-center mb-3">
                        {selectedFileName ? 'CSV Loaded! Check Entries tab to review.' : 'Supports .csv, .txt files formatted with columns'}
                      </Text>

                      <View className="px-4 py-2 bg-primary rounded-xl flex-row items-center shadow-xs">
                        <Upload size={14} color="#ffffff" className="me-1.5" />
                        <Text className="text-xs font-bold text-white">
                          {selectedFileName ? 'Choose Different File' : 'Browse CSV File'}
                        </Text>
                      </View>
                    </TouchableOpacity>

                    {/* Download Sample Template Card */}
                    <View className="p-3 bg-muted/20 border border-border/60 rounded-2xl flex-row items-center justify-between">
                      <View className="flex-row items-center flex-1 me-2">
                        <FileText size={18} color="#6366f1" className="me-2" />
                        <View className="flex-1">
                          <Text className="text-xs font-bold text-foreground text-start">Need a CSV template?</Text>
                          <Text className="text-[10px] text-muted-foreground text-start">Download formatted CSV sample file</Text>
                        </View>
                      </View>

                      <TouchableOpacity
                        onPress={handleDownloadSample}
                        className="px-3 py-1.5 rounded-xl bg-card border border-border/80 flex-row items-center active:opacity-70"
                      >
                        <Download size={12} color="#6366f1" className="me-1" />
                        <Text className="text-xs font-semibold text-primary">Sample</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  /* Manual Entries Review Tab */
                  <View className="space-y-3">
                    {rows.map((row, index) => {
                      const selectedRoleObj = roles.find((r) => r.name === row.roleName);
                      const isTenantRole = selectedRoleObj ? !!selectedRoleObj.isTenantRole : false;
                      const isStaff = isStaffRole(row.roleName);

                      return (
                        <View
                          key={row.id}
                          className="p-3.5 bg-card border border-border/80 rounded-2xl mb-3 shadow-xs"
                        >
                          <View className="flex-row items-center justify-between mb-2">
                            <View className="flex-row items-center gap-2">
                              <Text className="text-xs font-bold text-foreground">
                                Entry #{index + 1}
                              </Text>
                              {row.isValid ? (
                                <StatusBadge label="Valid" variant="success" />
                              ) : (
                                <StatusBadge label={row.error || 'Incomplete'} variant="warning" />
                              )}
                            </View>

                            {rows.length > 1 && (
                              <TouchableOpacity
                                onPress={() => handleRemoveRow(row.id)}
                                className="p-1.5 rounded-xl bg-destructive/10 border border-destructive/20 active:opacity-70"
                              >
                                <Trash2 size={14} color="#ef4444" />
                              </TouchableOpacity>
                            )}
                          </View>

                          {/* Full Name Field */}
                          <View className="mb-2.5">
                            <Text className="text-[11px] font-semibold text-muted-foreground mb-1 text-start">Full Name</Text>
                            <TextInput
                              placeholder="e.g. John Doe"
                              value={row.name || ''}
                              onChangeText={(val) => handleRowChange(row.id, 'name', val)}
                              autoCapitalize="words"
                            />
                          </View>

                          {/* Email Field */}
                          <View className="mb-2.5">
                            <Text className="text-[11px] font-semibold text-muted-foreground mb-1 text-start">Email Address *</Text>
                            <TextInput
                              placeholder="user@domain.com"
                              value={row.email}
                              onChangeText={(val) => handleRowChange(row.id, 'email', val)}
                              keyboardType="email-address"
                              autoCapitalize="none"
                            />
                          </View>

                          {/* Phone Field */}
                          <View className="mb-2.5">
                            <Text className="text-[11px] font-semibold text-muted-foreground mb-1 text-start">Phone Number *</Text>
                            <TextInput
                              placeholder="+1234567890"
                              value={row.phone}
                              onChangeText={(val) => handleRowChange(row.id, 'phone', val)}
                              keyboardType="phone-pad"
                            />
                          </View>

                          {/* Role Selection */}
                          <View className="mb-2.5">
                            <Text className="text-[11px] font-semibold text-muted-foreground mb-1 text-start">Assigned Role *</Text>
                            <DropdownSelect
                              options={roleOptions}
                              value={row.roleName || null}
                              onValueChange={(val) => handleRowChange(row.id, 'roleName', val)}
                              placeholder="-- Select Role --"
                            />
                          </View>

                          {isTenantRole || isStaff ? (
                            <View className="mb-2.5">
                              <Text className="text-[11px] font-semibold text-muted-foreground mb-1 text-start">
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
                                <Text className="text-[10px] text-primary/80 mt-1 text-start">
                                  Configures unit-specific household staff or community-wide access. Automatically synced to Staff Management.
                                </Text>
                              )}
                            </View>
                          ) : (
                            <View className="mb-2.5 p-2.5 bg-muted/20 border border-border/60 rounded-xl">
                              <Text className="text-[11px] text-muted-foreground text-start">
                                Unit Number: <Text className="font-semibold text-foreground">Not Required (Global Role)</Text>
                              </Text>
                            </View>
                          )}

                          </View>
                      );
                    })}

                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={Plus}
                      onPress={handleAddRow}
                      className="mt-1 bg-white border-neutral-300"
                      textClassName="text-black font-bold"
                    >
                      Add Another User Entry
                    </Button>
                  </View>
                )}
              </ScrollView>

              {/* Footer */}
              <View
                style={{ flexDirection: isNarrowPhone ? 'column' : 'row', alignItems: isNarrowPhone ? 'stretch' : 'center' }}
                className="justify-between gap-2 pt-3 border-t border-border mt-3"
              >
                <Text className="text-xs font-semibold text-muted-foreground">
                  Valid: <Text className="font-bold text-foreground">{validCount}</Text> of {rows.length}
                </Text>

                <View className="flex-row items-center justify-end gap-2">
                  <Button variant="outline" size="sm" onPress={onClose} disabled={submitting}>
                    Cancel
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onPress={handleSubmit}
                    loading={submitting}
                    disabled={validCount === 0 || submitting}
                    className="bg-white border-neutral-300"
                    textClassName="text-black font-bold"
                  >
                    {`Send (${validCount}) Invites`}
                  </Button>
                </View>
              </View>
            </>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  </Modal>
);
};

export default BulkInviteModal;
