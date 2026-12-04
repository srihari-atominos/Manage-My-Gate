import React from 'react';
import { ListCard } from '@/components/ui/ListCard';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { StatusBadge, StatusVariant } from '@/components/ui/StatusBadge';
import { useTranslation } from '@/src/utils/i18n';
import { VisitorPass } from '../store/visitorPassSlice';
import { QrCode } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';

interface VisitorPassCardProps {
  pass: VisitorPass;
  onPress: (pass: VisitorPass) => void;
  onShowQR: (pass: VisitorPass) => void;
  villaBadge?: string;
  isInside?: boolean;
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
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

export const VisitorPassCard: React.FC<VisitorPassCardProps> = ({
  pass,
  onPress,
  onShowQR,
  villaBadge,
  isInside,
}) => {
  const { t, translateText } = useTranslation();
  const { colors } = useTheme();
  const visitorDetails = (pass as any).visitorDetails || (pass as any).rawPass?.visitorDetails || {};
  const visitorName = pass.visitorName || visitorDetails.name || t('guest_visitor', 'Guest Visitor');
  const phone = pass.phone || visitorDetails.phone || '';
  const vObj = (pass as any).villaId;
  const unitNum = vObj?.unitNumber || vObj?.villaNumber || (pass as any).villaNumber || (pass as any).villaName || (pass as any).villaId?.name || (pass as any).villaId?.number;
  const block = vObj?.blockOrBuilding || vObj?.block ? ` (${vObj.blockOrBuilding || vObj.block})` : '';
  const resolvedVilla = unitNum ? `${t('villa_label', 'Villa')} ${unitNum}${block}` : ((pass as any).passType === 'ADMIN_GUEST' || !vObj ? t('community_common_area', 'Community / Common Area') : '');
  const displayVilla = villaBadge || resolvedVilla;

  const subtitleParts = [];
  if (displayVilla) subtitleParts.push(displayVilla);
  if (phone) subtitleParts.push(`Ph: ${phone}`);
  else if (pass.purpose) subtitleParts.push(`${t('for_purpose', 'For:')} ${translateText(pass.purpose)}`);
  else subtitleParts.push(`${t('code_label', 'Code:')} ${pass.code || (typeof pass._id === 'string' ? pass._id.slice(-6) : 'PASS')}`);

  const subtitle = subtitleParts.join(' • ');

  const badgeLabel = isInside ? 'INSIDE' : pass.status;
  const badgeVariant = mapPassStatusVariant(pass.status, isInside);
  const initials = getInitials(visitorName);

  return (
    <ListCard
      title={visitorName}
      subtitle={subtitle}
      leftAvatarFallback={initials}
      status={{
        label: badgeLabel,
        variant: badgeVariant,
      }}
      onPress={() => onPress(pass)}
      rightContent={
        <Button
          variant="outline"
          size="sm"
          onPress={(e: any) => {
            e?.stopPropagation?.();
            onShowQR(pass);
          }}
          hitSlop={8}
          accessibilityLabel={t('pass_code', 'Pass Code')}
          className="min-h-[36px] px-3 py-1.5 rounded-full border-primary/25 bg-primary/10"
        >
          <QrCode size={14} color={colors.primaryInk} />
          <Text className="text-2xs font-bold text-primary-ink">{t('pass_code', 'Pass Code')}</Text>
        </Button>
      }
    />
  );
};

export default VisitorPassCard;
