import { Icon } from '@/components/ui/icon';
import React, { useState } from 'react';
import { getImageUrl } from '@/src/utils/imageUrl';
import { View, Modal, Pressable, ScrollView, Image, Alert, Linking } from 'react-native';
import { KeyboardAvoidingContainer } from '@/components/layout/KeyboardAvoidingContainer';
import { X, Users, User as UserIcon, MessageCircle, Send, MessageSquare } from 'lucide-react-native';
import { CallButton } from '@/components/ui/CallButton';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { Button } from '@/components/ui/button';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SheetGrabHandle } from '@/components/ui/SheetGrabHandle';
import { useDirectory } from '@/src/features/directory/hooks/useDirectory';
import { directoryMessagingApi } from '@/src/features/directory/services/directoryMessagingApi';
import { DirectoryMember } from '@/src/features/directory/types/directoryTypes';
import { useTheme } from '@/lib/theme/useTheme';
import { contentWidth } from '@/lib/theme/tokens';

export interface ResidentDirectoryModalProps {
  visible: boolean;
  onClose: () => void;
}

export interface ResidentProfileItem {
  id: string;
  userId?: string;
  name: string;
  villa: string;
  role: string;
  phone: string;
  avatar?: string;
  activePulse?: any;
  interests: Array<{ name: string; emoji: string }>;
}

const SAMPLE_NEIGHBORS: ResidentProfileItem[] = [
  {
    id: 'n1',
    name: 'Arun Kumar',
    villa: 'Villa 104',
    role: 'Resident',
    phone: '+919876543210',
    interests: [
      { name: 'Badminton', emoji: '🏸' },
      { name: 'Coffee & Chat', emoji: '☕' },
      { name: 'Fitness', emoji: '🏋️' },
    ],
  },
  {
    id: 'n2',
    name: 'Priya Sharma',
    villa: 'Block B - 202',
    role: 'Resident',
    phone: '+919876543211',
    interests: [
      { name: 'Coffee & Chat', emoji: '☕' },
      { name: 'Book Club', emoji: '📚' },
      { name: 'Gardening', emoji: '🌱' },
    ],
  },
  {
    id: 'n3',
    name: 'Karthik Raja',
    villa: 'Villa 210',
    role: 'Resident',
    phone: '+919876543212',
    interests: [
      { name: 'Walking / Jogging', emoji: '🚶' },
      { name: 'Pet Care', emoji: '🐶' },
      { name: 'Gaming', emoji: '🎮' },
    ],
  },
  {
    id: 'n4',
    name: 'Meena Reddy',
    villa: 'Villa 305',
    role: 'Resident',
    phone: '+919876543213',
    interests: [
      { name: 'Gardening', emoji: '🌱' },
      { name: 'Cooking', emoji: '🍳' },
      { name: 'Music', emoji: '🎵' },
    ],
  },
];

export const ResidentDirectoryModal = ({
  visible,
  onClose,
}: ResidentDirectoryModalProps) => {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { members, searchQuery, setSearchQuery, activeTab, setActiveTab } = useDirectory();
  const [connectNeighbor, setConnectNeighbor] = useState<ResidentProfileItem | null>(null);
  const [messageText, setMessageText] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);

  const neighborList: ResidentProfileItem[] = (members || []).map((member: DirectoryMember) => ({
    id: member.id || member.userId,
    userId: member.userId || member.id,
    name: member.name || 'Resident',
    villa: member.unitNumber || 'Villa',
    role: member.role || 'Resident',
    phone: member.phone || '',
    avatar: member.avatarUrl || undefined,
    interests: (member.interests || []).map((i: string) => ({ name: i, emoji: '✨' })),
  }));

  const filteredNeighbors = neighborList.filter((item) => {
    if (activeTab === 'interests' && item.interests.length === 0) return false;
    if (searchQuery && searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchName = item.name.toLowerCase().includes(q);
      const matchVilla = item.villa.toLowerCase().includes(q);
      const matchInterest = item.interests.some((i) => i.name.toLowerCase().includes(q));
      return matchName || matchVilla || matchInterest;
    }
    return true;
  });

  const handleOpenWhatsApp = () => {
    if (!connectNeighbor) return;
    const cleanPhone = connectNeighbor.phone.replace(/[^0-9]/g, '');
    const msg = messageText.trim() || `Hi ${connectNeighbor.name}, saw your status on Community Pulse!`;
    const nativeUrl = `whatsapp://send?phone=${cleanPhone}&text=${encodeURIComponent(msg)}`;
    const webUrl = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(msg)}`;
    Linking.openURL(nativeUrl).catch(() => {
      Linking.openURL(webUrl).catch(() => {
        Alert.alert('WhatsApp', `Opening WhatsApp for ${connectNeighbor.name}…`);
      });
    });
  };

  const handleMakeCall = () => {
    if (!connectNeighbor?.phone) return;
    const cleanPhone = connectNeighbor.phone.replace(/[^0-9+]/g, '');
    if (!cleanPhone) return;
    Linking.openURL(`tel:${cleanPhone}`).catch(() => {
      Alert.alert('Phone Call', `Dialing ${connectNeighbor.name} at ${cleanPhone}`);
    });
  };

  const handleSendMessage = async () => {
    if (!connectNeighbor || sendingMessage) return;
    const receiverId = connectNeighbor.userId || connectNeighbor.id;
    if (!receiverId) {
      Alert.alert('Error', 'Unable to identify recipient.');
      return;
    }
    const finalMsg = messageText.trim() || 'Hi! I saw your status on Community Pulse.';
    setSendingMessage(true);
    try {
      await directoryMessagingApi.sendMessage({
        receiverId,
        text: finalMsg,
        messageType: 'QUICK_INTERACTION',
      });
      Alert.alert('Message Sent', `"${finalMsg}" sent to ${connectNeighbor.name}.`);
      setMessageText('');
      setConnectNeighbor(null);
    } catch (err: any) {
      Alert.alert(
        'Error',
        err?.response?.data?.message || err?.message || 'Failed to send message. Please try again.'
      );
    } finally {
      setSendingMessage(false);
    }
  };

  if (!visible) return null;

  // Sheets stay full width on phones and are capped and centred on tablets.
  const sheetFrame = { maxWidth: contentWidth.sheet, width: '100%', alignSelf: 'center' } as const;

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={visible} transparent statusBarTranslucent={true} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingContainer
        style={{ flex: 1 }}
      >
        <View className="flex-1 justify-end" style={{ backgroundColor: colors.overlay }}>
          <Pressable accessibilityRole="button" accessibilityLabel={'Close'} className="absolute inset-0" onPress={onClose} />

          <View className="overflow-hidden rounded-t-3xl bg-popover shadow-2xl" style={[sheetFrame, { maxHeight: '92%' }]}>
          {/* Grab Handle */}
          <SheetGrabHandle onClose={onClose} />

          {/* Header */}
          <View className="flex-row items-center justify-between gap-3 border-b border-border px-4 pb-3">
            <View className="min-w-0 flex-1 flex-row items-center gap-3">
              <View className="h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
                <Icon as={Users} size={20} className="text-primary" />
              </View>
              <View className="min-w-0 flex-1">
                <Text accessibilityRole="header" className="text-lg font-bold tracking-tight text-foreground" numberOfLines={1}>
                  Community Directory
                </Text>
                <Text className="text-2xs font-medium text-muted-foreground" numberOfLines={2}>
                  Neighbors in your community
                </Text>
              </View>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Close"
              className="h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted active:opacity-70"
            >
              <Icon as={X} size={18} className="text-foreground" />
            </Pressable>
          </View>

          {/* Search + Tabs + List */}
          <View className="flex-1">
            {/* Search */}
            <View className="px-4 pb-2 pt-3">
              <SearchFilterBar
                searchValue={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Search name, villa, or activity…"
                className="px-0 py-0"
              />
            </View>

            {/* Tabs */}
            <View className="mx-4 mb-3 flex-row gap-1 rounded-full bg-muted p-1" accessibilityRole="tablist">
              {[
                { key: 'all', label: 'All' },
                { key: 'interests', label: 'Interests' },
              ].map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => setActiveTab(tab.key as any)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isActive }}
                    hitSlop={{ top: 4, bottom: 4 }}
                    className={`min-h-9 flex-1 items-center justify-center rounded-full ${
                      isActive ? 'bg-primary' : ''
                    } active:opacity-70`}
                  >
                    <Text
                      className={`text-xs ${
                        isActive ? 'font-bold text-primary-foreground' : 'font-semibold text-muted-foreground'
                      }`}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Neighbor Cards */}
            <ScrollView
              className="flex-1"
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: Math.max(insets.bottom, 16) + 8 }}
            >
              {filteredNeighbors.length > 0 ? (
                filteredNeighbors.map((item) => (
                  <View
                    key={item.id}
                    className="mb-3 overflow-hidden rounded-2xl bg-card border border-border shadow-xs"
                  >
                    {/* Profile Row */}
                    <Pressable
                      onPress={() => setConnectNeighbor(item)}
                      accessibilityRole="button"
                      className="flex-row items-center gap-3 p-4 active:bg-muted"
                    >
                      <View className="h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary">
                        {item.avatar ? (
                          <Image accessible={false} source={{ uri: getImageUrl(item.avatar) }} className="h-full w-full" />
                        ) : (
                          <Icon as={UserIcon} size={20} className="text-muted-foreground" />
                        )}
                      </View>
                      <View className="min-w-0 flex-1">
                        <Text className="text-sm font-bold text-foreground" numberOfLines={1}>
                          {item.name}
                        </Text>
                        <Text className="mt-0.5 text-xs font-medium text-muted-foreground" numberOfLines={2}>
                          {item.villa} • {item.role}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => setConnectNeighbor(item)}
                        hitSlop={{ top: 4, bottom: 4 }}
                        accessibilityRole="button"
                        className="min-h-9 shrink-0 flex-row items-center gap-2 rounded-full bg-secondary px-3 active:opacity-80"
                      >
                        <Icon as={MessageCircle} size={14} className="text-primary" />
                        <Text className="text-xs font-bold text-secondary-foreground">Connect</Text>
                      </Pressable>
                    </Pressable>

                    {/* Interest Chips */}
                    {item.interests.length > 0 ? (
                      <View className="flex-row flex-wrap gap-2 px-4 pb-4">
                        {item.interests.map((interest, idx) => (
                          <Pressable
                            key={idx}
                            onPress={() => setSearchQuery(interest.name)}
                            hitSlop={{ top: 6, bottom: 6 }}
                            accessibilityRole="button"
                            className="min-h-8 flex-row items-center gap-1 rounded-full bg-muted px-3 active:opacity-70"
                          >
                            <Text className="text-2xs">{interest.emoji}</Text>
                            <Text className="text-2xs font-semibold text-muted-foreground">
                              {interest.name}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                  </View>
                ))
              ) : (
                <View className="items-center justify-center px-6 py-12">
                  <View className="mb-4 h-16 w-16 items-center justify-center rounded-full bg-secondary">
                    <Icon as={Users} size={28} className="text-primary" />
                  </View>
                  <Text className="text-center text-lg font-bold tracking-tight text-foreground">No neighbors found</Text>
                  <Text className="mt-2 text-center text-sm font-medium text-muted-foreground">
                    Try adjusting your search or filter.
                  </Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>

        {/* Connect / Communicate Overlay */}
        {connectNeighbor ? (
          <View className="absolute inset-0 z-50 justify-end" style={{ backgroundColor: colors.overlay }}>
            <Pressable accessibilityRole="button" accessibilityLabel={'Close'} className="absolute inset-0" onPress={() => setConnectNeighbor(null)} />
            <View className="overflow-hidden rounded-t-3xl bg-popover shadow-2xl" style={sheetFrame}>
              <SheetGrabHandle onClose={() => setConnectNeighbor(null)} />

              <View className="gap-4 px-4 pb-2">
                {/* Header */}
                <View className="flex-row items-center justify-between gap-3 pt-1">
                  <View className="min-w-0 flex-1 flex-row items-center gap-3">
                    <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-secondary">
                      <Icon as={UserIcon} size={20} className="text-muted-foreground" />
                    </View>
                    <View className="min-w-0 flex-1">
                      <Text className="text-base font-semibold text-foreground" numberOfLines={1}>
                        {connectNeighbor.name}
                      </Text>
                      <Text className="text-xs font-medium text-muted-foreground" numberOfLines={2}>
                        {connectNeighbor.villa}
                        {connectNeighbor.phone ? ` • ${connectNeighbor.phone}` : ''}
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    onPress={() => setConnectNeighbor(null)}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel="Close"
                    className="h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted active:opacity-70"
                  >
                    <Icon as={X} size={18} className="text-foreground" />
                  </Pressable>
                </View>

                {/* Quick Chips */}
                <View className="gap-2">
                  <Text className="text-xs font-semibold text-muted-foreground">Quick Messages</Text>
                  <View className="flex-row flex-wrap gap-2">
                    {['Hi neighbor! 👋', 'Up for coffee today? ☕', 'Are you playing badminton? 🏸', 'Quick question! ❓'].map(
                      (chip) => (
                        <Pressable
                          key={chip}
                          onPress={() => setMessageText(chip)}
                          hitSlop={{ top: 4, bottom: 4 }}
                          accessibilityRole="button"
                          accessibilityState={{ selected: messageText === chip }}
                          className={`min-h-[2.25rem] justify-center rounded-full border px-4 ${
                            messageText === chip
                              ? 'border-primary bg-primary'
                              : 'border-border bg-card active:bg-muted'
                          }`}
                        >
                          <Text
                            className={`text-xs font-semibold ${
                              messageText === chip ? 'font-bold text-primary-foreground' : 'text-muted-foreground'
                            }`}
                          >
                            {chip}
                          </Text>
                        </Pressable>
                      )
                    )}
                  </View>
                </View>

                {/* Custom Message */}
                <Input
                  value={messageText}
                  onChangeText={setMessageText}
                  placeholder="Or type a custom message…"
                  className="h-12 rounded-full border-input bg-card px-4 text-sm text-foreground"
                />

                {/* Action Buttons */}
                <View className="flex-row items-center gap-3">
                  <Button onPress={handleOpenWhatsApp} variant="success" leftIcon={MessageSquare} className="flex-1">
                    WhatsApp
                  </Button>
                  <CallButton phone={connectNeighbor.phone} label={`Call ${connectNeighbor.name}`} onPress={handleMakeCall} />
                </View>

                <Button onPress={handleSendMessage} leftIcon={Send} loading={sendingMessage} disabled={sendingMessage}>
                  Send In-App Message
                </Button>
              </View>
              <View style={{ height: Math.max(insets.bottom, 16) }} />
            </View>
          </View>
        ) : null}
        </View>
      </KeyboardAvoidingContainer>
    </Modal>
  );
};

export default ResidentDirectoryModal;
