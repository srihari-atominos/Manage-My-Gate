import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, PixelRatio, Platform, View } from 'react-native';
import { CircleAlert, IdCard, Share2 } from 'lucide-react-native';
import Svg, { Circle, ClipPath, Defs, G, Image as SvgImage, Path, Rect, Text as SvgText } from 'react-native-svg';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { brand, fontFamily } from '@/lib/theme';
import visitorService from '@/src/features/visitor/services/visitorService';
import { qrBox, qrPath, shareStaffIdCard, staffIdCardFrom, type CardWords, type StaffIdCard } from '@/src/features/visitor/utils/staffIdCard';
import { useTranslation } from '@/src/utils/i18n';
import { localeFor } from '@/src/utils/i18n/locale';
import { NAVY } from './GateScanCards';

/** Opens the card of an approved staff or guest pass. */
export function StaffIdCardButton({ passId, guest = false }: { passId: string; guest?: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onPress={() => setOpen(true)} className="h-12 w-full">
        <Icon as={IdCard} size={20} className="text-primary-ink" />
        {/* The font's own line height: a fixed one cuts the lower marks off Telugu. */}
        <Text skipTranslate numberOfLines={1} className="shrink text-sm font-bold text-foreground" style={{ lineHeight: undefined }}>
          {guest ? t('gate_guest_pass', 'Guest pass') : t('gate_id_card', 'ID card')}
        </Text>
      </Button>
      {open ? <StaffIdCardSheet passId={passId} guest={guest} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function StaffIdCardSheet({ passId, guest, onClose }: { passId: string; guest: boolean; onClose: () => void }) {
  const { t, language } = useTranslation();
  const [pass, setPass] = useState<any>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [sharing, setSharing] = useState(false);
  const drawing = useRef<Svg>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    visitorService.getPassDetails(passId).then(
      (response: any) => {
        if (!current) return;
        const body = response?.success !== undefined ? response : response?.data;
        setPass(body?.data ?? body);
        setState('ready');
      },
      () => current && setState('failed')
    );
    return () => {
      current = false;
    };
  }, [passId, attempt]);

  const card = state === 'ready' ? staffIdCardFrom(pass) : null;
  const words: CardWords = {
    title: guest ? t('gate_guest', 'Guest') : t('gate_staff', 'Staff'),
    validUntil: card
      ? t('gate_until', 'Until {date}', {
          date: new Date(card.validUntil).toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short', year: 'numeric' }),
        })
      : '',
  };

  const shareLabel = guest ? t('gate_share_pass', 'Share guest pass') : t('gate_share_card', 'Share ID card');
  const share = async () => {
    if (!drawing.current) return;
    setSharing(true);
    setProblem(null);
    const png = await cardPicture(drawing.current);
    const shared = await shareStaffIdCard(png, shareLabel);
    setSharing(false);
    if (!shared) setProblem(t('gate_share_failed', 'Could not share. Try again.'));
  };

  const warning =
    problem ||
    (state === 'failed'
      ? guest
        ? t('gate_pass_load_failed', 'Could not load the guest pass. Try again.')
        : t('gate_card_load_failed', 'Could not load the ID card. Try again.')
      : state === 'ready' && !card
        ? t('gate_pass_ended', 'This pass has ended or was cancelled.')
        : null);

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={guest ? t('gate_guest_pass', 'Guest pass') : t('gate_id_card', 'ID card')}
      footer={
        state === 'failed' ? (
          <Button
            onPress={() => {
              setState('loading');
              setAttempt((n) => n + 1);
            }}
            className="h-16 w-full"
          >
            <Text skipTranslate className="text-lg leading-8 font-bold text-primary-foreground">{t('retry', 'Retry')}</Text>
          </Button>
        ) : card ? (
          <Button onPress={share} disabled={sharing} loading={sharing} className="h-16 w-full">
            <Icon as={Share2} size={22} className="text-primary-foreground" />
            <Text skipTranslate numberOfLines={1} className="shrink text-lg leading-8 font-bold text-primary-foreground">
              {shareLabel}
            </Text>
          </Button>
        ) : undefined
      }
    >
      <View className="items-center gap-4 py-3">
        {state === 'loading' ? <ActivityIndicator className="my-24" /> : null}
        {card ? <StaffIdCardView ref={drawing} card={card} words={words} /> : null}
        {warning ? (
          <View accessibilityRole="alert" className="w-full flex-row items-center gap-2 rounded-2xl bg-danger-soft p-3">
            <Icon as={CircleAlert} size={20} className="text-danger" />
            <Text skipTranslate className="min-w-0 flex-1 text-sm leading-6 font-semibold text-danger">{warning}</Text>
          </View>
        ) : null}
      </View>
    </BottomSheet>
  );
}

/** The card in millimetres, the size of a bank card. */
const WIDTH = 54;
const HEIGHT = 86;
const PICTURE_WIDTH = 1080;

/** The drawing as a PNG, in base64. iOS counts the size in points, Android in pixels. */
const cardPicture = (drawing: Svg) =>
  new Promise<string>((resolve) => {
    const width = Math.round(PICTURE_WIDTH / (Platform.OS === 'ios' ? PixelRatio.get() : 1));
    const timer = setTimeout(() => resolve(''), 8000);
    try {
      drawing.toDataURL(
        (png) => {
          clearTimeout(timer);
          resolve(png);
        },
        { width, height: Math.round((width * HEIGHT) / WIDTH) }
      );
    } catch {
      clearTimeout(timer);
      resolve('');
    }
  });

/** SVG text neither wraps nor shortens itself: long text gets smaller, then is cut. */
const fit = (text: string, size: number, width = WIDTH - 6) => {
  const room = Math.floor(width / (size * 0.7 * 0.6));
  const shown = text.length > room ? `${text.slice(0, room - 1).trimEnd()}…` : text;
  return { shown, size: Math.min(size, width / (Math.max(shown.length, 1) * 0.6)) };
};

function Line({ text, y, size, color, width }: { text: string; y: number; size: number; color: string; width?: number }) {
  const { shown, size: fontSize } = fit(text, size, width);
  return (
    <SvgText x={WIDTH / 2} y={y} fontSize={fontSize} fontFamily={fontFamily.bold} fill={color} textAnchor="middle">
      {shown}
    </SvgText>
  );
}

/** One drawing for the screen and the shared picture. Its colours stay the same in dark mode. */
export function StaffIdCardView({ card, words, ref }: { card: StaffIdCard; words: CardWords; ref?: React.Ref<Svg> }) {
  const qr = useMemo(() => qrPath(card.qr), [card.qr]);
  const work = fit(card.work || words.title, 3, WIDTH - 14);
  const pill = Math.min(WIDTH - 8, work.shown.length * work.size * 0.6 + 7);
  return (
    <View
      accessible
      accessibilityLabel={[card.name, card.work || words.title, card.villa, card.phone, card.code, words.validUntil].filter(Boolean).join(', ')}
      className="overflow-hidden rounded-2xl border border-border"
    >
      <Svg ref={ref} width={WIDTH * 4.8} height={HEIGHT * 4.8} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
        <Defs>
          <ClipPath id="face">
            <Circle cx={27} cy={15} r={9.2} />
          </ClipPath>
        </Defs>
        <Rect width={WIDTH} height={HEIGHT} fill={brand.white} />
        <Path d="M0 0H54V18C40 26 16 14 0 22Z" fill={brand.orange} />
        <Path d="M0 0H54V16C40 24 16 12 0 20Z" fill={NAVY} />
        <Circle cx={27} cy={15} r={10} fill={brand.white} />
        <Circle cx={27} cy={15} r={9.2} fill="#FFE3C7" />
        {/* The photo covers the initial once it has loaded. */}
        <SvgText x={27} y={18.2} fontSize={9} fontFamily={fontFamily.bold} fill={NAVY} textAnchor="middle">
          {card.name.trim().charAt(0).toUpperCase()}
        </SvgText>
        {card.photoUrl ? (
          <SvgImage
            href={{ uri: card.photoUrl }}
            x={17.8}
            y={5.8}
            width={18.4}
            height={18.4}
            preserveAspectRatio="xMidYMid slice"
            clipPath="url(#face)"
          />
        ) : null}
        <Line text={card.name} y={30.2} size={4.2} color={NAVY} />
        <Rect x={(WIDTH - pill) / 2} y={32.4} width={pill} height={5} rx={2.5} fill={brand.orange} />
        <Line text={work.shown} y={36} size={work.size} color={NAVY} width={WIDTH - 14} />
        <Line text={card.villa} y={41.6} size={3} color={NAVY} />
        <Line text={card.phone} y={45.8} size={3} color={NAVY} />
        <G x={11.5} y={47.4}>
          <Svg width={31} height={31} viewBox={qrBox(qr.size)}>
            <Path d={qr.path} fill="#000000" />
          </Svg>
        </G>
        <Rect y={79.4} width={WIDTH} height={6.6} fill={NAVY} />
        <Line text={`${card.code} · ${words.validUntil}`} y={83.7} size={2.8} color={brand.white} />
      </Svg>
    </View>
  );
}
