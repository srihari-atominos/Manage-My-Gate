import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { TabBar } from '@/components/ui/TabBar';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { WorkspaceModulesForm } from '@/src/features/workspace/components/WorkspaceModulesForm';
import { WorkspaceSettingsForm } from '@/src/features/workspace/components/WorkspaceSettingsForm';
import { useTranslation } from '@/src/utils/i18n';
import { EnterView } from '@/lib/theme';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export default function WorkspaceSettingsScreen() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('modules');

  const tabs = [
    { key: 'modules', label: 'Modules' },
    { key: 'settings', label: 'Settings' },
  ];

  return (
    <ScreenShell 
      title={t('feature_admin_workspace_settings_name', 'Workspace Settings')}
      scrollable={false}
    >
      <View className="bg-background pt-2 pb-1">
        <TabBar 
          tabs={tabs} 
          activeTab={activeTab} 
          onTabChange={setActiveTab} 
          variant="underline"
        />
      </View>
      <ScrollView {...screenScrollProps}
        className="flex-1"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingTop: 16, paddingBottom: 60 }}
      >
        <ResponsiveContainer size={activeTab === 'modules' ? 'reading' : 'form'}>
          <EnterView key={activeTab} index={0}>
            {activeTab === 'modules' ? <WorkspaceModulesForm /> : <WorkspaceSettingsForm />}
          </EnterView>
        </ResponsiveContainer>
      </ScrollView>
    </ScreenShell>
  );
}
