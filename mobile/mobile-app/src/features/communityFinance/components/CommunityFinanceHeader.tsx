import React from 'react';
import { View, Image, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { ArrowUpRight, ShieldCheck } from 'lucide-react-native';

interface CommunityFinanceHeaderProps {
  onPressTransactions?: () => void;
  runwayMonths?: number;
}

/** A deliberately quiet, institutional header for the community's financial record. */
export const CommunityFinanceHeader: React.FC<CommunityFinanceHeaderProps> = ({ onPressTransactions, runwayMonths = 0 }) => (
  <View className="mb-6 overflow-hidden rounded-3xl bg-navy shadow-sm">
    <View className="h-40 w-full">
      <Image
        source={require('../../../../assets/images/banners/community_finance_header.png')}
        className="h-full w-full opacity-30"
        resizeMode="cover"
        accessibilityLabel="Community architecture"
      />
      <View className="absolute inset-0 bg-navy/70" />
      <View className="absolute inset-0 justify-between p-4">
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-row items-center gap-2 self-start rounded-full bg-navy-foreground/10 px-2.5 py-1">
            <View className="size-1.5 rounded-full bg-primary" />
            <Text className="text-micro font-bold uppercase tracking-widest text-navy-foreground">
              Community treasury
            </Text>
          </View>
          {runwayMonths > 0 && (
            <View className="flex-row items-center gap-1.5">
              <Icon as={ShieldCheck} size={14} className="text-navy-foreground/80" />
              <Text className="text-2xs font-semibold text-navy-foreground/80">{runwayMonths} months cover</Text>
            </View>
          )}
        </View>
        <View className="flex-row items-end justify-between gap-3">
          <View className="min-w-0 flex-1">
            <Text accessibilityRole="header" className="text-xl font-bold tracking-tight text-navy-foreground">
              Financial position
            </Text>
            <Text className="mt-1 text-2xs font-medium text-navy-foreground/70">
              A clear view of collections, spending and reserve health.
            </Text>
          </View>
          {onPressTransactions && (
            <Pressable
              onPress={onPressTransactions}
              accessibilityRole="button"
              accessibilityLabel="Open financial ledger"
              className="min-h-touch flex-row items-center gap-1.5 rounded-full border border-navy-foreground/25 bg-navy-foreground/10 px-3.5 active:opacity-80">
              <Text className="text-xs font-bold text-navy-foreground">Ledger</Text>
              <Icon as={ArrowUpRight} size={14} className="text-navy-foreground" />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  </View>
);

export default CommunityFinanceHeader;
