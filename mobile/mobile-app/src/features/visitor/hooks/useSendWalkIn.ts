import { useState } from 'react';
import * as Crypto from 'expo-crypto';
import { useSelector } from 'react-redux';
import { selectActiveOrgId, selectAuthUser } from '@/src/features/auth/store/authSelectors';
import type { SelectedWalkInDestination } from '@/src/features/visitor/components/guard/WalkInDestinationChips';
import type { VisitorPhotoFile } from '@/src/features/visitor/components/guard/VisitorPhotoCapture';
import { useVisitorPass } from '@/src/features/visitor/hooks/useVisitorPass';
import { isGateOfflineNow } from '@/src/features/visitor/offline/useOfflineGate';
import { queueWalkIn } from '@/src/features/visitor/offline/walkInQueue';
import visitorService from '@/src/features/visitor/services/visitorService';
import type { CardPhotos, WalkInDetails } from '@/src/features/visitor/utils/walkInTypes';
import { uploadCardPhotos, type CardIds } from '@/src/features/visitor/utils/uploadCardPhotos';
import { useTranslation } from '@/src/utils/i18n';

export interface WalkInEntry {
  visitorName: string;
  phone?: string;
  destinations: SelectedWalkInDestination[];
  vehicleType?: string;
  vehicleNumber?: string;
  purpose?: string;
  idProofType?: string;
  idProofNumber?: string;
  photo?: VisitorPhotoFile | null;
  walkIn: WalkInDetails;
  cards?: CardPhotos;
}

/** `saved` means it is on this phone and has not reached the flat yet. */
export type WalkInResult = { ok: true; saved: boolean } | { ok: false; message: string };

export function walkInPayload(entry: WalkInEntry, orgId: string, gateName: string, photoUrl?: string, cardIds?: CardIds) {
  return {
    orgId,
    destinations: entry.destinations.map((d) => ({
      villaId: d.villaId,
      ...(d.residentId ? { residentId: d.residentId } : {}),
    })),
    entryType: 'WALK_IN',
    gateName,
    snapshot: {
      visitorName: entry.visitorName,
      phone: entry.phone,
      idProofType: entry.idProofType,
      idProofNumber: entry.idProofNumber,
      vehicleType: entry.vehicleType,
      vehicleNumber: entry.vehicleNumber,
      purpose: entry.purpose,
      photoUrl,
    },
    walkIn: { ...entry.walkIn, ...cardIds },
  };
}

/** Asks the flat about a visitor, or keeps the request on the phone when the server cannot be reached. */
export function useSendWalkIn() {
  const { t } = useTranslation();
  const orgId = useSelector(selectActiveOrgId);
  const user = useSelector(selectAuthUser) as any;
  const userId = String(user?.id || user?._id || '');
  const { submitWalkIn } = useVisitorPass();
  const [sending, setSending] = useState(false);

  const send = async (entry: WalkInEntry): Promise<WalkInResult> => {
    if (!orgId || !userId) return { ok: false, message: t('gate_sign_in_again', 'Sign in again.') };
    const gateName = t('default_gate_name', 'Main gate');
    const save = async (maybeSent: boolean): Promise<WalkInResult> => {
      const payload = { ...walkInPayload(entry, orgId, gateName, undefined, cardIds), ...(cardIds ? {} : { cards: entry.cards }) };
      await queueWalkIn({
        id: Crypto.randomUUID(),
        userId,
        orgId,
        payload: maybeSent ? { ...payload, maybeSent } : payload,
      });
      return { ok: true, saved: true };
    };

    let cardIds: CardIds | undefined;
    setSending(true);
    try {
      if (isGateOfflineNow()) return await save(false);
      let photoUrl: string | undefined;
      if (entry.photo) {
        try {
          const res: any = await visitorService.uploadVisitorPhoto(entry.photo);
          photoUrl = res?.photoUrl || res?.data?.photoUrl;
        } catch (error) {
          // The visitor should not wait at the gate because a picture failed.
          console.warn('[useSendWalkIn] Photo upload failed, sending without it:', error);
        }
      }
      if (entry.cards) {
        try {
          cardIds = await uploadCardPhotos(entry.cards);
        } catch {
          if (isGateOfflineNow()) return await save(false);
          return { ok: false, message: t('gate_card_failed', 'Could not send the ID card photos. Try again.') };
        }
      }
      try {
        await submitWalkIn(walkInPayload(entry, orgId, gateName, photoUrl, cardIds));
        return { ok: true, saved: false };
      } catch (error: any) {
        // The connection dropped while sending.
        if (isGateOfflineNow()) return await save(true);
        const body = error?.response?.data;
        return {
          ok: false,
          message: body?.details?.[0]?.message || body?.message || error?.message || t('gate_send_failed', 'Failed to send request.'),
        };
      }
    } finally {
      setSending(false);
    }
  };

  return { send, sending };
}
