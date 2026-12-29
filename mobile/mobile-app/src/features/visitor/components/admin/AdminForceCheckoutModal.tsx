import React from 'react';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { useUiPersona } from '@/src/features/persona/useUiPersona';
import { useTranslation } from '@/src/utils/i18n';

interface AdminForceCheckoutModalProps {
  visible: boolean;
  visitorName?: string;
  loading?: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void> | void;
}

export const AdminForceCheckoutModal: React.FC<AdminForceCheckoutModalProps> = ({
  visible,
  visitorName = 'Visitor',
  loading = false,
  onClose,
  onConfirm,
}) => {
  const { t } = useTranslation();
  const isGuard = useUiPersona() === 'guard';
  const action = isGuard ? t('check_out', 'Check Out') : 'Force Check-Out';

  return (
    <ConfirmationModal
      visible={visible}
      variant="warning"
      title={action}
      message={
        isGuard
          ? t('gate_check_out_ask', 'Has {name} left? They will be marked as checked out.', { name: visitorName })
          : `Are you sure you want to manually check out ${visitorName}? This will mark the entry log as COMPLETED.`
      }
      confirmLabel={action}
      cancelLabel="Cancel"
      loading={loading}
      onCancel={onClose}
      onConfirm={() => onConfirm(isGuard ? 'Checked out by the guard from Logs' : 'Admin Emergency Force Checkout')}
    />
  );
};

export default AdminForceCheckoutModal;
