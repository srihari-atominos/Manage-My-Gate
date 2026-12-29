import React from 'react';
import { View, Image } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { StatusBadge, StatusVariant } from '@/components/ui/StatusBadge';
import { useTranslation } from '@/src/utils/i18n';
import { usePassWording } from '@/src/features/visitor/utils/passWording';
import { VisitorPass } from '../store/visitorPassSlice';
import { QrCode } from 'lucide-react-native';
import { useTheme, PressableScale } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { getImageUrl } from '@/src/utils/imageUrl';
import { useResidentLook } from '@/src/features/persona/residentLook';
import { ResidentPassTicket } from './ResidentPassTicket';

interface VisitorPassCardProps {
  pass: VisitorPass;
  onPress: (pass: VisitorPass) => void;
  onShowQR: (pass: VisitorPass) => void;
  villaBadge?: string;
  isInside?: boolean;
  /** Render as a quiet well for use inside a white section panel. */
  flat?: boolean;
  className?: string;
}

const mapPassStatusVariant = (status: string, isInside?: boolean): StatusVariant => {
  if (isInside) return 'success';
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'PENDING':
      return 'warning';
    case 'REVOKED':
      return 'danger';
    case 'EXPIRED':
      return 'neutral';
    default:
      return 'neutral';
  }
};

const getInitials = (name?: string): string => {
  if (!name || !name.trim()) return 'VP';
  // "Mohan (Ola)" is MO, not "M(": punctuation never makes an initial.
  const parts = name.replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').trim().split(/\s+/);
  if (!parts[0]) return 'VP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

export const VisitorPassCard: React.FC<VisitorPassCardProps> = ({
  pass,
  onPress,
  onShowQR,
  villaBadge,
  isInside,
  flat = false,
  className,
}) => {
  const { t, translateText } = useTranslation();
  const word = usePassWording();
  const { colors } = useTheme();
  const residentLook = useResidentLook();
  const visitorDetails = (pass as any).visitorDetails || (pass as any).rawPass?.visitorDetails || {};
  const visitorName = pass.visitorName || visitorDetails.name || t('guest_visitor', 'Guest Visitor');
  const phone = pass.phone || visitorDetails.phone || '';
  const photoUrl = (pass as any).photoUrl || visitorDetails.photoUrl || '';
  const targetDestinations = Array.isArray((pass as any).targetDestinations)
    ? (pass as any).targetDestinations
    : Array.isArray((pass as any).rawPass?.targetDestinations)
    ? (pass as any).rawPass.targetDestinations
    : [];
  const arrivalMode =
    (pass as any).arrivalMode ||
    (pass as any).vehicleDetails?.arrivalMode ||
    (pass as any).rawPass?.vehicleDetails?.arrivalMode;
  const vehicleNo =
    (pass as any).vehicleNo ||
    (pass as any).vehicleDetails?.number ||
    (pass as any).rawPass?.vehicleDetails?.number;
  const vObj = (pass as any).villaId;
  const unitNum = vObj?.unitNumber || vObj?.villaNumber || (pass as any).villaNumber || (pass as any).villaName || (pass as any).villaId?.name || (pass as any).villaId?.number;
  const block = vObj?.blockOrBuilding || vObj?.block ? ` (${vObj.blockOrBuilding || vObj.block})` : '';
  const multiVillaLabel = targetDestinations.length > 0
    ? (() => {
        const uniqueLabels = targetDestinations
          .map((d: any) => d?.villaLabel)
          .filter(Boolean)
          .filter((v: string, idx: number, arr: string[]) => arr.indexOf(v) === idx);
        if (uniqueLabels.length > 1) return `${uniqueLabels[0]} +${uniqueLabels.length - 1}`;
        return uniqueLabels[0] || '';
      })()
    : '';
  const resolvedVilla = multiVillaLabel || (unitNum ? `${t('villa_label', 'Villa')} ${unitNum}${block}` : ((pass as any).passType === 'ADMIN_GUEST' || !vObj ? t('community_common_area', 'Community / Common Area') : ''));
  const displayVilla = villaBadge || resolvedVilla;

  const subtitleParts = [];
  if (displayVilla) subtitleParts.push(displayVilla);
  if (arrivalMode === 'BY_WALK') subtitleParts.push(t('by_walk', 'By Walk'));
  else if (vehicleNo) subtitleParts.push(vehicleNo);
  if (phone) subtitleParts.push(`Ph: ${phone}`);
  else if (pass.purpose) subtitleParts.push(`${t('for_purpose', 'For:')} ${translateText(pass.purpose)}`);
  else subtitleParts.push(`${t('code_label', 'Code:')} ${pass.code || (typeof pass._id === 'string' ? pass._id.slice(-6) : 'PASS')}`);

  const subtitle = subtitleParts.join(' • ');

  const badgeLabel = isInside ? 'INSIDE' : word(pass.status);
  const badgeVariant = mapPassStatusVariant(pass.status, isInside);
  const initials = getInitials(visitorName);

  if (residentLook) {
    return (
      <ResidentPassTicket
        pass={pass}
        name={translateText(visitorName)}
        photoUrl={photoUrl ? getImageUrl(photoUrl) : undefined}
        initials={initials}
        detail={translateText(subtitle)}
        badge={{ label: badgeLabel, variant: badgeVariant }}
        live={Boolean(isInside) || pass.status === 'ACTIVE' || pass.status === 'PENDING'}
        onPress={() => onPress(pass)}
        onShowCode={() => onShowQR(pass)}
        className={className}
      />
    );
  }

  return (
    <View
      className={cn(
        'gap-3',
        // `flat` sits inside a white panel: a bordered row rather than a grey well.
        flat ? 'rounded-2xl bg-card border border-border p-4' : 'rounded-3xl bg-card border border-border p-4 shadow-sm',
        className,
      )}
    >
      <PressableScale
        onPress={() => onPress(pass)}
        accessibilityRole="button"
        accessibilityLabel={translateText(visitorName)}
        className="flex-row items-center gap-3"
      >
        {photoUrl ? (
          <Image
            accessible
            accessibilityLabel={translateText(visitorName)}
            source={{ uri: getImageUrl(photoUrl) }}
            className="h-11 w-11 shrink-0 rounded-full bg-muted border border-border"
            resizeMode="cover"
          />
        ) : (
          <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10">
            <Text skipTranslate className="text-sm font-bold text-primary-ink">{initials}</Text>
          </View>
        )}

        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} className="text-sm font-bold text-foreground">
            {translateText(visitorName)}
          </Text>
          <Text numberOfLines={2} className="mt-0.5 text-xs font-medium text-muted-foreground">
            {translateText(subtitle)}
          </Text>
        </View>

        <StatusBadge label={badgeLabel} variant={badgeVariant} size="sm" />
      </PressableScale>

      <View className="flex-row items-center justify-end">
        <Button
          variant="secondary"
          size="sm"
          onPress={() => onShowQR(pass)}
          accessibilityLabel={t('pass_code', 'Pass Code')}
          className="px-4"
        >
          <QrCode size={14} color={colors.primaryInk} />
          <Text className="text-xs font-bold text-primary-ink">{t('pass_code', 'Pass Code')}</Text>
        </Button>
      </View>
    </View>
  );
};

export default VisitorPassCard;
