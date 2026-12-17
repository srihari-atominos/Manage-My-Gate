import React, { useState, useMemo } from 'react';
import { View, FlatList, RefreshControl, ScrollView, TouchableOpacity } from 'react-native';
import { ChevronLeft, ChevronRight, Landmark } from 'lucide-react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { EmptyState } from '@/components/feedback/EmptyState';
import { SkeletonLoader } from '@/components/feedback/SkeletonLoader';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { enter, EnterView, sizes, useResponsive, useTheme } from '@/lib/theme';
import Animated from 'react-native-reanimated';
import useIntegrationHub from '../hooks/useIntegrationHub';
import ProviderCard from '../components/ProviderCard';
import ConnectionCard from '../components/ConnectionCard';
import ConnectModal from '../components/ConnectModal';
import BankDetailsModal from '../components/BankDetailsModal';
import EditConnectionModal from '../components/EditConnectionModal';
import ConnectionDetailsModal from '../components/ConnectionDetailsModal';
import { useBottomNavScroll } from '@/components/navigation/BottomNavScrollContext';

export const IntegrationHubScreen: React.FC = () => {
  const { scrollHandlerProps } = useBottomNavScroll();
  const {
    catalog = [],
    connections = [],
    selectedProvider = 'all',
    isLoading = false,
    isSubmitting = false,
    error = null,
    pagination = { currentPage: 1, totalPages: 1, totalRecords: 0, rowsPerPage: 10 },
    connectModalVisible = false,
    bankModalVisible = false,
    editModalVisible = false,
    detailsModalVisible = false,
    deleteModalVisible = false,
    selectedConnection = null,
    targetConnection = null,
    selectedCatalogItem = null,
    setSelectedCatalogItem,
    handleSelectProvider,
    handleRefresh,
    handlePageChange,
    openConnectModal,
    closeConnectModal,
    handleConnectSubmit,
    openBankModal,
    closeBankModal,
    handleBankDetailsSubmit,
    openEditModal,
    closeEditModal,
    handleUpdateSubmit,
    handleTestConnection,
    testingId,
    openDetailsModal,
    closeDetailsModal,
    promptDelete,
    closeDeleteModal,
    confirmDelete,
  } = useIntegrationHub();

  const [searchQuery, setSearchQuery] = useState('');
  const { colors } = useTheme();
  const { gutter, gridGap, columns } = useResponsive();
  const listColumns = columns({ phone: 1, tablet: 2, tabletLandscape: 3 });

  // Dynamic filter chips
  const filterChips = useMemo(() => {
    const base = [{ id: 'all', label: 'All Connections', count: connections.length }];
    catalog.forEach((cat) => {
      const count = connections.filter((c) => c.provider === cat.id).length;
      if (count > 0 || selectedProvider === cat.id) base.push({ id: cat.id, label: cat.name, count });
    });
    return base;
  }, [catalog, connections, selectedProvider]);

  // Filter connections
  const filteredConnections = useMemo(() => {
    let result = connections || [];
    if (selectedProvider && selectedProvider !== 'all') {
      result = result.filter((c) => c.provider === selectedProvider);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (c) =>
          c.accountLabel?.toLowerCase().includes(q) ||
          c.provider?.toLowerCase().includes(q) ||
          c.id?.toLowerCase().includes(q)
      );
    }
    return result;
  }, [connections, selectedProvider, searchQuery]);

  const currentPage = pagination.currentPage || 1;
  const totalPages = pagination.totalPages || 1;
  const totalRecords = filteredConnections.length;

  // Pagination Footer
  const renderPaginationFooter = () => {
    if (totalRecords === 0 || totalPages <= 1) return null;
    return (
      <View className="mt-3 flex-row items-center justify-between gap-2">
        <Button
          variant="outline"
          size="sm"
          leftIcon={ChevronLeft}
          onPress={() => { if (currentPage > 1) handlePageChange(currentPage - 1); }}
          disabled={currentPage <= 1 || isLoading}
          accessibilityLabel="Previous page"
        >
          Prev
        </Button>

        <Text className="min-w-0 flex-1 text-center text-xs font-semibold text-muted-foreground" numberOfLines={1}>
          Page {currentPage} of {totalPages}
        </Text>

        <Button
          variant="outline"
          size="sm"
          rightIcon={ChevronRight}
          onPress={() => { if (currentPage < totalPages) handlePageChange(currentPage + 1); }}
          disabled={currentPage >= totalPages || isLoading}
          accessibilityLabel="Next page"
        >
          Next
        </Button>
      </View>
    );
  };

  return (
    <ScreenShell
      title="Integration Hub"
      subtitle="APIs & Payment Gateways"
      iconName="Layers"
      domainName="Administration & Security"
      sharedSlice="integrationHubSlice.ts"
      loading={false}
      error={error}
      onRetry={handleRefresh}
      headerRight={
        <TouchableOpacity
          onPress={openBankModal}
          activeOpacity={0.8}
          hitSlop={6}
          className="min-h-[2.25rem] flex-row items-center gap-2 rounded-full bg-secondary px-4"
          accessibilityRole="button"
          accessibilityLabel="Banking Vault"
        >
          <Icon as={Landmark} size={16} className="text-secondary-foreground" />
          <Text className="text-xs font-semibold text-secondary-foreground">Vault</Text>
        </TouchableOpacity>
      }
    >
      <View className="flex-1 bg-background">
        {/* Search & Filter Bar */}
        <SearchFilterBar
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search connections by name or provider..."
        />

        {/* Filter Chips */}
        <View className="py-2">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: gutter }}
          >
            <View className="flex-row items-center gap-2">
              {filterChips.map((chip, chipIndex) => {
                const isActive = selectedProvider === chip.id;
                return (
                  <EnterView key={chip.id} variant="pop" index={Math.min(chipIndex, 8)}>
                    <TouchableOpacity
                      onPress={() => handleSelectProvider(chip.id)}
                      activeOpacity={0.8}
                      hitSlop={{ top: 4, bottom: 4 }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isActive }}
                      className={`min-h-9 flex-row items-center gap-2 rounded-full px-4 shadow-xs ${
                        isActive
                          ? 'bg-primary'
                          : 'bg-card'
                      }`}
                    >
                      <Text className={`text-xs font-semibold ${isActive ? 'text-primary-foreground' : 'text-muted-foreground'}`}>
                        {chip.label}
                      </Text>
                      <View className={`rounded-full px-2 py-0.5 ${isActive ? 'bg-primary-foreground/10' : 'bg-muted'}`}>
                        <Text className={`text-2xs font-bold ${isActive ? 'text-primary-foreground' : 'text-muted-foreground'}`}>
                          {chip.count}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  </EnterView>
                );
              })}
            </View>
          </ScrollView>
        </View>

        {/* Provider Catalog Horizontal Carousel */}
        {catalog.length > 0 && (
          <EnterView index={1} className="pb-4 pt-2" style={{ paddingHorizontal: gutter }}>
            <View className="rounded-3xl bg-secondary py-4 shadow-sm">
              <View className="mb-3 flex-row items-center justify-between px-4">
                <Text className="text-lg font-bold tracking-tight text-foreground text-start">
                  Available Providers
                </Text>
                <View className="rounded-full bg-card px-3 py-1">
                  <Text className="text-2xs font-bold text-muted-foreground">
                    {catalog.length} Available
                  </Text>
                </View>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 4 }}
              >
                <View className="flex-row items-stretch">
                  {catalog.map((item, providerIndex) => {
                    const activeCount = connections.filter((c) => c.provider === item.id).length;
                    return (
                      <EnterView key={item.id} variant="pop" index={Math.min(providerIndex, 8)}>
                        <ProviderCard
                          provider={item}
                          activeCount={activeCount}
                          onConnect={openConnectModal}
                        />
                      </EnterView>
                    );
                  })}
                </View>
              </ScrollView>
            </View>
          </EnterView>
        )}

        {/* List Content */}
        {isLoading && filteredConnections.length === 0 ? (
          <View className="py-3" style={{ paddingHorizontal: gutter }}>
            <SkeletonLoader count={4} variant="card" />
          </View>
        ) : filteredConnections.length === 0 ? (
          <View className="py-6" style={{ paddingHorizontal: gutter }}>
            <EmptyState
              title={searchQuery ? 'No Matching Connections' : 'No Connections Configured'}
              description={
                searchQuery
                  ? `No connections found matching "${searchQuery}".`
                  : 'No integrations configured yet. Tap the button below to connect your first provider.'
              }
              actionLabel="Connect Provider"
              onAction={() => openConnectModal()}
            />
          </View>
        ) : (
          <FlatList
          {...scrollHandlerProps}
            key={`connections-${listColumns}`}
            numColumns={listColumns}
            columnWrapperStyle={listColumns > 1 ? { gap: gridGap } : undefined}
            data={filteredConnections}
            keyExtractor={(item) => item.id || String(Math.random())}
            ListHeaderComponent={
              <View className="flex-row items-center justify-between pb-3 pt-1">
                <Text className="text-base font-bold tracking-tight text-foreground">
                  Configured Connections
                </Text>
                <Text className="text-2xs font-semibold text-muted-foreground">
                  {filteredConnections.length} Active
                </Text>
              </View>
            }
            renderItem={({ item, index }) => (
              <Animated.View
                entering={index <= 8 ? enter.rise(index) : undefined}
                style={listColumns > 1 ? { flex: 1, maxWidth: `${100 / listColumns}%` } : undefined}
              >
                <ConnectionCard
                  connection={item}
                  onPress={openDetailsModal}
                  onEdit={openEditModal}
                  onDisconnect={promptDelete}
                />
              </Animated.View>
            )}
            contentContainerStyle={{
              paddingHorizontal: gutter,
              paddingTop: 4,
              paddingBottom: sizes.bottomNavClearance,
            }}
            ListFooterComponent={renderPaginationFooter}
            refreshControl={
              <RefreshControl
                refreshing={isLoading}
                onRefresh={handleRefresh}
                colors={[colors.primary]}
                tintColor={colors.primary}
              />
            }
            keyboardShouldPersistTaps="handled"
          />
        )}
      </View>

      {/* Connect Sheet Modal */}
      <ConnectModal
        visible={connectModalVisible}
        catalog={catalog}
        selectedCatalogItem={selectedCatalogItem}
        onSelectCatalogItem={setSelectedCatalogItem}
        onClose={closeConnectModal}
        onSubmit={handleConnectSubmit}
        isSubmitting={isSubmitting}
        error={error}
      />

      {/* Banking Vault Details Modal */}
      <BankDetailsModal
        visible={bankModalVisible}
        onClose={closeBankModal}
        onSubmit={handleBankDetailsSubmit}
        isSubmitting={isSubmitting}
        error={error}
      />

      {/* Edit Connection Modal (label and keys) */}
      <EditConnectionModal
        visible={editModalVisible}
        onClose={closeEditModal}
        connection={selectedConnection}
        catalog={catalog}
        onSubmit={handleUpdateSubmit}
        isSubmitting={isSubmitting}
        error={error}
      />

      {/* Connection Details Modal */}
      <ConnectionDetailsModal
        visible={detailsModalVisible}
        onClose={closeDetailsModal}
        connection={selectedConnection}
        onEdit={openEditModal}
        onDisconnect={promptDelete}
        onTest={handleTestConnection}
        isTesting={testingId === selectedConnection?.id}
      />

      {/* Disconnect Confirmation Modal (stays open with the reason if the server refuses) */}
      <ConfirmationModal
        visible={deleteModalVisible}
        title="Disconnect Integration"
        message={`Are you sure you want to disconnect ${targetConnection?.accountLabel || 'this integration'}? Active role bindings using this connection will stop functioning.`}
        confirmLabel="Disconnect"
        cancelLabel="Cancel"
        variant="danger"
        loading={isLoading}
        onConfirm={confirmDelete}
        onCancel={closeDeleteModal}
      />

    </ScreenShell>
  );
};

export default IntegrationHubScreen;
