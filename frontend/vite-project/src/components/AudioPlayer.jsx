import { useState } from 'react'
import { Link } from 'react-router-dom'
import { usePlayer } from '../context/PlayerContext'
import { formatDuration } from '../utils/format'
import './AudioPlayer.css'

export default function AudioPlayer() {
  const {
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
    togglePlay,
    seekTo,
    setVolume,
    toggleMute,
    playNext,
    playPrev,
    clearError,
    closePlayer,
  } = usePlayer()

  const [showLyrics, setShowLyrics] = useState(false)

  if (!currentSong && !playerError) return null

  function handleSeek(e) {
    if (!duration) return
    const bar = e.currentTarget
    const rect = bar.getBoundingClientRect()
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    seekTo(pct * duration)
  }

  function handleVolume(e) {
    setVolume(parseFloat(e.target.value))
  }

  const effectiveVolume = isMuted ? 0 : volume
  const progressPct = duration > 0 ? Math.min(100, (progress / duration) * 100) : 0
  const hasPrev = currentIndex > 0
  const hasNext = currentIndex >= 0 && currentIndex < queue.length - 1

  return (
    <>
      {playerError && (
        <div className="player-error-toast" role="alert">
          <span>{playerError}</span>
          <button
            type="button"
            className="player-toast-close"
            onClick={clearError}
            aria-label="Dismiss error"
          >
            ✕
          </button>
        </div>
      )}

      {currentSong && showLyrics && currentSong.lyrics && (
        <div className="player-lyrics-drawer">
          <div className="player-lyrics-header">
            <div>
              <strong>{currentSong.title}</strong>
              <span>Lyrics</span>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowLyrics(false)}
            >
              Close
            </button>
          </div>
          <pre className="player-lyrics-body">{currentSong.lyrics}</pre>
        </div>
      )}

      {currentSong && (
        <div className="audio-player">
          <div className="player-inner">
            {/* Left — Song Info */}
            <div className="player-song-info">
              <div className="player-song-icon">♫</div>
              <div className="player-song-text">
                <Link to={`/songs/${currentSong.id}`} className="player-song-title">
                  {currentSong.title}
                </Link>
                <span className="player-song-artist">
                  {currentSong.albumName
                    ? `${currentSong.artistName || currentSong.genre} • ${currentSong.albumName}`
                    : currentSong.genre}
                </span>
              </div>
            </div>

            {/* Center — Controls + Progress */}
            <div className="player-center">
              <div className="player-controls">
                <button
                  type="button"
                  className="player-btn"
                  onClick={playPrev}
                  disabled={!hasPrev && progress <= 3}
                  title="Previous"
                >
                  ⏮
                </button>
                <button
                  type="button"
                  className="player-btn player-btn-play"
                  onClick={togglePlay}
                  disabled={isLoadingTrack}
                  title={isPlaying ? 'Pause' : 'Play'}
                >
                  {isLoadingTrack ? <span className="spinner-sm" /> : isPlaying ? '⏸' : '▶'}
                </button>
                <button
                  type="button"
                  className="player-btn"
                  onClick={playNext}
                  disabled={!hasNext}
                  title="Next"
                >
                  ⏭
                </button>
              </div>
              <div className="player-progress-row">
                <span className="player-time">{formatDuration(progress)}</span>
                <div className="player-progress-bar" onClick={handleSeek}>
                  <div className="player-progress-fill" style={{ width: `${progressPct}%` }} />
                  <div className="player-progress-thumb" style={{ left: `${progressPct}%` }} />
                </div>
                <span className="player-time">{formatDuration(duration)}</span>
              </div>
            </div>

            {/* Right — Lyrics, Volume & Close */}
            <div className="player-right">
              {currentSong.lyrics && (
                <button
                  type="button"
                  className={`btn btn-ghost btn-sm ${showLyrics ? 'lyrics-active' : ''}`}
                  onClick={() => setShowLyrics((v) => !v)}
                  title="Toggle lyrics"
                >
                  Lyrics
                </button>
              )}
              <div className="player-volume">
                <button
                  type="button"
                  className="player-volume-icon"
                  onClick={toggleMute}
                  title={isMuted ? 'Unmute' : 'Mute'}
                >
                  {effectiveVolume === 0 ? '🔇' : effectiveVolume < 0.5 ? '🔉' : '🔊'}
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={effectiveVolume}
                  onChange={handleVolume}
                  className="player-volume-slider"
                  aria-label="Volume"
                />
              </div>
              <button
                type="button"
                className="player-btn player-close-btn"
                onClick={closePlayer}
                title="Close player"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
