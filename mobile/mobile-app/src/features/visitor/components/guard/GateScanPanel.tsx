import React from 'react';
import { View } from 'react-native';
import { CheckCircle2, Search } from 'lucide-react-native';
import { TextInput } from '@/components/forms/TextInput';
import { ScanTileArt } from '@/components/hardware/ScanTileArt';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { EnterView, brand, useTheme } from '@/lib/theme';
import { PressableScale } from '@/lib/theme/motion';
import type { GateConsole } from '@/src/features/visitor/hooks/useGateConsole';
import { useUiPersona } from '@/src/features/persona/useUiPersona';
import { GateScanCards } from './GateScanCards';
import { useTranslation } from '@/src/utils/i18n';
import { cn } from '@/lib/utils';

/** The last result, the two scanners, and typing a code by hand. The parent supplies the gap. */
export function GateScanPanel({ gate }: { gate: GateConsole }) {
  return (
    <>
      <GateScanners gate={gate} />
      <GateCodeEntry gate={gate} />
    </>
  );
}

/** The last result and the two scanners, each opening full screen. For guards, `children` join the scanners' row. */
export function GateScanners({ gate, children }: { gate: GateConsole; children?: React.ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const isGuard = useUiPersona() === 'guard';
  const { openQrScanner, setFaceScannerOpen, statusMessage } = gate;

  return (
    <>
      {statusMessage && (
        <View className="flex-row items-center gap-3 rounded-2xl bg-primary/10 p-4">
          <CheckCircle2 size={18} color={colors.primaryInk} />
          <Text className={cn('flex-1 text-xs font-semibold text-foreground', isGuard && 'leading-5')}>{statusMessage}</Text>
        </View>
      )}
      {isGuard ? (
        <EnterView index={0}>
          <GateScanCards onQr={openQrScanner} onFace={() => setFaceScannerOpen(true)}>
            {children}
          </GateScanCards>
        </EnterView>
      ) : (
        <EnterView index={1} className="flex-row gap-3">
          <PressableScale
            scaleTo={0.96}
            onPress={openQrScanner}
            accessibilityRole="button"
            accessibilityLabel={t('open_qr_scanner', 'Open QR Scanner')}
            className="min-h-[11rem] flex-1 justify-between overflow-hidden rounded-3xl bg-navy p-4"
          >
            <View className="items-end">
              <ScanTileArt kind="qr" ink="rgba(255,255,255,0.92)" accent={brand.orange} size={84} />
            </View>
            <View>
              <Text className="text-lg font-bold tracking-tight text-white">{t('qr_scan', 'QR Scan')}</Text>
              <Text className="mt-0.5 text-2xs font-medium text-white/70">{t('qr_scan_sub', 'Visitor & staff passes')}</Text>
            </View>
          </PressableScale>
          <PressableScale
            scaleTo={0.96}
            onPress={() => setFaceScannerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t('gate_face_scan', 'Face Scan')}
            className="min-h-[11rem] flex-1 justify-between overflow-hidden rounded-3xl bg-primary p-4"
          >
            <View className="items-end">
              <ScanTileArt kind="face" ink={brand.navy} accent={brand.white} size={84} />
            </View>
            <View>
              <Text className="text-lg font-bold tracking-tight" style={{ color: brand.navy }}>{t('gate_face_scan', 'Face Scan')}</Text>
              <Text className="mt-0.5 text-2xs font-medium" style={{ color: brand.navy, opacity: 0.7 }}>{t('face_scan_sub', 'Visitors & staff')}</Text>
            </View>
          </PressableScale>
        </EnterView>
      )}
    </>
  );
}

/** Typing a pass code by hand, for when a code will not scan. */
export function GateCodeEntry({ gate }: { gate: GateConsole }) {
  const { t } = useTranslation();
  const isGuard = useUiPersona() === 'guard';
  const { handleVerifyPass, passCode, setPassCode, loading } = gate;
  return (
    <EnterView index={2} className={cn('rounded-3xl bg-card border border-border shadow-sm', isGuard ? 'gap-1 px-4 pb-4 pt-3' : 'gap-3 p-4')}>
      <Text className={cn('text-sm font-bold text-foreground', isGuard && 'leading-6')}>
        {isGuard ? t('gate_enter_code', 'Enter code') : t('enter_code_manually', 'Enter code manually')}
      </Text>
      <View className="flex-row items-center gap-2">
        <View className="min-w-0 flex-1">
          <TextInput
            accessibilityLabel={t('enter_6_digit_pin_plate_or_name', 'Enter 6-digit PIN, Plate, or Name...')}
            value={passCode}
            onChangeText={setPassCode}
            placeholder={
              isGuard
                ? t('gate_code_hint', 'PIN, plate or name')
                : t('enter_6_digit_pin_plate_or_name', 'Enter 6-digit PIN, Plate, or Name...')
            }
            keyboardType="default"
            leftIcon={Search}
            className={isGuard ? 'min-h-14' : undefined}
            inputClassName={isGuard ? 'text-base' : 'font-mono text-sm tracking-wider'}
            autoCorrect={isGuard ? false : undefined}
            returnKeyType={isGuard ? 'search' : undefined}
            onSubmitEditing={() => handleVerifyPass()}
          />
        </View>
        <Button
          variant="default"
          onPress={() => handleVerifyPass()}
          disabled={loading || !passCode.trim()}
          className={cn(isGuard ? 'h-14 max-w-[7.5rem] px-4' : 'h-[3.25rem] px-5')}
          accessibilityLabel={t('search_pass_code', 'Verify pass code')}
        >
          {isGuard ? t('gate_short_verify', 'Verify') : t('verify', 'Verify')}
        </Button>
      </View>
    </EnterView>
  );
}
