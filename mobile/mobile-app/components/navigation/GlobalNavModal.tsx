import React, { useState } from 'react';
import { View, Modal, ScrollView } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from '@/src/utils/safeRouter';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { SearchBar } from '@/components/forms/SearchBar';
import { useTranslation } from '@/src/utils/i18n';
import { AdaptiveGrid } from '@/components/ds/AdaptiveGrid';
import { OverlayHeader, SectionOverline, SheetSurface } from './SwitcherPrimitives';
import { enter, EnterView, PressableScale } from '../../lib/theme/motion';
import {
  Compass,
  Wrench,
  Building2,
  Receipt,
  ShieldCheck,
  Calendar,
  Search,
  PlusCircle,
  Users,
  Wallet,
  QrCode,
  Sliders,
  Home,
  Settings,
  Sparkles,
  Megaphone,
  AlertCircle,
  ClipboardCheck,
  LineChart,
  WalletCards,
} from 'lucide-react-native';

import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';

export interface GlobalNavItem {
  id: string;
  labelKey: string;
  defaultLabel: string;
  route: string;
  icon: any;
  /** Legacy per-item tint. Icons now share the brand accent. */
  color?: string;
  permission?: string;
}

export interface GlobalNavCategory {
  titleKey: string;
  defaultTitle: string;
  items: GlobalNavItem[];
}

interface GlobalNavModalProps {
  visible: boolean;
  onClose: () => void;
}

export const GlobalNavModal: React.FC<GlobalNavModalProps> = ({ visible, onClose }) => {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const rawCategories: GlobalNavCategory[] = [
    {
      titleKey: 'nav_dashboard_overview',
      defaultTitle: 'DASHBOARD & OVERVIEW',
      items: [
        { id: 'dash-main', labelKey: 'home', defaultLabel: 'Home Dashboard', route: '/(resident)/dashboard', icon: Home },
        { id: 'dash-comp', labelKey: 'complaints_dashboard', defaultLabel: 'Complaints Dashboard', route: '/(resident)/complaints/dashboard', icon: Wrench },
      ],
    },
    {
      titleKey: 'nav_community_directory',
      defaultTitle: 'COMMUNITY & DIRECTORY',
      items: [
        { id: 'cd-engagement', labelKey: 'community_engagement', defaultLabel: 'Community Engagement', route: '/(resident)/community-engagement', icon: Megaphone, permission: 'notices:polls' },
        { id: 'cd-directory', labelKey: 'community_directory', defaultLabel: 'Community Directory', route: '/(resident)/directory/index', icon: Users, permission: 'directory:read' },
        { id: 'cd-notes', labelKey: 'all_community_notes', defaultLabel: 'All Community Notes', route: '/(resident)/notes/index', icon: Sparkles, permission: 'directory:notes' },
      ],
    },
    {
      titleKey: 'nav_complaints_maintenance',
      defaultTitle: 'COMPLAINTS & MAINTENANCE',
      items: [
        { id: 'c-raise', labelKey: 'feature_complaints_raise_ticket_name', defaultLabel: 'Raise Ticket', route: '/(resident)/complaints/raise-ticket', icon: PlusCircle },
        { id: 'c-my', labelKey: 'feature_complaints_track_requests_name', defaultLabel: 'Track My Tickets', route: '/(resident)/complaints/my-tickets', icon: Search },
        { id: 'c-manage', labelKey: 'feature_complaints_complaint_management_name', defaultLabel: 'Management Board', route: '/(resident)/complaints/manage', icon: Sliders },
        { id: 'c-staff', labelKey: 'feature_complaints_staff_name', defaultLabel: 'Staff Directory', route: '/(resident)/complaints/staff', icon: Users },
        { id: 'c-issues', labelKey: 'issue_reports', defaultLabel: 'App Issue Reports', route: '/(resident)/complaints/issue-reports', icon: AlertCircle },
      ],
    },
    {
      titleKey: 'nav_amenities_bookings',
      defaultTitle: 'AMENITIES & BOOKINGS',
      items: [
        { id: 'a-discover', labelKey: 'feature_amenities_discover_name', defaultLabel: 'Discover Amenities', route: '/(resident)/amenities/discover', icon: Building2, permission: 'amenities:discover' },
        { id: 'a-bookings', labelKey: 'feature_amenities_my_booking_name', defaultLabel: 'My Booking Passes', route: '/(resident)/amenities/my-bookings', icon: Calendar, permission: 'amenities:my_booking' },
        { id: 'a-scanner', labelKey: 'feature_amenities_scanner_name', defaultLabel: 'QR Scanner', route: '/(resident)/amenities/scanner', icon: QrCode, permission: 'amenities:scanner' },
        { id: 'a-settings', labelKey: 'feature_amenities_settings_name', defaultLabel: 'Amenity Settings', route: '/(resident)/amenities/settings', icon: Settings, permission: 'amenities:settings' },
        { id: 'a-dashboard', labelKey: 'feature_amenities_dashboard_name', defaultLabel: 'Amenity Dashboard', route: '/(resident)/amenities/dashboard', icon: Sliders, permission: 'amenities:dashboard' },
        { id: 'a-queue', labelKey: 'feature_amenities_admin_bookings_name', defaultLabel: 'Booking Queue', route: '/(resident)/amenities/admin-bookings', icon: ClipboardCheck, permission: 'amenities:admin_calander' },
        { id: 'a-calendar', labelKey: 'feature_amenities_admin_calendar_name', defaultLabel: 'Admin Calendar', route: '/(resident)/amenities/admin-calendar', icon: Calendar, permission: 'amenities:admin_calander' },
        { id: 'a-master', labelKey: 'feature_amenities_master_name', defaultLabel: 'Amenity Master', route: '/(resident)/amenities/admin-master', icon: Sliders, permission: 'amenities:amenities' },
        { id: 'a-maintenance', labelKey: 'feature_amenities_maintenance_name', defaultLabel: 'Maintenance Scheduler', route: '/(resident)/amenities/maintenance', icon: Wrench, permission: 'amenities:maintenance' },
        { id: 'a-ledgers', labelKey: 'feature_amenities_ledgers_name', defaultLabel: 'Amenity Ledgers', route: '/(resident)/amenities/ledgers', icon: Receipt, permission: 'amenities:ledgers' },
      ],
    },
    {
      titleKey: 'nav_digital_wallet',
      defaultTitle: 'DIGITAL WALLET & LEDGER',
      items: [
        { id: 'billing_wallet', labelKey: 'feature_billing_wallet_name', defaultLabel: 'Digital Wallet', route: '/(resident)/billing/wallet', icon: Wallet, permission: 'billing:action_center' },
        { id: 'financial_history', labelKey: 'financial_history', defaultLabel: 'Financial History', route: '/(resident)/billing/history', icon: Receipt, permission: 'billing:action_center' },
      ],
    },
    {
      titleKey: 'nav_billing_invoices',
      defaultTitle: 'BILLING & INVOICES',
      items: [
        { id: 'b-main', labelKey: 'feature_billing_dashboard_name', defaultLabel: 'Billing Center', route: '/(resident)/billing', icon: Receipt, permission: 'billing:billing_hub' },
        { id: 'b-dues', labelKey: 'feature_billing_my_dues_name', defaultLabel: 'My Outstanding Dues', route: '/(resident)/billing/my-dues', icon: Receipt },
        { id: 'community_finance', labelKey: 'community_finance', defaultLabel: 'Community Finance', route: '/(resident)/admin/billing/community-finance', icon: LineChart, permission: 'billing:dashboard' },
      ],
    },
    {
      titleKey: 'nav_visitors_security',
      defaultTitle: 'VISITORS & SECURITY',
      items: [
        { id: 'v-main', labelKey: 'feature_visitor_resident_passes_name', defaultLabel: 'Visitor Pass Hub', route: '/(resident)/visitor', icon: ShieldCheck, permission: 'visitor:resident' },
        { id: 'v-gate-console', labelKey: 'feature_visitor_gate_console_name', defaultLabel: 'Gate Console', route: '/(resident)/visitor/gate-console', icon: QrCode, permission: 'visitor:gate_console' },
      ],
    },
    {
      titleKey: 'nav_preferences_settings',
      defaultTitle: 'PREFERENCES & SETTINGS',
      items: [
        { id: 's-app', labelKey: 'app_settings', defaultLabel: 'App Settings', route: '/(resident)/settings', icon: Settings },
        { id: 's-workspace', labelKey: 'feature_admin_workspace_settings_name', defaultLabel: 'Workspace Settings', route: '/(resident)/admin/workspace-settings', icon: Sliders },
      ],
    },
  ];

  const handleNavigate = (route: string) => {
    onClose();
    try {
      router.navigate(route as any);
    } catch {
      router.replace(route as any);
    }
  };

  const { user } = useAuth();

  const filteredCategories = rawCategories
    .map((cat) => {
      const localizedTitle = t(cat.titleKey, cat.defaultTitle);
      const localizedItems = cat.items
        .filter((item) => {
          if (!item.permission) return true;
          return user ? isFeatureAllowedForUser({ id: item.id, permission: item.permission }, user) : true;
        })
        .map((item) => ({
          ...item,
          label: t(item.labelKey, item.defaultLabel),
        }))
        .filter((item) => item.label.toLowerCase().includes(searchQuery.toLowerCase().trim()));

      return {
        title: localizedTitle,
        items: localizedItems,
      };
    })
    .filter((cat) => cat.items.length > 0);

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <SheetSurface className="h-[85%] gap-3 px-screen">
        {/* Header Bar */}
        <OverlayHeader
          icon={Compass}
          title={t('global_navigation', 'Global Easy Navigation')}
          subtitle={t('jump_to_feature', 'Jump to any module or feature instantly')}
          onClose={onClose}
          closeLabel={t('close', 'Close')}
        />

        {/* Search Filter Bar */}
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={t('search_placeholder', 'Search features, tools & services...')}
        />

        {/* Categorized Navigation List */}
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 24 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {filteredCategories.length > 0 ? (
            filteredCategories.map((category, catIdx) => (
              <EnterView key={catIdx} index={catIdx} className="mb-4 gap-3 rounded-3xl bg-card border border-border/60 p-4 shadow-sm">
                <SectionOverline>{category.title}</SectionOverline>

                <AdaptiveGrid columns={{ compact: 3, phone: 4, tablet: 5, tabletLandscape: 5 }} gap={8}>
                  {category.items.map((item, itemIdx) => (
                    <Animated.View key={item.id} entering={enter.pop(Math.min(itemIdx, 8))}>
                      <PressableScale
                        onPress={() => handleNavigate(item.route)}
                        scaleTo={0.9}
                        accessibilityRole="button"
                        accessibilityLabel={item.label}
                      >
                        <View className="items-center gap-2 py-1">
                          <View className="h-14 w-14 items-center justify-center rounded-full bg-primary/10">
                            <Icon as={item.icon} size={24} className="text-primary" />
                          </View>
                          <Text
                            className="min-h-[2.25rem] w-full text-center text-xs font-semibold text-foreground"
                            numberOfLines={2}
                            adjustsFontSizeToFit
                            minimumFontScale={0.85}
                          >
                            {item.label}
                          </Text>
                        </View>
                      </PressableScale>
                    </Animated.View>
                  ))}
                </AdaptiveGrid>
              </EnterView>
            ))
          ) : (
            <View className="mt-4 items-center justify-center rounded-3xl bg-card border border-border/60 p-8 shadow-sm">
              <Text className="text-center text-xs font-semibold text-muted-foreground">
                {t('no_matching_feature', 'No matching feature found for')} "{searchQuery}"
              </Text>
            </View>
          )}
        </ScrollView>
      </SheetSurface>
    </Modal>
  );
};

export default GlobalNavModal;
