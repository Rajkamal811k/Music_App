/**
 * Format seconds into M:SS display string.
 */
export function formatDuration(seconds) {
  if (seconds === null || seconds === undefined || !isFinite(seconds) || seconds <= 0) {
    return '0:00'
  }
  const total = Math.floor(seconds)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

/**
 * Format ISO date or datetime string into readable date.
 */
export function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

/**
 * Convert blank strings to null for nullable OpenAPI fields.
 */
export function nullableString(value) {
  if (value === null || value === undefined) return null
  const trimmed = String(value).trim()
  return trimmed.length > 0 ? trimmed : null
}

/**
 * Extract human-readable error message from FastAPI / Pydantic responses.
 */
export function extractApiError(err, fallback = 'Something went wrong. Please try again.') {
  if (!err) return fallback
  const status = err.response?.status
  const detail = err.response?.data?.detail

  if (typeof detail === 'string' && detail.trim()) {
    return detail
  }

  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item) => {
        const field = Array.isArray(item.loc)
          ? item.loc.filter((part) => part !== 'body').join('.')
          : ''
        return field ? `${field}: ${item.msg}` : item.msg
      })
      .join(' • ')
  }

  if (status === 413) {
    return 'File is too large. Please upload a smaller MP3 file.'
  }
  if (status === 401) {
    return 'Authentication required. Please sign in.'
  }
  if (status === 403) {
    return 'You do not have permission to perform this action.'
  }
  if (!err.response && err.message) {
    return err.message
  }

  return fallback
}

/**
 * Read MP3 duration in integer seconds using browser Audio metadata.
 */
export function readAudioDuration(file) {
  return new Promise((resolve) => {
    if (!file) {
      resolve(null)
      return
    }
    const objectUrl = URL.createObjectURL(file)
    const audio = new Audio()
    audio.preload = 'metadata'

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl)
      audio.removeAttribute('src')
    }

    audio.onloadedmetadata = () => {
      const secs = Number.isFinite(audio.duration) && audio.duration > 0
        ? Math.max(1, Math.round(audio.duration))
        : null
      cleanup()
      resolve(secs)
    }

    audio.onerror = () => {
      cleanup()
      resolve(null)
    }

    audio.src = objectUrl
  })
}
