import apiClient from '../../../services/apiClient.js'

const sosService = {
  async getActiveAlerts() {
    const res = await apiClient.get('/sos-alerts/active')
    return res.data?.data || []
  },

  async listAlerts({ page = 1, limit = 20, status } = {}) {
    const res = await apiClient.get('/sos-alerts', { params: { page, limit, status } })
    return res.data
  },

  async acknowledgeAlert(id) {
    const res = await apiClient.patch(`/sos-alerts/${id}/acknowledge`)
    return res.data?.data
  },

  async resolveAlert(id, resolutionNotes = '') {
    const res = await apiClient.patch(`/sos-alerts/${id}/resolve`, { resolutionNotes })
    return res.data?.data
  },
}

export default sosService
