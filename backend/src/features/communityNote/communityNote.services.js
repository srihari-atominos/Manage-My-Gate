import communityNoteRepository from './communityNote.repository.js';
import communityNoteEvents from './communityNote.events.js';
import HttpError from '../../utils/httpError.utils.js';

/** The same note with the author's phone number left out. */
export const withoutPhone = (note) =>
  note?.memberData ? { ...note, phone: '', memberData: { ...note.memberData, phone: '' } } : note;

export const communityNoteService = {
  async createNote({ userId, orgId, text, category = 'GENERAL', emoji = 'message-square' }) {
    if (!text || typeof text !== 'string') {
      throw new Error('Note text is required');
    }
    const cleanText = text.trim();
    if (cleanText.length === 0) {
      throw new Error('Note text cannot be empty');
    }
    if (cleanText.length > 80) {
      throw new Error('Note text cannot exceed 80 characters');
    }

    // Sanitize category against allowed model enum values
    const allowedCategories = ['ACTIVITY', 'LOOKING_FOR', 'AVAILABLE', 'SOCIAL', 'HELP', 'INTRODUCTION', 'GENERAL'];
    const validCategory = allowedCategories.includes(category) ? category : 'GENERAL';

    // Deactivate previous active notes for user in org
    await communityNoteRepository.deactivateUserActiveNotes(userId, orgId);

    // 24-hour expiration calculation
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const createdNote = await communityNoteRepository.create({
      userId,
      orgId,
      text: cleanText,
      category: validCategory,
      emoji: emoji || 'message-square',
      expiresAt,
      isActive: true,
    });

    // Fetch fully enriched populated note with memberData and user details
    const populatedNote = await communityNoteRepository.findActiveByUserId(userId, orgId);
    const finalNote = populatedNote || createdNote;

    // This goes to every open app in the community, residents included.
    communityNoteEvents.emit('note:created', withoutPhone(finalNote));
    return finalNote;
  },

  async getMyActiveNote(userId, orgId) {
    return communityNoteRepository.findActiveByUserId(userId, orgId);
  },

  /** Phone numbers stay private: only security and community admins get other people's. */
  async getActiveNotes(orgId, { viewerId = null, seesEveryone = false } = {}) {
    const notes = await communityNoteRepository.findActiveByOrgId(orgId);
    if (seesEveryone) return notes;
    return notes.map((note) => (viewerId && note.userId === String(viewerId) ? note : withoutPhone(note)));
  },

  async deleteNote(noteId, userId, orgId = null) {
    const updated = await communityNoteRepository.deactivateById(noteId, userId, orgId);
    if (!updated) {
      throw new HttpError(404, 'Note not found or already expired');
    }
    communityNoteEvents.emit('note:expired', { noteId, userId, orgId: updated.orgId });
    return updated;
  },
};

export default communityNoteService;
