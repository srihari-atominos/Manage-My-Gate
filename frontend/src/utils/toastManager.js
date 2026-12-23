import toast from 'react-hot-toast'

let currentToastId = null

const toastManager = {
  error: (message) => {
    if (currentToastId) {
      toast.dismiss(currentToastId)
    }
    currentToastId = toast.error(message, {
      duration: 3500,
    })
    return currentToastId
  },

  success: (message) => {
    if (currentToastId) {
      toast.dismiss(currentToastId)
    }
    currentToastId = toast.success(message, {
      duration: 3500,
    })
    return currentToastId
  },

  info: (message) => {
    if (currentToastId) {
      toast.dismiss(currentToastId)
    }
    currentToastId = toast(message, {
      duration: 3500,
      icon: 'ℹ️',
    })
    return currentToastId
  },

  dismiss: (id) => {
    if (id) {
      toast.dismiss(id)
    } else if (currentToastId) {
      toast.dismiss(currentToastId)
    }
    currentToastId = null
  },

  dismissAll: () => {
    toast.dismiss()
    currentToastId = null
  },
}

export default toastManager
