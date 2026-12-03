import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { songsAPI } from '../services/api'
import { extractApiError } from '../utils/format'

const PlayerContext = createContext(null)

export function PlayerProvider({ children }) {
  const audioRef = useRef(new Audio())
  const requestSeqRef = useRef(0)

  const [queue, setQueue] = useState([])
  const [currentIndex, setCurrentIndex] = useState(-1)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isLoadingTrack, setIsLoadingTrack] = useState(false)
  const [playerError, setPlayerError] = useState('')
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolumeState] = useState(0.8)
  const [isMuted, setIsMuted] = useState(false)

  const currentSong =
    currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null

  // Keep audio element volume/mute in sync
  useEffect(() => {
    audioRef.current.volume = isMuted ? 0 : volume
  }, [volume, isMuted])

  // Audio event listeners
  useEffect(() => {
    const audio = audioRef.current

    const onTimeUpdate = () => setProgress(audio.currentTime || 0)
    const onDurationChange = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration)
      }
    }
    const onEnded = () => {
      setCurrentIndex((prev) => {
        if (prev < queue.length - 1) {
          return prev + 1
        }
        setIsPlaying(false)
        return prev
      })
    }
    const onPlay = () => setIsPlaying(true)
    const onPause = () => setIsPlaying(false)
    const onError = () => {
      if (audio.src) {
        setIsLoadingTrack(false)
        setIsPlaying(false)
        setPlayerError('Unable to stream this audio file.')
      }
    }

    audio.addEventListener('timeupdate', onTimeUpdate)
    audio.addEventListener('durationchange', onDurationChange)
    audio.addEventListener('ended', onEnded)
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('error', onError)

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate)
      audio.removeEventListener('durationchange', onDurationChange)
      audio.removeEventListener('ended', onEnded)
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('error', onError)
    }
  }, [queue.length])

  // Load signed playback URL whenever currentSong changes
  useEffect(() => {
    const audio = audioRef.current

    if (!currentSong) {
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      setProgress(0)
      setDuration(0)
      setIsPlaying(false)
      setIsLoadingTrack(false)
      return
    }

    const seq = ++requestSeqRef.current
    const fallbackDuration = currentSong.duration_seconds || 0
    const songId = currentSong.id
    const hasAudio = Boolean(currentSong.audio_storage_path)
    const songTitle = currentSong.title

    if (!hasAudio) {
      audio.pause()
      Promise.resolve().then(() => {
        if (seq !== requestSeqRef.current) return
        setIsPlaying(false)
        setIsLoadingTrack(false)
        setPlayerError(`"${songTitle}" does not have an audio file uploaded yet.`)
      })
      return
    }

    const token = localStorage.getItem('access_token')
    if (!token) {
      audio.pause()
      Promise.resolve().then(() => {
        if (seq !== requestSeqRef.current) return
        setIsPlaying(false)
        setIsLoadingTrack(false)
        setPlayerError('Please sign in to stream tracks.')
      })
      return
    }

    Promise.resolve().then(() => {
      if (seq !== requestSeqRef.current) return
      setPlayerError('')
      setIsLoadingTrack(true)
      setProgress(0)
      setDuration(fallbackDuration)
    })

    songsAPI
      .getPlaybackUrl(songId)
      .then((res) => {
        if (seq !== requestSeqRef.current) return
        const { playback_url } = res.data
        audio.src = playback_url
        audio.load()
        return audio.play()
      })
      .catch((err) => {
        if (seq !== requestSeqRef.current) return
        setIsPlaying(false)
        setPlayerError(extractApiError(err, 'Failed to load playback URL.'))
      })
      .finally(() => {
        if (seq === requestSeqRef.current) {
          setIsLoadingTrack(false)
        }
      })
  }, [currentSong])

  const playSong = useCallback((song, songList = null) => {
    if (!song) return
    if (!song.audio_storage_path) {
      setPlayerError(`"${song.title}" has no MP3 uploaded yet.`)
      return
    }
    if (!localStorage.getItem('access_token')) {
      setPlayerError('Please sign in to stream songs.')
      return
    }

    const list = Array.isArray(songList) && songList.length > 0 ? songList : [song]
    const playableList = list.filter((item) => Boolean(item.audio_storage_path))
    const targetList = playableList.length > 0 ? playableList : [song]
    const idx = targetList.findIndex((s) => s.id === song.id)

    setPlayerError('')
    setQueue(targetList)
    setCurrentIndex(idx >= 0 ? idx : 0)
  }, [])

  const togglePlay = useCallback(() => {
    const audio = audioRef.current
    if (!currentSong) return
    if (audio.paused) {
      if (!audio.src && currentSong.audio_storage_path) {
        // Re-trigger playback if src failed earlier
        setQueue((q) => [...q])
        return
      }
      audio.play().catch(() => {})
    } else {
      audio.pause()
    }
  }, [currentSong])

  const seekTo = useCallback((time) => {
    if (!Number.isFinite(time)) return
    audioRef.current.currentTime = Math.max(0, time)
    setProgress(Math.max(0, time))
  }, [])

  const playNext = useCallback(() => {
    if (currentIndex < queue.length - 1) {
      setCurrentIndex((i) => i + 1)
    }
  }, [currentIndex, queue.length])

  const playPrev = useCallback(() => {
    if (audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0
      setProgress(0)
    } else if (currentIndex > 0) {
      setCurrentIndex((i) => i - 1)
    }
  }, [currentIndex])

  const setVolume = useCallback((v) => {
    const clamped = Math.max(0, Math.min(1, v))
    setVolumeState(clamped)
    if (clamped > 0) setIsMuted(false)
  }, [])

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => !prev)
  }, [])

  const clearError = useCallback(() => setPlayerError(''), [])

  const closePlayer = useCallback(() => {
    requestSeqRef.current += 1
    setQueue([])
    setCurrentIndex(-1)
    setPlayerError('')
  }, [])

  return (
    <PlayerContext.Provider
      value={{
        currentSong,
        queue,
        currentIndex,
        isPlaying,
        isLoadingTrack,
        playerError,
        progress,
        duration,
        volume,
        isMuted,
        playSong,
        togglePlay,
        seekTo,
        playNext,
        playPrev,
        setVolume,
        toggleMute,
        clearError,
        closePlayer,
      }}
    >
      {children}
    </PlayerContext.Provider>
  )
}

export function usePlayer() {
  const ctx = useContext(PlayerContext)
  if (!ctx) throw new Error('usePlayer must be used within PlayerProvider')
  return ctx
}
