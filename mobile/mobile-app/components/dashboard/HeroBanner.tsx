import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  AppState,
  View,
  ScrollView,
  TouchableOpacity,
  Image,
  Platform,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { Text } from '@/components/ui/text';
import { useSelector } from 'react-redux';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from '../../src/utils/i18n';
import { isFeatureAllowedForUser } from '../../src/utils/rbac';
import apiClient from '../../src/services/apiClient';
import {
  Building2,
  ShieldCheck,
  Sparkles,
  Wallet,
  Wrench,
  Megaphone,
  Users,
  ContactRound,
} from 'lucide-react-native';

export interface BannerRoleRoute {
  id: string;
  route: string;
  permission?: string;
  categoryKey?: string;
  role?: string;
}

export interface BannerItem {
  id: string;
  image: any;
  titleKey: string;
  defaultTitle: string;
  subTitleKey?: string;
  defaultSubTitle?: string;
  icon?: any;
  bgGradientClass?: string;
  roleRoutes: BannerRoleRoute[];
  resolvedRoute?: string;
}

export const CANDIDATE_BANNERS: BannerItem[] = [
  {
    id: '1',
    image: require('../../assets/images/banners/banner_community.png'),
    titleKey: 'banner_welcome_title',
    defaultTitle: 'Community',
    subTitleKey: 'banner_welcome_sub',
    defaultSubTitle: 'Connected harmony & security around home.',
    icon: Building2,
    bgGradientClass: 'bg-emerald-600',
    roleRoutes: [
      { id: 'all_features', route: '/(resident)/all-features' },
    ],
  },
  {
    id: '2',
    image: require('../../assets/images/banners/banner_security.png'),
    titleKey: 'banner_qr_title',
    defaultTitle: 'Security Gate',
    subTitleKey: 'banner_qr_sub',
    defaultSubTitle: 'Create guest passes for touchless verification.',
    icon: ShieldCheck,
    bgGradientClass: 'bg-blue-600',
    roleRoutes: [
      { id: 'visitor_gate_console', permission: 'visitor:guard', route: '/(resident)/visitor/gate-console' },
      { id: 'visitor_admin_dashboard', permission: 'visitor:admin', route: '/(resident)/visitor' },
      { id: 'visitor_resident_passes', permission: 'visitor:resident', route: '/(resident)/visitor' },
    ],
  },
  {
    id: '3',
    image: require('../../assets/images/banners/banner_amenities.png'),
    titleKey: 'banner_amenities_title',
    defaultTitle: 'Amenities',
    subTitleKey: 'banner_amenities_sub',
    defaultSubTitle: 'Reserve community facilities & sports courts.',
    icon: Sparkles,
    bgGradientClass: 'bg-purple-600',
    roleRoutes: [
      { id: 'amenities_scanner', permission: 'amenity:verify_pass', route: '/(resident)/amenities/scanner' },
      { id: 'amenities_dashboard', permission: 'amenities:dashboard', route: '/(resident)/admin/amenities/dashboard' },
      { id: 'amenities_discover', permission: 'amenities:discover', route: '/(resident)/amenities/discover' },
    ],
  },
  {
    id: '4',
    image: require('../../assets/images/banners/banner_financial.png'),
    titleKey: 'banner_billing_title',
    defaultTitle: 'Financial Suite',
    subTitleKey: 'banner_billing_sub',
    defaultSubTitle: 'Pay maintenance dues & top up wallet.',
    icon: Wallet,
    bgGradientClass: 'bg-amber-600',
    roleRoutes: [
      { id: 'billing_dashboard', permission: 'billing:billing_hub', route: '/(resident)/admin/billing' },
      { id: 'billing_my_dues', permission: 'billing:my_dues', route: '/(resident)/billing/my-dues' },
      { id: 'billing_my_invoices', permission: 'billing:my_invoices', route: '/(resident)/billing/my-dues' },
      { id: 'billing_wallet', permission: 'billing:action_center', route: '/(resident)/wallet' },
    ],
  },
  {
    id: '5',
    image: require('../../assets/images/banners/banner_complaints.png'),
    titleKey: 'banner_complaints_title',
    defaultTitle: 'Complaints & Helpdesk',
    subTitleKey: 'banner_complaints_sub',
    defaultSubTitle: 'Quick ticketing, live SLA & resolution.',
    icon: Wrench,
    bgGradientClass: 'bg-orange-600',
    roleRoutes: [
      { id: 'complaints_assignee', permission: 'complaints:assignee', route: '/(resident)/complaints/assignee' },
      { id: 'complaints_dashboard', permission: 'complaints:dashboard', route: '/(resident)/admin/complaints/dashboard' },
      { id: 'complaints_track_requests', permission: 'complaints:track_requests', route: '/(resident)/complaints/my-tickets' },
      { id: 'complaints_raise_ticket', permission: 'complaints:raise_ticket', route: '/(resident)/complaints/my-tickets' },
    ],
  },
  {
    id: '6',
    image: require('../../assets/images/banners/banner_notices.png'),
    titleKey: 'banner_notices_title',
    defaultTitle: 'Notice Board & Polls',
    subTitleKey: 'banner_notices_sub',
    defaultSubTitle: 'Official circulars, live voting & broadcasts.',
    icon: Megaphone,
    bgGradientClass: 'bg-pink-600',
    roleRoutes: [
      { id: 'community_engagement_manage', permission: 'notices:admin', route: '/(resident)/admin/community-engagement/ledger' },
      { id: 'community_engagement', permission: 'notices:read', route: '/(resident)/community-engagement' },
      { id: 'notices_active_board', permission: 'notices:active_board', route: '/(resident)/community-engagement' },
    ],
  },
  {
    id: '7',
    image: require('../../assets/images/banners/banner_staff.png'),
    titleKey: 'banner_staff_title',
    defaultTitle: 'Staff Management',
    subTitleKey: 'banner_staff_sub',
    defaultSubTitle: 'Roster, attendance, household staff & duty passes.',
    icon: Users,
    bgGradientClass: 'bg-blue-600',
    roleRoutes: [
      { id: 'admin_staff_directory', permission: 'staff:view', categoryKey: 'staff_management', route: '/(resident)/admin/staff/directory' },
      { id: 'admin_staff_attendance', permission: 'staff:attendance', categoryKey: 'staff_management', route: '/(resident)/admin/staff/attendance' },
      { id: 'admin_staff_allocations', permission: 'staff:assign_unit', categoryKey: 'staff_management', route: '/(resident)/staff/my-staff' },
      { id: 'admin_staff_portal', permission: 'staff:view_own', categoryKey: 'staff_management', route: '/(resident)/staff/dashboard' },
    ],
  },
  {
    id: '8',
    image: require('../../assets/images/banners/banner_directory.png'),
    titleKey: 'banner_directory_title',
    defaultTitle: 'Community Directory',
    subTitleKey: 'banner_directory_sub',
    defaultSubTitle: 'Connect with neighbors, emergency contacts & villas.',
    icon: ContactRound,
    bgGradientClass: 'bg-indigo-600',
    roleRoutes: [
      { id: 'community_directory', permission: 'directory:read', categoryKey: 'community_directory', route: '/(resident)/directory' },
      { id: 'community_notes', permission: 'notes:read', categoryKey: 'community_directory', route: '/(resident)/notes' },
    ],
  },
];

export const BANNERS = CANDIDATE_BANNERS;

interface HeroBannerProps {
  onBannerPress?: (banner: BannerItem & { resolvedRoute?: string }) => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({ onBannerPress }) => {
  const user = useSelector((state: any) => state.auth?.user ?? null);
  const { width: windowWidth } = useWindowDimensions();
  // Banner width fits phone screens (windowWidth - 32). Uses high-definition 1600x732 assets (2.185:1 ratio).
  const BANNER_WIDTH = Math.min(windowWidth - 32, 560);
  const BANNER_HEIGHT = Math.round((BANNER_WIDTH - 8) * (732 / 1600));

  const [activeIndex, setActiveIndex] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const isInteractingRef = useRef(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const dragStartXRef = useRef<number | null>(null);
  const { t } = useTranslation();

  const [pinnedBanners, setPinnedBanners] = useState<(BannerItem & { resolvedRoute: string })[]>([]);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      const loadPinned = async () => {
        try {
          const [noticesRes, pollsRes]: any[] = await Promise.all([
            apiClient.get('/notices', { params: { limit: 20, isPinned: true } }).catch(() => null),
            apiClient.get('/polls', { params: { limit: 20 } }).catch(() => null),
          ]);
          if (!mounted) return;

          const noticesList =
            noticesRes?.data?.data ||
            noticesRes?.data?.notices ||
            noticesRes?.data?.items ||
            noticesRes?.data?.docs ||
            noticesRes?.notices ||
            noticesRes?.items ||
            noticesRes?.data ||
            [];
          const pollsList =
            pollsRes?.data?.data ||
            pollsRes?.data?.polls ||
            pollsRes?.data?.items ||
            pollsRes?.data?.docs ||
            pollsRes?.polls ||
            pollsRes?.items ||
            pollsRes?.data ||
            [];

        const noticeBanners = (Array.isArray(noticesList) ? noticesList : [])
          .filter((n: any) => n?.isPinned && (!n?.status || n.status === 'Published'))
          .map((n: any) => {
            const firstImage = Array.isArray(n?.images) ? n.images[0] : null;
            const arrayImgUrl =
              typeof firstImage === 'string' ? firstImage : firstImage?.url || firstImage?.uri || null;
            const firstAtt = Array.isArray(n?.attachments) ? n.attachments[0]?.url : null;
            const attImgUrl =
              typeof firstAtt === 'string' && /\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(firstAtt)
                ? firstAtt
                : null;
            const rawImg =
              (typeof arrayImgUrl === 'string' && arrayImgUrl.trim()) ||
              (typeof n?.image === 'string' && n.image.trim()) ||
              attImgUrl ||
              (typeof n?.media?.[0]?.url === 'string' && n.media[0].url.trim()) ||
              null;
            const baseOrigin = (apiClient.defaults.baseURL || '').replace(/\/api(\/v\d+)?\/?$/, '');
            const imgUrl = rawImg && rawImg.startsWith('/') && baseOrigin ? `${baseOrigin}${rawImg}` : rawImg;
            return {
              id: `pinned-notice-${n._id}`,
              image: imgUrl ? { uri: imgUrl } : require('../../assets/images/banners/banner_community.png'),
              titleKey: `pinned_notice_${n._id}`,
              defaultTitle: n.title || 'Pinned Notice',
              subTitleKey: 'pinned_notice_label',
              defaultSubTitle: 'Pinned Notice',
              icon: Megaphone,
              bgGradientClass: 'bg-amber-600',
              isPinnedCard: !imgUrl,
              isUploadedImage: Boolean(imgUrl),
              roleRoutes: [],
              resolvedRoute: `/(resident)/notices/${n._id}`,
            };
          });

        const pollBanners = (Array.isArray(pollsList) ? pollsList : [])
          .filter((p: any) => p?.isPinned && (!p?.status || p.status === 'Active'))
          .map((p: any) => ({
            id: `pinned-poll-${p._id}`,
            image: require('../../assets/images/banners/banner_community.png'),
            titleKey: `pinned_poll_${p._id}`,
            defaultTitle: p.question || 'Pinned Poll',
            subTitleKey: 'pinned_poll_label',
            defaultSubTitle: 'Pinned Poll',
            icon: Sparkles,
            bgGradientClass: 'bg-indigo-600',
            isPinnedCard: true,
            roleRoutes: [],
            resolvedRoute: `/(resident)/polls/${p._id}`,
          }));

        setPinnedBanners([...noticeBanners, ...pollBanners]);
      } catch {
        // Non-blocking
      }
      };
      loadPinned();
      return () => {
        mounted = false;
      };
    }, [user?.id, user?.activeOrgId]),
  );

  const visibleBanners = useMemo(() => {
    const base = CANDIDATE_BANNERS.map((banner) => {
      const matched = banner.roleRoutes.find((r) => isFeatureAllowedForUser(r, user));
      if (!matched) return null;
      return {
        ...banner,
        resolvedRoute: matched.route,
      };
    }).filter(Boolean) as (BannerItem & { resolvedRoute: string })[];
    return [...pinnedBanners, ...base];
  }, [user, pinnedBanners]);

  // Clean auto-scroll scheduler that pauses during interaction and resets cooldown
  const startAutoScroll = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (visibleBanners.length <= 1) return;

    timerRef.current = setInterval(() => {
      if (isInteractingRef.current) return;
      setActiveIndex((prev) => {
        if (isInteractingRef.current) return prev;
        const nextIndex = (prev + 1) % visibleBanners.length;
        scrollViewRef.current?.scrollTo({
          x: nextIndex * BANNER_WIDTH,
          animated: true,
        });
        return nextIndex;
      });
    }, 5000);
  }, [visibleBanners.length, BANNER_WIDTH]);

  const pauseAutoScroll = useCallback(() => {
    isInteractingRef.current = true;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, [user?.id, user?.activeOrgId]);

  const resumeAutoScroll = useCallback(() => {
    isInteractingRef.current = false;
    startAutoScroll();
  }, [startAutoScroll]);

  // Start auto-scroll on mount or visibleBanners change, and pause when app is backgrounded
  useEffect(() => {
    startAutoScroll();
    const sub =
      Platform.OS !== 'web'
        ? AppState.addEventListener('change', (state) => {
            if (state === 'active') {
              resumeAutoScroll();
            } else {
              pauseAutoScroll();
            }
          })
        : null;

    return () => {
      sub?.remove();
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [startAutoScroll, pauseAutoScroll, resumeAutoScroll]);

  // Clamp activeIndex if candidate banners change
  useEffect(() => {
    if (activeIndex >= visibleBanners.length && visibleBanners.length > 0) {
      setActiveIndex(0);
      scrollViewRef.current?.scrollTo({ x: 0, animated: false });
    }
  }, [visibleBanners.length, activeIndex]);

  // Real-time active index sync on scroll
  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    if (BANNER_WIDTH > 0) {
      const index = Math.round(offsetX / BANNER_WIDTH);
      if (index >= 0 && index < visibleBanners.length && index !== activeIndex) {
        setActiveIndex(index);
      }
    }
  };

  const handleScrollBeginDrag = () => {
    pauseAutoScroll();
  };

  const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    if (BANNER_WIDTH > 0) {
      const index = Math.round(offsetX / BANNER_WIDTH);
      if (index >= 0 && index < visibleBanners.length) {
        setActiveIndex(index);
      }
    }
    resumeAutoScroll();
  };

  // Direct dot or button navigation with smooth animation
  const scrollToIndex = useCallback((index: number) => {
    if (index < 0 || index >= visibleBanners.length) return;
    setActiveIndex(index);
    scrollViewRef.current?.scrollTo({
      x: index * BANNER_WIDTH,
      animated: true,
    });
    pauseAutoScroll();
    // Allow user to view selected slide with full cooldown before auto-scroll resumes
    setTimeout(() => {
      resumeAutoScroll();
    }, 1500);
  }, [visibleBanners.length, BANNER_WIDTH, pauseAutoScroll, resumeAutoScroll]);

  // Mouse drag support for web and desktop simulators
  const handleMouseDown = (e: any) => {
    if (Platform.OS !== 'web') return;
    dragStartXRef.current = e.nativeEvent?.pageX ?? e.pageX ?? null;
    pauseAutoScroll();
  };

  const handleMouseUp = (e: any) => {
    if (Platform.OS !== 'web') return;
    if (dragStartXRef.current !== null) {
      const endX = e.nativeEvent?.pageX ?? e.pageX ?? dragStartXRef.current;
      const diff = endX - dragStartXRef.current;
      dragStartXRef.current = null;
      if (Math.abs(diff) > 40) {
        if (diff < 0 && activeIndex < visibleBanners.length - 1) {
          scrollToIndex(activeIndex + 1);
        } else if (diff > 0 && activeIndex > 0) {
          scrollToIndex(activeIndex - 1);
        }
      }
    }
    resumeAutoScroll();
  };

  const handleImageError = (id: string) => {
    setFailedImages((prev) => ({ ...prev, [id]: true }));
  };

  const handlePress = (banner: BannerItem & { resolvedRoute?: string }) => {
    if (Platform.OS === 'web' && typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (onBannerPress) {
      onBannerPress(banner);
    }
  };

  if (visibleBanners.length === 0) {
    return null;
  }

  const webMouseHandlers = Platform.OS === 'web' ? {
    onMouseDown: handleMouseDown,
    onMouseUp: handleMouseUp,
    onMouseEnter: pauseAutoScroll,
    onMouseLeave: resumeAutoScroll,
  } : {};

  return (
    <View className="w-full py-1 relative" {...webMouseHandlers}>
      <View style={{ width: BANNER_WIDTH, alignSelf: 'center' }} className="relative">
        <ScrollView
          ref={scrollViewRef}
          horizontal
          pagingEnabled={Platform.OS !== 'web'}
          showsHorizontalScrollIndicator={false}
          onScroll={handleScroll}
          onMomentumScrollEnd={handleScrollEnd}
          onScrollBeginDrag={handleScrollBeginDrag}
          onScrollEndDrag={handleScrollEnd}
          decelerationRate="fast"
          snapToInterval={BANNER_WIDTH}
          snapToAlignment="start"
          disableIntervalMomentum={Platform.OS === 'ios'}
          nestedScrollEnabled={true}
          directionalLockEnabled={true}
          canCancelContentTouches={true}
          keyboardShouldPersistTaps="handled"
          removeClippedSubviews={Platform.OS !== 'web'}
          scrollEventThrottle={16}
        >
          {visibleBanners.map((banner) => {
            const isFailed = failedImages[banner.id] || (banner as any).isPinnedCard;
            const IconComponent = banner.icon;

            return (
              <TouchableOpacity
                key={banner.id}
                activeOpacity={0.92}
                delayPressIn={Platform.OS === 'android' ? 50 : 0}
                onPress={() => handlePress(banner)}
                style={{ width: BANNER_WIDTH }}
                className="px-1"
              >
                <View
                  style={{
                    height: BANNER_HEIGHT,
                  }}
                  className="w-full rounded-3xl overflow-hidden border border-border/70 shadow-xs bg-card relative"
                >
                  {!isFailed ? (
                    (banner as any).isUploadedImage ? (
                      <>
                        {/* Uploaded photos come in any shape: show the whole picture (not a crop) over a
                            blurred copy of itself so the banner never has empty bars. */}
                        <Image
                          source={banner.image}
                          style={{ position: 'absolute', width: '100%', height: '100%' }}
                          resizeMode="cover"
                          blurRadius={Platform.OS === 'web' ? 0 : 24}
                          fadeDuration={0}
                        />
                        <Image
                          source={banner.image}
                          style={{ width: '100%', height: '100%' }}
                          resizeMode="contain"
                          fadeDuration={0}
                          onError={() => handleImageError(banner.id)}
                          accessibilityLabel={t(banner.titleKey, banner.defaultTitle)}
                          {...(Platform.OS === 'web' ? ({ draggable: false } as any) : {})}
                        />
                        <View className="absolute left-0 right-0 bottom-0 px-3 py-2 bg-black/55">
                          <Text className="text-[10px] font-extrabold text-white/80 uppercase tracking-wider" numberOfLines={1}>
                            {t(banner.subTitleKey || '', banner.defaultSubTitle || '')}
                          </Text>
                          <Text className="text-sm font-bold text-white" numberOfLines={1}>
                            {banner.defaultTitle}
                          </Text>
                        </View>
                      </>
                    ) : (
                    <Image
                      source={banner.image}
                      style={{ width: '100%', height: '100%' }}
                      resizeMode="cover"
                      fadeDuration={0}
                      onError={() => handleImageError(banner.id)}
                      accessibilityLabel={t(banner.titleKey, banner.defaultTitle)}
                      {...(Platform.OS === 'web' ? ({ draggable: false } as any) : {})}
                    />
                    )
                  ) : (
                    <View className={`w-full h-full p-4 flex-col justify-between ${banner.bgGradientClass || 'bg-primary'}`}>
                      <View className="flex-row items-center justify-between">
                        <View className="p-2.5 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30">
                          {IconComponent ? <IconComponent size={24} color="#FFFFFF" /> : null}
                        </View>
                        <View className="px-2.5 py-1 rounded-full bg-white/20 border border-white/30">
                          <Text className="text-[10px] font-extrabold text-white font-sans uppercase tracking-wider">
                            NAHOM
                          </Text>
                        </View>
                      </View>
                      <View>
                        <Text className="text-lg font-black text-white font-sans tracking-tight">
                          {t(banner.titleKey, banner.defaultTitle)}
                        </Text>
                        {banner.subTitleKey ? (
                          <Text className="text-xs text-white/90 font-medium font-sans mt-0.5" numberOfLines={1}>
                            {t(banner.subTitleKey, banner.defaultSubTitle || '')}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Interactive Pagination Dots (Tappable for Direct Jump) */}
      {visibleBanners.length > 1 ? (
        <View className="flex-row justify-center items-center gap-1.5 pt-2">
          {visibleBanners.map((banner, idx) => (
            <TouchableOpacity
              key={idx}
              onPress={() => scrollToIndex(idx)}
              hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel={`Go to ${banner.defaultTitle} slide ${idx + 1}`}
              activeOpacity={0.7}
            >
              <View
                className={`h-1.5 rounded-full transition-all ${
                  idx === activeIndex ? 'w-6 bg-primary' : 'w-2 bg-muted-foreground/30'
                }`}
              />
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
    </View>
  );
};

export default HeroBanner;
