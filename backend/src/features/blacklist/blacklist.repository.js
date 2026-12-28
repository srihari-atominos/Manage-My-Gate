import mongoose from 'mongoose';
import { phoneVariants } from '../../utils/phone.utils.js';
import { stripIdProofPrefix } from '../../utils/aadhaar.utils.js';
import Blacklist from './blacklist.model.js';

const normalizePhone = (value) => String(value || '').replace(/\D/g, '');
const normalizeIdProof = (value) => stripIdProofPrefix(value).replace(/[\s-]/g, '').toUpperCase();
const normalizeName = (value) => String(value || '').trim().replace(/\s+/g, ' ');
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export class BlacklistRepository {
  /**
   * Add a profile to the blacklist database using an optional session.
   * @param {Object} data - Banned profile details.
   * @param {import('mongoose').ClientSession} [session] - Mongoose session.
   * @returns {Promise<Object>} The created blacklist entry.
   */
  async create(data, session = null) {
    const entry = new Blacklist(data);
    return await entry.save({ ...(session ? { session } : {}) });
  }

  /**
   * Remove a profile from the blacklist database by its ID.
   * @param {string} id - The blacklist entry ID.
   * @param {import('mongoose').ClientSession} [session] - Mongoose session.
   * @returns {Promise<Object|null>} The deleted document.
   */
  async deleteById(id, orgId, session = null) {
    // Scoped to the caller's community so one tenant can never remove another's entries.
    return await Blacklist.findOneAndDelete({ _id: id, orgId }, { ...(session ? { session } : {}) });
  }

  /** Whether any block record still points at this uploaded photo. */
  async isPhotoReferenced(photoUrl) {
    return Boolean(await Blacklist.exists({ photoUrl }));
  }

  /**
   * Find blacklist entry by any identifying value supplied for a visitor.
   * @param {string} orgId - Organization context.
   * @param {Object} criteria - Search parameters.
   * @returns {Promise<Object|null>} Match document.
   */
  async findMatch(orgId, { name, phone, idProofNumber, plate }) {
    const query = { orgId: new mongoose.Types.ObjectId(orgId) };
    const matches = [];

    const normalizedIdProof = normalizeIdProof(idProofNumber);
    const normalizedName = normalizeName(name);

    // The name alone never matches: many people share a name. Only phone, ID or plate identify a person.
    // Legacy entries saved without any identifier are the one exception (name is all we have).
    if (normalizedName && normalizedName !== '""') {
      matches.push({
        name: new RegExp(`^${escapeRegex(normalizedName)}$`, 'i'),
        phone: { $in: [null, ''] },
        idProofNumber: { $in: [null, ''] },
        plate: { $in: [null, ''] },
      });
    }
    if (phone && phone.trim() && phone.trim() !== '""') matches.push({ phone: { '$in': phoneVariants(phone) } });
    if (normalizedIdProof && normalizedIdProof !== '""') matches.push({ idProofNumber: normalizedIdProof });
    if (plate && plate.trim() && plate.trim() !== '—') matches.push({ plate: plate.trim().toUpperCase() });

    if (matches.length === 0) return null;
    query.$or = matches;

    return await Blacklist.findOne(query);
  }

  /** Entries of a community that have a stored face embedding (for guard look-alike warnings). */
  async findWithFaceEmbeddings(orgId) {
    return await Blacklist.find({
      orgId: new mongoose.Types.ObjectId(orgId),
      faceEmbedding: { $exists: true, $ne: null },
    })
      .select('+faceEmbedding name reason photoUrl')
      .lean();
  }

  /** True when a blacklisted entry carries this name (any phone) - the caller must then ask for a phone number. */
  async hasNameMatch(orgId, name) {
    const normalizedName = normalizeName(name);
    if (!normalizedName) return false;
    return Boolean(
      await Blacklist.exists({
        orgId: new mongoose.Types.ObjectId(orgId),
        name: new RegExp(`^${escapeRegex(normalizedName)}$`, 'i'),
      })
    );
  }

  /**
   * Fetch paginated list of banned profiles in an organization.
   * @param {string} orgId - The organization ID.
   * @param {number} [skip=0] - Number of items to skip.
   * @param {number} [limit=10] - Limit of items to return.
   * @param {import('mongoose').ClientSession} [session] - Optional session.
   * @returns {Promise<{ data: Object[], totalRecords: number }>}
   */
  async findByOrgPaginated(orgId, skip = 0, limit = 10, session = null) {
    const matchStage = {
      orgId: new mongoose.Types.ObjectId(orgId)
    };

    const pipeline = [
      { $match: matchStage },
      { $sort: { createdAt: -1 } },
      {
        $facet: {
          metadata: [{ $count: 'totalRecords' }],
          data: [
            { $skip: skip },
            { $limit: limit }
          ]
        }
      }
    ];

    const result = await Blacklist.aggregate(pipeline).session(session || null);
    const data = result[0]?.data || [];
    const totalRecords = result[0]?.metadata[0]?.totalRecords || 0;
    return { data, totalRecords };
  }
}

export default new BlacklistRepository();
