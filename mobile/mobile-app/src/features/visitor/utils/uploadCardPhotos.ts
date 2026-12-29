import visitorService from '../services/visitorService';
import type { CardPhotos } from './walkInTypes';

export type CardIds = { aadhaarFrontId?: string; aadhaarBackId?: string };

/** Uploads the sides that were taken. */
export async function uploadCardPhotos({ front, back }: CardPhotos): Promise<CardIds> {
  const [aadhaarFrontId, aadhaarBackId] = await Promise.all(
    [front, back].map((photo) => (photo ? visitorService.uploadWalkInCard(photo) : undefined))
  );
  return { aadhaarFrontId, aadhaarBackId };
}
