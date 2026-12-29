import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { BannerArt } from './BannerArt';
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
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedRef,
  useAnimatedStyle,
  useReducedMotion,
  useScrollViewOffset,
  type SharedValue,
} from 'react-native-reanimated';
import { Text } from '@/components/ui/text';
import { useSelector } from 'react-redux';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from '../../src/utils/i18n';
import { isFeatureAllowedForUser, type UserLike } from '../../src/utils/rbac';
import { Icon } from '../ui/icon';
import { useResponsive } from '../../lib/theme/responsive';
import {
  Building2,
  ShieldCheck,
  Sparkles,
  Wallet,
  Wrench,
  Megaphone,
  Users,
  ContactRound,
  ArrowRight,
} from 'lucide-react-native';
import apiClient from '../../src/services/apiClient';
import { cn } from '@/lib/utils';
import { useResidentLook } from '@/src/features/persona/residentLook';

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

/**
 * One banner world: the ink card surface plus the brand orange. Module identity
 * comes from the icon, exactly as it does on the feature tiles and the amenity
 * covers, so a banner can never introduce a hue the rest of the app does not use.
 */
const BANNER_PALETTE: { from: string; to: string; accent: string } = {
  from: '#14161A',
  to: '#1E232B',
  accent: '#FF8A24',
};

/**
 * Shown only when a photograph fails to load. It used to be a flat black
 * rectangle, which on a plain canvas read as a hole in the page. It gets a
 * mixed ink-to-ember wash instead, so the banner carries the app's own accent
 * and sits on either canvas as a deliberate object.
 */
const NOTICE_PALETTE: { from: string; to: string; accent: string } = {
  from: '#171C26',
  to: '#8A3F0B',
  accent: '#FFB056',
};

// Bundled royalty-free Unsplash photographs (Unsplash License: free commercial & app use,
// localized offline copies so external URL changes or offline sessions never break banners).
export const CANDIDATE_BANNERS: BannerItem[] = [
  {
    id: '1',
    image: require('../../assets/images/banners/photo_community.jpg'),
    titleKey: 'banner_welcome_title',
    defaultTitle: 'Community',
    subTitleKey: 'banner_welcome_sub',
    defaultSubTitle: 'Connected harmony & security around home.',
    icon: Building2,
    roleRoutes: [{ id: 'all_features', route: '/(resident)/all-features' }],
  },
  {
    id: '2',
    image: require('../../assets/images/banners/photo_security.jpg'),
    titleKey: 'banner_qr_title',
    defaultTitle: 'Security Gate',
    subTitleKey: 'banner_qr_sub',
    defaultSubTitle: 'Create guest passes for touchless verification.',
    icon: ShieldCheck,
    roleRoutes: [
      {
        id: 'visitor_admin_dashboard',
        permission: 'visitor:admin_console',
        categoryKey: 'visitor_management',
        route: '/(resident)/visitor/admin',
      },
      {
        id: 'visitor_gate_console',
        permission: 'visitor:gate_console',
        categoryKey: 'visitor_management',
        route: '/(resident)/visitor/gate-console',
      },
      {
        id: 'visitor_community_passes',
        permission: 'visitor:community_passes',
        categoryKey: 'visitor_management',
        route: '/(resident)/visitor/admin/community-passes',
      },
      {
        id: 'visitor_blacklist',
        permission: 'visitor:blocklist',
        categoryKey: 'visitor_management',
        route: '/(resident)/visitor/admin/blacklist',
      },
      {
        id: 'visitor_admin_logs',
        permission: 'visitor:security_logs',
        categoryKey: 'visitor_management',
        route: '/(resident)/visitor/admin-logs',
      },
      {
        id: 'visitor_resident_passes',
        permission: 'visitor:resident',
        categoryKey: 'visitor_management',
        route: '/(resident)/visitor',
      },
    ],
  },
  {
    id: '3',
    image: require('../../assets/images/banners/photo_amenities.jpg'),
    titleKey: 'banner_amenities_title',
    defaultTitle: 'Amenities',
    subTitleKey: 'banner_amenities_sub',
    defaultSubTitle: 'Reserve community facilities & sports courts.',
    icon: Sparkles,
    roleRoutes: [
      {
        id: 'amenities_dashboard',
        permission: 'amenities:dashboard',
        categoryKey: 'amenities_facilities',
        route: '/(resident)/amenities/dashboard',
      },
      {
        id: 'amenities_master',
        permission: 'amenities:master',
        categoryKey: 'amenities_facilities',
        route: '/(resident)/amenities/admin-master',
      },
      {
        id: 'amenities_admin_bookings',
        permission: 'amenities:booking_queue',
        categoryKey: 'amenities_facilities',
        route: '/(resident)/amenities/admin-bookings',
      },
      {
        id: 'amenities_admin_calendar',
        permission: 'amenities:admin_calendar',
        categoryKey: 'amenities_facilities',
        route: '/(resident)/amenities/admin-calendar',
      },
      {
        id: 'amenities_ledgers',
        permission: 'amenities:ledgers',
        categoryKey: 'amenities_facilities',
        route: '/(resident)/amenities/ledgers',
      },
      {
        id: 'amenities_maintenance',
        permission: 'amenities:maintenance',
        categoryKey: 'amenities_facilities',
        route: '/(resident)/amenities/maintenance',
      },
      {
        id: 'amenities_settings',
        permission: 'amenities:settings',
        categoryKey: 'amenities_facilities',
        route: '/(resident)/amenities/settings',
      },
      {
        id: 'amenities_scanner',
        permission: 'amenities:scanner',
        categoryKey: 'amenities_facilities',
        route: '/(resident)/amenities/scanner',
      },
      {
        id: 'amenities_security_logs',
        permission: 'amenities:security_logs',
        categoryKey: 'amenities_facilities',
        route: '/(resident)/amenities/security-logs',
      },
      {
        id: 'amenities_discover',
        permission: 'amenities:discover',
        categoryKey: 'amenities_facilities',
        route: '/(resident)/amenities/discover',
      },
      {
        id: 'amenities_my_booking',
        permission: 'amenities:my_booking',
        categoryKey: 'amenities_facilities',
        route: '/(resident)/amenities/my-bookings',
      },
    ],
  },
  {
    id: '4',
    image: require('../../assets/images/banners/photo_financial.jpg'),
    titleKey: 'banner_billing_title',
    defaultTitle: 'Financial Suite',
    subTitleKey: 'banner_billing_sub',
    defaultSubTitle: 'Pay maintenance dues & top up wallet.',
    icon: Wallet,
    roleRoutes: [
      {
        id: 'billing_dashboard',
        permission: 'billing:billing_hub',
        categoryKey: 'financial_billing',
        route: '/(resident)/admin/billing',
      },
      {
        id: 'community_finance',
        permission: 'billing:dashboard',
        categoryKey: 'financial_billing',
        route: '/(resident)/admin/billing/community-finance',
      },
      {
        id: 'billing_action_center',
        permission: 'billing:ledger',
        categoryKey: 'financial_billing',
        route: '/(resident)/admin/billing/ledger',
      },
      {
        id: 'billing_assessment_manager',
        permission: 'billing:assessments',
        categoryKey: 'financial_billing',
        route: '/(resident)/admin/billing/assessments',
      },
      {
        id: 'billing_expenses',
        permission: 'billing:view_expense',
        categoryKey: 'financial_billing',
        route: '/(resident)/admin/billing/expenses',
      },
      {
        id: 'billing_my_invoices',
        permission: 'billing:my_invoices',
        categoryKey: 'financial_billing',
        route: '/(resident)/billing/my-dues',
      },
      {
        id: 'billing_my_dues',
        permission: 'billing:my_dues',
        categoryKey: 'financial_billing',
        route: '/(resident)/billing/my-dues',
      },
      {
        id: 'billing_wallet',
        permission: 'billing:action_center',
        categoryKey: 'digital_wallet',
        route: '/(resident)/billing/wallet',
      },
      {
        id: 'financial_history',
        permission: 'billing:action_center',
        categoryKey: 'digital_wallet',
        route: '/(resident)/billing/history',
      },
    ],
  },
  {
    id: '5',
    image: require('../../assets/images/banners/photo_complaints.jpg'),
    titleKey: 'banner_complaints_title',
    defaultTitle: 'Complaints & Helpdesk',
    subTitleKey: 'banner_complaints_sub',
    defaultSubTitle: 'Quick ticketing, live SLA & resolution.',
    icon: Wrench,
    roleRoutes: [
      {
        id: 'complaints_dashboard',
        permission: 'complaints:dashboard',
        categoryKey: 'complaints_helpdesk',
        route: '/(resident)/complaints/dashboard',
      },
      {
        id: 'complaints_complaint_management',
        permission: 'complaints:complaint_management',
        categoryKey: 'complaints_helpdesk',
        route: '/(resident)/complaints/manage',
      },
      {
        id: 'complaints_staff',
        permission: 'complaints:staff',
        categoryKey: 'complaints_helpdesk',
        route: '/(resident)/complaints/staff',
      },
      {
        id: 'complaints_assignee',
        permission: 'complaints:assignee',
        categoryKey: 'complaints_helpdesk',
        route: '/(resident)/complaints/assignee',
      },
      {
        id: 'complaints_track_requests',
        permission: 'complaints:track_requests',
        categoryKey: 'complaints_helpdesk',
        route: '/(resident)/complaints/my-tickets',
      },
      {
        id: 'complaints_raise_ticket',
        permission: 'complaints:raise_ticket',
        categoryKey: 'complaints_helpdesk',
        route: '/(resident)/complaints/raise-ticket',
      },
    ],
  },
  {
    id: '6',
    image: require('../../assets/images/banners/photo_notices.jpg'),
    titleKey: 'banner_notices_title',
    defaultTitle: 'Notice Board & Polls',
    subTitleKey: 'banner_notices_sub',
    defaultSubTitle: 'Official circulars, live voting & broadcasts.',
    icon: Megaphone,
    roleRoutes: [
      {
        id: 'community_engagement',
        permission: 'notices:polls',
        categoryKey: 'notice_board_polls',
        route: '/(resident)/community-engagement',
      },
      {
        id: 'notices_active_board',
        permission: 'notices:active_board',
        categoryKey: 'notice_board_polls',
        route: '/(resident)/notices/active-board',
      },
      {
        id: 'community_engagement_manage',
        permission: 'notices:manage_notices',
        categoryKey: 'notice_board_polls',
        route: '/(resident)/community-engagement/ledger',
      },
    ],
  },
  {
    id: '7',
    image: require('../../assets/images/banners/photo_staff.jpg'),
    titleKey: 'banner_staff_title',
    defaultTitle: 'Staff Management',
    subTitleKey: 'banner_staff_sub',
    defaultSubTitle: 'Roster, attendance, household staff & duty passes.',
    icon: Users,
    roleRoutes: [
      {
        id: 'admin_staff_directory',
        permission: 'staff:view',
        categoryKey: 'staff_management',
        route: '/(resident)/admin/staff/directory',
      },
      {
        id: 'admin_staff_attendance',
        permission: 'staff:attendance',
        categoryKey: 'staff_management',
        route: '/(resident)/admin/staff/attendance',
      },
      {
        id: 'admin_staff_allocations',
        permission: 'staff:assign_unit',
        categoryKey: 'staff_management',
        route: '/(resident)/staff/my-staff',
      },
      {
        id: 'admin_staff_portal',
        permission: 'staff:view_own',
        categoryKey: 'staff_management',
        route: '/(resident)/staff/dashboard',
      },
    ],
  },
  {
    id: '8',
    image: require('../../assets/images/banners/photo_directory.jpg'),
    titleKey: 'banner_directory_title',
    defaultTitle: 'Community Directory',
    subTitleKey: 'banner_directory_sub',
    defaultSubTitle: 'Connect with neighbors, emergency contacts & villas.',
    icon: ContactRound,
    roleRoutes: [
      {
        id: 'community_directory',
        permission: 'directory:read',
        categoryKey: 'community_directory',
        route: '/(resident)/directory',
      },
      {
        id: 'community_notes',
        permission: 'directory:notes',
        categoryKey: 'community_directory',
        route: '/(resident)/notes',
      },
    ],
  },
];

export const BANNERS = CANDIDATE_BANNERS;

const normalizePerm = (perm: string): string =>
  String(perm || '')
    .trim()
    .toLowerCase()
    .replace(/\./g, ':');

/**
 * Resolves the highest-priority permitted destination route for a feature banner.
 * Prefers routes matching the user's explicit Role Builder permission before falling
 * back to synonym/persona matching (preserving legacy grants like visitor:admin).
 * Returns null if the user lacks permission for all routes configured on the banner.
 */
export const resolveBannerRoute = (
  banner: BannerItem,
  user: UserLike | null | undefined
): BannerRoleRoute | null => {
  if (!banner || !Array.isArray(banner.roleRoutes)) return null;

  const userPerms = Array.isArray(user?.permissions) ? user.permissions : [];
  const hasWildcard =
    user?.isPlatform === true ||
    userPerms.includes('*') ||
    userPerms.includes('all') ||
    userPerms.includes('platform:super_admin');

  if (userPerms.length > 0 && !hasWildcard) {
    const normalizedUserPerms = new Set(userPerms.map(normalizePerm));
    const exactMatch = banner.roleRoutes.find(
      (r) =>
        Boolean(r.permission) &&
        normalizedUserPerms.has(normalizePerm(r.permission!)) &&
        isFeatureAllowedForUser(r, user)
    );
    if (exactMatch) return exactMatch;
  }

  return banner.roleRoutes.find((r) => isFeatureAllowedForUser(r, user)) ?? null;
};

interface HeroBannerProps {
  onBannerPress?: (banner: BannerItem & { resolvedRoute?: string }) => void;
  /** Width the carousel may use. Defaults to the window width minus the screen gutters. */
  availableWidth?: number;
  /**
   * Advance on a timer. Off by default: the banners are one per feature the
   * role can open, and they stay where the user left them until swiped.
   */
  autoPlay?: boolean;
}

/** Space between slides while swiping. The card itself stays flush with the content edges. */
const SLIDE_GAP = 12;

interface SlideMotionProps {
  index: number;
  pageWidth: number;
  scrollX: SharedValue<number>;
  children: React.ReactNode;
}

/**
 * Scroll-linked slide: the card settles to full size as it centres and eases
 * back as it leaves, so swiping feels like turning through a deck.
 */
const BannerSlideMotion: React.FC<SlideMotionProps> = ({ index, pageWidth, scrollX, children }) => {
  const reduceMotion = useReducedMotion();
  const style = useAnimatedStyle(() => {
    if (reduceMotion || pageWidth <= 0) return { opacity: 1, transform: [{ scale: 1 }] };
    const position = scrollX.value / pageWidth - index;
    return {
      opacity: interpolate(position, [-1, 0, 1], [0.55, 1, 0.55], Extrapolation.CLAMP),
      transform: [
        { scale: interpolate(position, [-1, 0, 1], [0.92, 1, 0.92], Extrapolation.CLAMP) },
      ],
    };
  });
  return <Animated.View style={style}>{children}</Animated.View>;
};

/** Counter-moves the artwork a little against the swipe for a sense of depth. */
const BannerParallax: React.FC<SlideMotionProps> = ({ index, pageWidth, scrollX, children }) => {
  const reduceMotion = useReducedMotion();
  const style = useAnimatedStyle(() => {
    if (reduceMotion || pageWidth <= 0) return { transform: [{ translateX: 0 }, { scale: 1 }] };
    const position = scrollX.value / pageWidth - index;
    return {
      transform: [
        {
          translateX: interpolate(
            position,
            [-1, 0, 1],
            [-pageWidth * 0.08, 0, pageWidth * 0.08],
            Extrapolation.CLAMP
          ),
        },
        { scale: 1.08 },
      ],
    };
  });
  return (
    <Animated.View style={[{ width: '100%', height: '100%' }, style]}>{children}</Animated.View>
  );
};

const DOT_SIZE = 6;
const DOT_ACTIVE_WIDTH = 24;

/** Pager dot that stretches into a bar as its slide approaches. */
const PagerDot: React.FC<Omit<SlideMotionProps, 'children'>> = ({ index, pageWidth, scrollX }) => {
  const style = useAnimatedStyle(() => {
    const position = pageWidth > 0 ? scrollX.value / pageWidth - index : -index;
    return {
      width: interpolate(
        position,
        [-1, 0, 1],
        [DOT_SIZE, DOT_ACTIVE_WIDTH, DOT_SIZE],
        Extrapolation.CLAMP
      ),
      opacity: interpolate(position, [-1, 0, 1], [0, 1, 0], Extrapolation.CLAMP),
    };
  });
  const trackStyle = useAnimatedStyle(() => {
    const position = pageWidth > 0 ? scrollX.value / pageWidth - index : -index;
    return {
      width: interpolate(
        position,
        [-1, 0, 1],
        [DOT_SIZE, DOT_ACTIVE_WIDTH, DOT_SIZE],
        Extrapolation.CLAMP
      ),
    };
  });
  return (
    <Animated.View
      style={[{ height: DOT_SIZE }, trackStyle]}
      className="overflow-hidden rounded-full bg-muted-foreground/30">
      <Animated.View style={[{ height: DOT_SIZE }, style]} className="rounded-full bg-primary" />
    </Animated.View>
  );
};

export const HeroBanner: React.FC<HeroBannerProps> = ({ onBannerPress, availableWidth, autoPlay = false }) => {
  const user = useSelector((state: any) => state.auth?.user ?? null);
  const { width: windowWidth } = useWindowDimensions();
  const { gutter, isTablet } = useResponsive();
  const residentLook = useResidentLook();
  // Card width follows the content column (capped so it never dominates large screens).
  // Uses high-definition 1600x732 assets (2.185:1 ratio).
  const CARD_WIDTH = Math.max(
    0,
    Math.min(availableWidth ?? windowWidth - gutter * 2, isTablet ? Number.POSITIVE_INFINITY : 560)
  );
  // One page = card + trailing gap, so slides are separated while swiping.
  const BANNER_WIDTH = CARD_WIDTH + SLIDE_GAP;
  // The photo's own ratio, but never shorter than the text needs: icon row,
  // title, a two-line subtitle and the Explore chip. At the bare 2.185:1 ratio
  // a narrow phone clipped the chip in half.
  const BANNER_MIN_HEIGHT = 190;
  const BANNER_HEIGHT = Math.max(Math.round(CARD_WIDTH * (732 / 1600)), BANNER_MIN_HEIGHT);

  const [activeIndex, setActiveIndex] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const scrollViewRef = useAnimatedRef<Animated.ScrollView>();
  const scrollX = useScrollViewOffset(scrollViewRef);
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
              // No picture attached: use the community photo, not drawn art.
              image: imgUrl ? { uri: imgUrl } : require('../../assets/images/banners/photo_community.jpg'),
              titleKey: `pinned_notice_${n._id}`,
              defaultTitle: n.title || 'Pinned Notice',
              subTitleKey: 'pinned_notice_label',
              defaultSubTitle: 'Pinned Notice',
              icon: Megaphone,
              bgGradientClass: 'bg-warning',
              isUploadedImage: Boolean(imgUrl),
              roleRoutes: [],
              resolvedRoute: `/(resident)/notices/${n._id}`,
            };
          });

        const pollBanners = (Array.isArray(pollsList) ? pollsList : [])
          .filter((p: any) => p?.isPinned && (!p?.status || p.status === 'Active'))
          .map((p: any) => ({
            id: `pinned-poll-${p._id}`,
            image: require('../../assets/images/banners/photo_directory.jpg'),
            titleKey: `pinned_poll_${p._id}`,
            defaultTitle: p.question || 'Pinned Poll',
            subTitleKey: 'pinned_poll_label',
            defaultSubTitle: 'Pinned Poll',
            icon: Sparkles,
            bgGradientClass: 'bg-info',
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
      const matched = resolveBannerRoute(banner, user);
      if (!matched) return null;
      return {
        ...banner,
        resolvedRoute: matched.route,
      };
    }).filter(Boolean) as (BannerItem & { resolvedRoute: string })[];
    // Features first; a pinned notice or poll follows them.
    return [...base, ...pinnedBanners];
  }, [user, pinnedBanners]);

  // Clean auto-scroll scheduler that pauses during interaction and resets cooldown
  const startAutoScroll = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (!autoPlay || visibleBanners.length <= 1) return;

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
  }, [autoPlay, visibleBanners.length, BANNER_WIDTH]);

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
  const scrollToIndex = useCallback(
    (index: number) => {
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
    },
    [visibleBanners.length, BANNER_WIDTH, pauseAutoScroll, resumeAutoScroll]
  );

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
    if (
      Platform.OS === 'web' &&
      typeof document !== 'undefined' &&
      document.activeElement instanceof HTMLElement
    ) {
      document.activeElement.blur();
    }
    if (onBannerPress) {
      onBannerPress(banner);
    }
  };

  if (visibleBanners.length === 0) {
    return null;
  }

  const webMouseHandlers =
    Platform.OS === 'web'
      ? {
          onMouseDown: handleMouseDown,
          onMouseUp: handleMouseUp,
          onMouseEnter: pauseAutoScroll,
          onMouseLeave: resumeAutoScroll,
        }
      : {};

  return (
    <View className="w-full" {...webMouseHandlers}>
      {/* The scroller is one gap wider than the card so the last gap sits in the gutter. */}
      <View style={{ width: CARD_WIDTH, alignSelf: 'center' }}>
        <Animated.ScrollView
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
          style={{ width: BANNER_WIDTH, marginRight: -SLIDE_GAP }}>
          {visibleBanners.map((banner, slideIndex) => {
            const isFailed = failedImages[banner.id];
            const IconComponent = banner.icon;

            return (
              <TouchableOpacity
                key={banner.id}
                activeOpacity={0.92}
                delayPressIn={Platform.OS === 'android' ? 50 : 0}
                onPress={() => handlePress(banner)}
                style={{ width: BANNER_WIDTH, paddingRight: SLIDE_GAP }}
                accessibilityRole="button"
                accessibilityLabel={t(banner.titleKey, banner.defaultTitle)}>
                <BannerSlideMotion index={slideIndex} pageWidth={BANNER_WIDTH} scrollX={scrollX}>
                  <View
                    style={{ height: BANNER_HEIGHT }}
                    className="w-full overflow-hidden rounded-3xl bg-card-ink shadow-ink">
                    {!isFailed ? (
                      <BannerParallax index={slideIndex} pageWidth={BANNER_WIDTH} scrollX={scrollX}>
                        <BannerArt
                          id={banner.id}
                          palette={BANNER_PALETTE}
                          icon={banner.icon ?? Building2}
                          width={CARD_WIDTH}
                          height={BANNER_HEIGHT}
                        />
                        {(banner as any).isUploadedImage ? (
                          <>
                            {/* Uploaded photos come in any shape: show the whole picture (not a crop)
                                over a blurred copy of itself so the banner never has empty bars. */}
                            <Image
                              source={banner.image}
                              style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
                              resizeMode="cover"
                              blurRadius={Platform.OS === 'web' ? 0 : 24}
                              fadeDuration={0}
                              accessible={false}
                            />
                            <Image
                              source={banner.image}
                              style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
                              resizeMode="contain"
                              fadeDuration={0}
                              onError={() => handleImageError(banner.id)}
                              accessible={false}
                              {...(Platform.OS === 'web' ? ({ draggable: false } as any) : {})}
                            />
                          </>
                        ) : (
                          <Image
                            source={banner.image}
                            style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
                            resizeMode="cover"
                            fadeDuration={0}
                            onError={() => handleImageError(banner.id)}
                            accessible={false}
                            {...(Platform.OS === 'web' ? ({ draggable: false } as any) : {})}
                          />
                        )}
                        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} pointerEvents="none">
                          <BannerArt
                            id={banner.id}
                            variant="scrim"
                            palette={BANNER_PALETTE}
                            icon={banner.icon ?? Building2}
                            width={CARD_WIDTH}
                            height={BANNER_HEIGHT}
                          />
                        </View>
                      </BannerParallax>
                    ) : null}
                    {!isFailed ? (
                      <View pointerEvents="none" className="absolute inset-0 justify-between p-5">
                        <View className="flex-row items-start justify-between">
                          <View className="h-11 w-11 items-center justify-center rounded-full bg-white/20">
                            {IconComponent ? (
                              <Icon as={IconComponent} size={22} className="text-white" />
                            ) : null}
                          </View>
                          <View className="rounded-full bg-white/20 px-3 py-1">
                            <Text className="font-bold text-micro uppercase tracking-widest text-white">NAHOM</Text>
                          </View>
                        </View>
                        <View className="gap-1">
                          <Text numberOfLines={1} className="font-extrabold text-xl tracking-tight text-white">
                            {t(banner.titleKey, banner.defaultTitle)}
                          </Text>
                          {banner.subTitleKey ? (
                            <Text numberOfLines={2} className="font-medium text-xs leading-4 text-white/85">
                              {t(banner.subTitleKey, banner.defaultSubTitle || '')}
                            </Text>
                          ) : null}
                          <View className={cn('mt-2 flex-row items-center gap-1.5 self-start rounded-full px-4 py-2.5', residentLook ? 'bg-white' : 'bg-primary')}>
                            <Text className="font-bold text-xs text-primary-foreground">{t('explore', 'Explore')}</Text>
                            <Icon as={ArrowRight} size={14} className="text-primary-foreground" />
                          </View>
                        </View>
                      </View>
                    ) : (
                      <View className="h-full w-full">
                        {/* The wash is a backdrop, not a sibling: laid out in
                            the flow it took the whole card and pushed the
                            title and subtitle past the clipped edge, so the
                            slide rendered as artwork with no words on it. */}
                        <View
                          pointerEvents="none"
                          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
                        >
                          <BannerArt
                            id={`notice-${banner.id}`}
                            palette={NOTICE_PALETTE}
                            icon={banner.icon ?? Building2}
                            width={CARD_WIDTH}
                            height={BANNER_HEIGHT}
                          />
                        </View>
                        <View className="h-full w-full justify-between p-4">
                        <View className="flex-row items-center justify-between">
                          <View className="h-11 w-11 items-center justify-center rounded-full bg-primary">
                            {IconComponent ? (
                              <Icon
                                as={IconComponent}
                                size={22}
                                className="text-primary-foreground"
                              />
                            ) : null}
                          </View>
                          <Text className="font-bold text-micro uppercase tracking-widest text-navy-foreground/70">
                            NAHOM
                          </Text>
                        </View>
                        <View className="gap-0.5">
                          <Text
                            numberOfLines={1}
                            className="font-bold text-lg tracking-tight text-navy-foreground">
                            {t(banner.titleKey, banner.defaultTitle)}
                          </Text>
                          {banner.subTitleKey ? (
                            <Text
                              className="font-medium text-xs leading-4 text-navy-foreground/80"
                              numberOfLines={2}>
                              {t(banner.subTitleKey, banner.defaultSubTitle || '')}
                            </Text>
                          ) : null}
                        </View>
                        </View>
                      </View>
                    )}
                  </View>
                </BannerSlideMotion>
              </TouchableOpacity>
            );
          })}
        </Animated.ScrollView>
      </View>

      {/* Interactive Pagination Dots (Tappable for Direct Jump) */}
      {visibleBanners.length > 1 ? (
        <View className="flex-row items-center justify-center gap-2 pt-3">
          {visibleBanners.map((banner, idx) => (
            <TouchableOpacity
              key={idx}
              onPress={() => scrollToIndex(idx)}
              hitSlop={{ top: 18, bottom: 18, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel={`Go to ${banner.defaultTitle} slide ${idx + 1}`}
              accessibilityState={{ selected: idx === activeIndex }}
              activeOpacity={0.7}>
              <PagerDot index={idx} pageWidth={BANNER_WIDTH} scrollX={scrollX} />
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
    </View>
  );
};

export default HeroBanner;
