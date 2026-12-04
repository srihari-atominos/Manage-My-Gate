import React from 'react';
import { View } from 'react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { PaginatedList } from '@/components/ui/PaginatedList';
import { DirectorySearch } from '../components/DirectorySearch';
import { DirectoryCategoryTabs } from '../components/DirectoryCategoryTabs';
import { DirectoryContactCard } from '../components/DirectoryContactCard';
import { DirectoryBannerCard } from '../components/DirectoryBannerCard';
import { useDirectory } from '../hooks/useDirectory';
import { useDirectorySocket } from '../hooks/useDirectorySocket';
import { useTranslation } from '@/src/utils/i18n';
import { DirectoryMember } from '../types/directoryTypes';
import { EnterView, useResponsive } from '@/lib/theme';

export function DirectoryScreen() {
  const { t } = useTranslation();
  const { isTablet, gutter } = useResponsive();

  // Real-time Socket Event Listener for messaging
  useDirectorySocket();

  const {
    members,
    pagination,
    searchQuery,
    setSearchQuery,
    activeTab,
    setActiveTab,
    loading,
    refreshing,
    error,
    onRefresh,
    onLoadMore,
    onCall,
  } = useDirectory();

  const renderHeader = (
    <View className="gap-3 pb-3">
      {/* Resident Directory High-Resolution Feature Banner */}
      <EnterView index={0}>
        <DirectoryBannerCard showQuickPills={false} />
      </EnterView>

      {/* Search Bar */}
      <EnterView index={1}>
        <DirectorySearch
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={t('search_residents', 'Search by name, unit, phone, or role...')}
        />
      </EnterView>

      {/* Category Tabs */}
      <EnterView index={2}>
        <DirectoryCategoryTabs activeTab={activeTab} onTabChange={setActiveTab} />
      </EnterView>
    </View>
  );

  return (
    <ScreenShell
      title={t('community_directory', 'Community Directory')}
      subtitle={t('nav_community_directory_sub', 'Find and contact residents, security & community staff')}
      iconName="Users"
      showBackButton={true}
      error={error && members.length === 0 ? error : null}
      onRetry={onRefresh}
    >
      <View className="flex-1 bg-background">
        <PaginatedList<DirectoryMember>
          data={members}
          renderItem={(member) => (
            <DirectoryContactCard
              key={member.id || member.userId}
              member={member}
              onCall={onCall}
            />
          )}
          keyExtractor={(member) => member.id || member.userId}
          pagination={pagination}
          loading={loading}
          refreshing={refreshing}
          onRefresh={onRefresh}
          onLoadMore={onLoadMore}
          ListHeaderComponent={renderHeader}
          emptyIcon="Users"
          emptyTitle={t('no_members_found', 'No Directory Members Found')}
          emptySubtitle={t('no_members_sub', 'No community records match your current search or filter.')}
          contentContainerClassName="pt-3 pb-28"
          contentContainerStyle={{
            paddingHorizontal: gutter,
            width: '100%',
            maxWidth: isTablet ? 720 + gutter * 2 : undefined,
            alignSelf: 'center',
          }}
        />
      </View>
    </ScreenShell>
  );
}

export default DirectoryScreen;

