import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { usePlayer } from '../context/PlayerContext'
import { albumsAPI, songsAPI } from '../services/api'
import { formatDuration } from '../utils/format'
import './HomePage.css'

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #667eea, #764ba2)',
  'linear-gradient(135deg, #f093fb, #f5576c)',
  'linear-gradient(135deg, #4facfe, #00f2fe)',
  'linear-gradient(135deg, #43e97b, #38f9d7)',
  'linear-gradient(135deg, #fa709a, #fee140)',
  'linear-gradient(135deg, #a18cd1, #fbc2eb)',
]

export default function HomePage() {
  const { user, userProfile } = useAuth()
  const { playSong, currentSong, isPlaying } = usePlayer()
  const [albums, setAlbums] = useState([])
  const [songs, setSongs] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([
      albumsAPI.getAll({ skip: 0, limit: 6 }).catch(() => ({ data: [] })),
      songsAPI.getAll({ skip: 0, limit: 10 }).catch(() => ({ data: [] })),
    ])
      .then(([albumsRes, songsRes]) => {
        if (!active) return
        setAlbums(Array.isArray(albumsRes.data) ? albumsRes.data : [])
        setSongs(Array.isArray(songsRes.data) ? songsRes.data : [])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const albumById = useMemo(() => {
    const map = new Map()
    albums.forEach((a) => map.set(a.id, a))
    return map
  }, [albums])

  const enrichedSongs = useMemo(
    () =>
      songs.map((s) => {
        const album = s.album_id ? albumById.get(s.album_id) : null
        return {
          ...s,
          albumName: album?.name || null,
          artistName: album?.artist || null,
        }
      }),
    [songs, albumById]
  )

  const displayName = userProfile?.full_name || user?.username

  return (
    <div className="home-wrapper">
      {!user ? (
        <LandingHero />
      ) : (
        <div className="home-page home-hero-wrap">
          <header className="home-hero">
            <div className="home-hero-content">
              <h1>
                Good {getGreeting()}, <span className="accent">{displayName}</span>
              </h1>
              <p>Explore the latest albums and tracks, or manage your releases.</p>
            </div>
            <div className="home-hero-actions">
              <Link to="/songs" className="btn btn-outline">
                Browse Songs
              </Link>
              {user.role === 'CREATOR' && (
                <Link to="/studio" className="btn btn-primary">
                  Open Creator Studio
                </Link>
              )}
            </div>
          </header>
        </div>
      )}

      <div className="home-page">
        <section className="home-section">
          <div className="section-header">
            <h2>Latest Albums</h2>
            <Link to="/albums" className="section-link">
              View all →
            </Link>
          </div>

          {loading ? (
            <div className="home-loading">
              <div className="spinner" />
            </div>
          ) : albums.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state-icon">💿</span>
              <h3>No albums published yet</h3>
              <p>Albums created by artists will appear here.</p>
              {user?.role === 'CREATOR' && (
                <Link to="/studio" className="btn btn-primary btn-sm">
                  Create Your First Album
                </Link>
              )}
            </div>
          ) : (
            <div className="playlist-grid">
              {albums.map((album, idx) => (
                <Link
                  key={album.id}
                  to={`/albums/${album.id}`}
                  className="playlist-card"
                  style={{ background: COVER_GRADIENTS[idx % COVER_GRADIENTS.length] }}
                >
                  {album.cover_image_url ? (
                    <img
                      src={album.cover_image_url}
                      alt={album.name}
                      className="playlist-card-cover"
                    />
                  ) : (
                    <div className="playlist-card-icon">♬</div>
                  )}
                  <div className="playlist-card-meta">
                    <h3>{album.name}</h3>
                    <p>{album.artist}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="home-section">
          <div className="section-header">
            <h2>Fresh Tracks</h2>
            <Link to="/songs" className="section-link">
              Explore library →
            </Link>
          </div>

          {loading ? (
            <div className="home-loading">
              <div className="spinner" />
            </div>
          ) : enrichedSongs.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state-icon">🎵</span>
              <h3>No songs available yet</h3>
              <p>Tracks uploaded by creators will show up here.</p>
              {user?.role === 'CREATOR' && (
                <Link to="/studio" className="btn btn-primary btn-sm">
                  Upload a Track
                </Link>
              )}
            </div>
          ) : (
            <div className="track-list">
              <div className="track-list-header">
                <span className="track-num">#</span>
                <span className="track-title">Title</span>
                <span className="track-album">Album / Genre</span>
                <span className="track-duration">⏱</span>
              </div>
              {enrichedSongs.map((track, i) => {
                const isCurrent = currentSong?.id === track.id
                const hasAudio = Boolean(track.audio_storage_path)
                return (
                  <div
                    key={track.id}
                    className={`track-row ${isCurrent ? 'track-row-active' : ''}`}
                    onClick={() => playSong(track, enrichedSongs)}
                  >
                    <span className="track-num">
                      {isCurrent && isPlaying ? (
                        <span className="track-playing-icon">♫</span>
                      ) : hasAudio ? (
                        i + 1
                      ) : (
                        '—'
                      )}
                    </span>
                    <div className="track-info">
                      <Link
                        to={`/songs/${track.id}`}
                        className="track-title-link"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {track.title}
                      </Link>
                      <span className="track-artist">
                        {track.artistName || track.genre}
                        {!hasAudio && <span className="track-no-audio"> • Audio pending</span>}
                      </span>
                    </div>
                    <span className="track-album">
                      {track.albumName ? `${track.albumName} • ${track.genre}` : track.genre}
                    </span>
                    <span className="track-duration">
                      {formatDuration(track.duration_seconds)}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function LandingHero() {
  return (
    <div className="landing">
      <div className="landing-bg">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
      </div>
      <div className="landing-content">
        <h1 className="landing-title">
          Music for <span className="accent">every</span> moment
        </h1>
        <p className="landing-subtitle">
          Discover independent artists, explore curated albums, and stream lossless-ready
          releases — or launch your own Creator Studio.
        </p>
        <div className="landing-actions">
          <Link to="/register" className="btn btn-primary btn-lg">
            Get Started Free
          </Link>
          <Link to="/login" className="btn btn-outline btn-lg">
            Sign In
          </Link>
          <Link to="/songs" className="btn btn-ghost btn-lg">
            Browse Catalog
          </Link>
        </div>
      </div>
    </div>
  )
}

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'morning'
  if (h < 17) return 'afternoon'
  return 'evening'
}
