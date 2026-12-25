/**
 * Amenity cover art
 * -----------------------------------------------------------------
 * The facilities catalogue is image-led: every card leads with a cover.
 * Communities rarely upload a photo for each facility, so this module
 * resolves a cover for any amenity:
 *
 *   1. the facility's own uploaded photo, when it has one;
 *   2. bundled photography, where it genuinely depicts that facility
 *      (pool, clubhouse, event hall) — never a stand-in that lies about
 *      what the resident will walk into;
 *   3. otherwise a designed duotone tile carrying the facility's glyph.
 *
 * Bundled art keeps the grid working offline and avoids depending on an
 * image host.
 */
import type { ImageSourcePropType } from 'react-native';
import {
  Baby,
  Building2,
  Dumbbell,
  Flower2,
  Gamepad2,
  Laptop,
  PartyPopper,
  Trophy,
  Waves,
  type LucideIcon,
} from 'lucide-react-native';

const PHOTO_POOL = require('@/assets/images/banners/photo_amenities.jpg');
const PHOTO_CLUBHOUSE = require('@/assets/images/banners/photo_community.jpg');
const PHOTO_HALL = require('@/assets/images/banners/photo_directory.jpg');

export interface AmenityCover {
  /** Bundled photograph to lead with, or null when the tile is drawn. */
  photo: ImageSourcePropType | null;
  /** Glyph for the drawn tile, and for the loading placeholder. */
  glyph: LucideIcon;
}

interface CoverRule {
  match: RegExp;
  photo?: ImageSourcePropType;
  glyph: LucideIcon;
}

/**
 * Ordered most specific first; matched against the facility's name and
 * type together, so "Rooftop Pool Deck" and type `pool` both land here.
 */
const RULES: CoverRule[] = [
  { match: /pool|swim|aqua/, photo: PHOTO_POOL, glyph: Waves },
  { match: /hall|banquet|event|party|function/, photo: PHOTO_HALL, glyph: PartyPopper },
  { match: /clubhouse|lounge|club house/, photo: PHOTO_CLUBHOUSE, glyph: Building2 },
  { match: /gym|fitness|workout|cardio/, glyph: Dumbbell },
  { match: /yoga|wellness|spa|meditat/, glyph: Flower2 },
  { match: /co-?work|workspace|desk|office|business/, glyph: Laptop },
  { match: /game|carrom|chess|billiard|snooker|table tennis|indoor/, glyph: Gamepad2 },
  { match: /child|kid|play|toddler|cr[eè]che/, glyph: Baby },
  { match: /court|tennis|badminton|basket|cricket|turf|sport/, glyph: Trophy },
];

/** Resolve the cover art for one facility. */
export function getAmenityCover(name?: string | null, type?: string | null): AmenityCover {
  const haystack = `${name ?? ''} ${type ?? ''}`.toLowerCase();
  const rule = RULES.find((r) => r.match.test(haystack));
  return { photo: rule?.photo ?? null, glyph: rule?.glyph ?? Building2 };
}

export default getAmenityCover;
