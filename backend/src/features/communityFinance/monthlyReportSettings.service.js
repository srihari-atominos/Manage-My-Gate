import mongoose from 'mongoose';
import HttpError from '../../utils/httpError.utils.js';
import orgMembershipService from '../orgMembership/orgMembership.services.js';
import Settings from './monthlyReportSettings.model.js';

export const MAX_EXTRA_EMAILS = 20;
const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;

export const DEFAULT_SETTINGS = Object.freeze({
  enabled: true,
  recipientMode: 'ALL_ADMINS',
  recipientUserIds: [],
  extraEmails: [],
  formats: ['pdf'],
  include: { summary: true, topDefaulters: true, outstandingDues: true },
});

const idStr = (v) => String(v?._id || v || '');

export const listAdminCandidates = async (orgId) => {
  const admins = (await orgMembershipService.getCommunityAdmins(orgId)) || [];
  const seen = new Set();
  return admins
    .filter((a) => a.userId && a.email)
    .map((a) => ({ userId: idStr(a.userId), name: a.name || a.email, email: a.email }))
    .filter((a) => (seen.has(a.userId) ? false : seen.add(a.userId)));
};

const normalise = (doc) => ({
  enabled: doc?.enabled ?? DEFAULT_SETTINGS.enabled,
  recipientMode: doc?.recipientMode ?? DEFAULT_SETTINGS.recipientMode,
  recipientUserIds: (doc?.recipientUserIds || []).map(idStr),
  extraEmails: doc?.extraEmails || [],
  formats: doc?.formats?.length ? doc.formats : [...DEFAULT_SETTINGS.formats],
  include: { ...DEFAULT_SETTINGS.include, ...(doc?.include?.toObject ? doc.include.toObject() : doc?.include || {}) },
});

export const getSettings = async (orgId) => {
  const doc = await Settings.findOne({ orgId }).lean();
  return normalise(doc);
};

/** Validates input and stores it. Unknown fields are ignored; bad values are rejected, never silently fixed. */
export const saveSettings = async (orgId, input = {}, actorId = null) => {
  const next = {};
  if (input.enabled !== undefined) {
    if (typeof input.enabled !== 'boolean') throw new HttpError(400, 'enabled must be true or false.');
    next.enabled = input.enabled;
  }
  if (input.recipientMode !== undefined) {
    if (!['ALL_ADMINS', 'SELECTED'].includes(input.recipientMode)) throw new HttpError(400, 'recipientMode must be ALL_ADMINS or SELECTED.');
    next.recipientMode = input.recipientMode;
  }
  if (input.recipientUserIds !== undefined) {
    if (!Array.isArray(input.recipientUserIds)) throw new HttpError(400, 'recipientUserIds must be a list.');
    const candidates = await listAdminCandidates(orgId);
    const allowed = new Set(candidates.map((c) => c.userId));
    const ids = [...new Set(input.recipientUserIds.map(String))];
    const stranger = ids.find((id) => !allowed.has(id) || !mongoose.isValidObjectId(id));
    if (stranger) throw new HttpError(400, 'Only community admins of this community can be chosen as recipients.');
    next.recipientUserIds = ids;
  }
  if (input.extraEmails !== undefined) {
    if (!Array.isArray(input.extraEmails)) throw new HttpError(400, 'extraEmails must be a list.');
    const emails = [...new Set(input.extraEmails.map((e) => String(e).trim().toLowerCase()).filter(Boolean))];
    if (emails.length > MAX_EXTRA_EMAILS) throw new HttpError(400, `You can add at most ${MAX_EXTRA_EMAILS} extra email addresses.`);
    const bad = emails.find((e) => !EMAIL_RE.test(e));
    if (bad) throw new HttpError(400, `"${bad}" is not a valid email address.`);
    next.extraEmails = emails;
  }
  if (input.formats !== undefined) {
    if (!Array.isArray(input.formats) || !input.formats.length || input.formats.some((f) => !['pdf', 'xlsx'].includes(f))) {
      throw new HttpError(400, 'Choose at least one attachment format: pdf, xlsx.');
    }
    next.formats = [...new Set(input.formats)];
  }
  if (input.include !== undefined) {
    if (!input.include || typeof input.include !== 'object') throw new HttpError(400, 'include must be an object.');
    ['summary', 'topDefaulters', 'outstandingDues'].forEach((k) => {
      if (input.include[k] !== undefined) {
        if (typeof input.include[k] !== 'boolean') throw new HttpError(400, `include.${k} must be true or false.`);
        next[`include.${k}`] = input.include[k];
      }
    });
  }

  // With "selected" mode there must be somebody to send to, or the report would silently go nowhere.
  const merged = normalise({ ...(await Settings.findOne({ orgId }).lean()), ...Object.fromEntries(Object.entries(next).filter(([k]) => !k.includes('.'))) });
  if (merged.enabled && merged.recipientMode === 'SELECTED' && !merged.recipientUserIds.length && !merged.extraEmails.length) {
    throw new HttpError(400, 'Choose at least one person or email address, or switch to "All community admins".');
  }

  const doc = await Settings.findOneAndUpdate({ orgId }, { $set: { ...next, updatedBy: actorId } }, { upsert: true, new: true, setDefaultsOnInsert: true }).lean();
  return normalise(doc);
};

/** The email addresses this community's report goes to, given its settings. */
export const resolveRecipients = async (orgId, settings) => {
  const candidates = await listAdminCandidates(orgId);
  const chosen = settings.recipientMode === 'SELECTED' ? candidates.filter((c) => settings.recipientUserIds.includes(c.userId)) : candidates;
  const emails = new Set(chosen.map((c) => c.email.toLowerCase()));
  settings.extraEmails.forEach((e) => emails.add(e)); // extra addresses are added in both modes
  return [...emails];
};
