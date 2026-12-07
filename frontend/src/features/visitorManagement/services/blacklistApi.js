import axios from '../../../services/apiClient'

/**
 * BlacklistAPI
 *
 * Frontend service layer to handle API communications for blocklist settings.
 */
export const BlacklistAPI = {
  /**
   * Block a profile.
   * @param {Object} payload - Banned profile details.
   * @returns {Promise<Object>} The API response.
   */
  addToBlacklist: async (payload) => {
    return await axios.post('/blacklist', payload)
  },

  /**
   * Upload the photo of a person being blocked. Returns the stored photo path to send as `photoUrl`
   * when the block is created.
   * @param {File} file - JPEG, PNG or WebP image, up to 5 MB.
   * @returns {Promise<string>} Stored photo path (/uploads/visitors/...).
   */
  uploadPhoto: async (file) => {
    const formData = new FormData()
    formData.append('photo', file, file.name)
    const res = await axios.post('/visitor-log/photo', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    const photoUrl = res?.data?.data?.photoUrl || res?.data?.photoUrl || res?.photoUrl
    if (!photoUrl) throw new Error('Photo upload did not return a file path.')
    return photoUrl
  },

  /**
   * Fetch all banned records for an organization.
   * @param {string} orgId - Organization ID.
   * @param {Object} [params] - Pagination options.
   * @returns {Promise<Object>} The API response.
   */
  getBlacklist: async (orgId, params) => {
    return await axios.get(`/blacklist/org/${orgId}`, { params })
  },

  /**
   * Check if credentials match any active block rules.
   * @param {string} orgId - Organization ID.
   * @param {Object} query - Name, plate or phone.
   * @returns {Promise<Object>} The API response.
   */
  checkMatch: async (orgId, query) => {
    return await axios.get(`/blacklist/org/${orgId}/check-match`, { params: query })
  },

  /**
   * Remove a profile block.
   * @param {string} id - The blacklist entry ID.
   * @returns {Promise<Object>} The API response.
   */
  removeFromBlacklist: async (id) => {
    return await axios.delete(`/blacklist/${id}`)
  },
}

export default BlacklistAPI
