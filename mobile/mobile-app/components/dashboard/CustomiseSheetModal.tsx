import React, { useState, useEffect, useMemo } from 'react';
import { View, Modal, TouchableOpacity, Pressable, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { KeyboardAvoidingContainer } from '@/components/layout/KeyboardAvoidingContainer';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../ui/text';
import { Icon } from '../ui/icon';
import { Button } from '../ui/button';
import { useTheme } from '../../lib/theme/useTheme';
import { useResponsive } from '../../lib/theme/responsive';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import { GestureDetector, Gesture, GestureHandlerRootView } from 'react-native-gesture-handler';
import { X } from 'lucide-react-native';
import { SearchFilterBar } from '../ui/SearchFilterBar';
import CustomiseAvailableZone from './CustomiseAvailableZone';
import { useAuth } from '../../src/features/auth/hooks/useAuth';
import { isFeatureAllowedForUser, getDefaultQuickActionsForUser } from '../../src/utils/rbac';
import { useTranslation } from '../../src/utils/i18n';
import {
  ALL_AVAILABLE_FEATURES,
  REAL_APP_FEATURES,
  AppFeatureItem,
} from '../../src/features/dashboard/dashboardCatalog';

export { ALL_AVAILABLE_FEATURES, REAL_APP_FEATURES, AppFeatureItem };

const MAX_QUICK_ACTIONS = 7;

interface CustomiseSheetModalProps {
  visible: boolean;
  onClose: () => void;
  activeFeatureIds?: string[];
  availableFeatures?: any[];
  onToggleFeature?: (featureId: string) => void;
  onSave?: (selectedIds: string[]) => void;
}

export const CustomiseSheetModal: React.FC<CustomiseSheetModalProps> = ({
  visible,
  onClose,
  activeFeatureIds,
  availableFeatures,
  onToggleFeature,
  onSave,
}) => {
  // Recomputed on every size change so the sheet stays on-screen after an iPad rotation.
  const { height: windowHeight } = useWindowDimensions();
  const SHEET_HEIGHT = Math.round(windowHeight * 0.85);
  const { user } = useAuth();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { sheetMaxWidth } = useResponsive();
  const insets = useSafeAreaInsets();

  const [searchQuery, setSearchQuery] = useState('');

  const rawAvailableFeaturesForUser = useMemo(() => {
    return (availableFeatures || ALL_AVAILABLE_FEATURES).filter((item: any) =>
      isFeatureAllowedForUser(item, user)
    );
  }, [availableFeatures, user]);

  const availableFeaturesForUser = useMemo(() => {
    if (!searchQuery) return rawAvailableFeaturesForUser;
    const lowerQ = searchQuery.toLowerCase();
    return rawAvailableFeaturesForUser.filter((f) => 
      f.name.toLowerCase().includes(lowerQ) || (f.subtitle && f.subtitle.toLowerCase().includes(lowerQ))
    );
  }, [rawAvailableFeaturesForUser, searchQuery]);

  const defaultRoleQuickActions = useMemo(() => {
    return getDefaultQuickActionsForUser(user).slice(0, MAX_QUICK_ACTIONS);
  }, [user]);

  // Sanitize incoming IDs to ensure only valid current catalog items allowed for this user are retained.
  const sanitizedActiveIds = useMemo(() => {
    if (!activeFeatureIds || activeFeatureIds.length === 0) {
      return defaultRoleQuickActions;
    }
    const valid = activeFeatureIds.filter((id) => {
      const item = ALL_AVAILABLE_FEATURES.find((f) => f.id === id);
      return item && isFeatureAllowedForUser(item, user);
    }).slice(0, MAX_QUICK_ACTIONS);
    return valid.length > 0 ? valid : defaultRoleQuickActions;
  }, [activeFeatureIds, defaultRoleQuickActions, user]);

  const [selectedIds, setSelectedIds] = useState<string[]>(sanitizedActiveIds);
  // Pull down to dismiss sheet transform
  const sheetTranslateY = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setSelectedIds(sanitizedActiveIds);
      sheetTranslateY.value = 0;
    }
  }, [visible, sanitizedActiveIds]);

  const toggleSelect = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds((prev) => prev.filter((item) => item !== id));
    } else if (selectedIds.length < MAX_QUICK_ACTIONS) {
      setSelectedIds((prev) => [...prev, id]);
    }
    if (onToggleFeature) onToggleFeature(id);
  };

  const handleSave = () => {
    if (onSave) onSave(selectedIds.slice(0, MAX_QUICK_ACTIONS));
    onClose();
  };

  const handleClose = () => {
    sheetTranslateY.value = 0;
    onClose();
  };

  // Pan gesture on modal header for pull-down to dismiss
  const headerPanGesture = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .onUpdate((e) => {
          if (e.translationY > 0) {
            sheetTranslateY.value = e.translationY;
          }
        })
        .onEnd((e) => {
          if (e.translationY > 120 || e.velocityY > 600) {
            sheetTranslateY.value = withTiming(SHEET_HEIGHT, { duration: 220 }, (finished) => {
              if (finished) {
                runOnJS(onClose)();
              }
            });
          } else {
            sheetTranslateY.value = withSpring(0, { damping: 18, stiffness: 220 });
          }
        }),
    [onClose]
  );

  const animatedSheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetTranslateY.value }],
  }));

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardAvoidingContainer
          className="flex-1 items-center justify-end"
          style={{ backgroundColor: colors.overlay }}
        >
          {/* Backdrop dismiss touchable */}
          <TouchableOpacity
            accessibilityRole="button"
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={onClose}
            accessibilityLabel={t('close', 'Close')}
          />

          {/* Bottom sheet with guaranteed height; centred at a max width on tablets */}
          <Animated.View
            style={[
              { height: SHEET_HEIGHT, maxWidth: sheetMaxWidth },
              animatedSheetStyle,
            ]}
            className="w-full flex-col overflow-hidden rounded-t-3xl bg-popover shadow-2xl"
          >
            {/* Keep the drag gesture on the handle only, so the close control remains tappable. */}
            <View className="bg-popover">
              <GestureDetector gesture={headerPanGesture}>
                <View className="items-center pb-1 pt-3">
                  <View className="h-1.5 w-10 rounded-full bg-border" />
                </View>
              </GestureDetector>

              <View className="gap-3 px-screen pb-3 pt-2">
                <View className="flex-row items-center justify-between gap-3">
                  <Text
                    accessibilityRole="header"
                    numberOfLines={2}
                    className="min-w-0 flex-1 text-xl font-bold tracking-tight text-foreground"
                  >
                    {t('customise_quick_actions', 'Customise Quick Actions')}
                  </Text>
                  <Pressable
                    onPress={handleClose}
                    className="h-touch w-touch shrink-0 items-center justify-center rounded-full bg-muted active:opacity-70"
                    accessibilityRole="button"
                    accessibilityLabel={t('close', 'Close')}
                    hitSlop={8}
                  >
                    <Icon as={X} size={18} className="text-foreground" />
                  </Pressable>
                </View>

                {/* Search Bar inside Customise Modal */}
                <SearchFilterBar
                  searchValue={searchQuery}
                  onSearchChange={setSearchQuery}
                  searchPlaceholder={t('search_features', 'Search actions...')}
                  className="px-0 py-0"
                />
              </View>
              <View className="h-px bg-border" />
            </View>

            {/* One grid: starred tiles are selected Quick Actions; all other actions remain selectable here. */}
            <ScrollView
              style={{ flex: 1, backgroundColor: colors.background }}
              contentContainerStyle={{ paddingBottom: 16 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
              <CustomiseAvailableZone
                features={availableFeaturesForUser}
                selectedIds={selectedIds}
                onToggleSelect={toggleSelect}
              />
            </ScrollView>

            <View
              className="flex-row gap-3 border-t border-border bg-popover px-screen pt-3"
              style={{ paddingBottom: Math.max(insets.bottom, 12) }}
            >
              <Button
                variant="outline"
                onPress={() => setSelectedIds(defaultRoleQuickActions)}
                className="flex-1"
                accessibilityLabel={t('reset', 'Reset')}
              >
                {t('reset', 'Reset')}
              </Button>
              <Button onPress={handleSave} className="flex-1" accessibilityLabel={t('save', 'Save')}>
                {t('save', 'Save')}
              </Button>
            </View>
          </Animated.View>
        </KeyboardAvoidingContainer>
      </GestureHandlerRootView>
    </Modal>
  );
};

export default CustomiseSheetModal;
