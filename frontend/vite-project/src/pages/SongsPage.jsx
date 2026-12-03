import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { usePlayer } from '../context/PlayerContext'
import { albumsAPI, songsAPI } from '../services/api'
import { extractApiError, formatDuration } from '../utils/format'
import './SongsPage.css'

const PAGE_SIZE = 20

export default function SongsPage() {
  const { user } = useAuth()
  const { playSong, currentSong, isPlaying } = usePlayer()

  const [songs, setSongs] = useState([])
  const [albums, setAlbums] = useState([])
  const [skip, setSkip] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [selectedGenre, setSelectedGenre] = useState('ALL')
  const [deletingId, setDeletingId] = useState(null)

  const loadData = useCallback(async (offset) => {
    setLoading(true)
    setError('')
    try {
      const [songsRes, albumsRes] = await Promise.all([
        songsAPI.getAll({ skip: offset, limit: PAGE_SIZE }),
        albumsAPI.getAll({ skip: 0, limit: 100 }).catch(() => ({ data: [] })),
      ])
      setSongs(Array.isArray(songsRes.data) ? songsRes.data : [])
      setAlbums(Array.isArray(albumsRes.data) ? albumsRes.data : [])
    } catch (err) {
      setError(extractApiError(err, 'Failed to load songs.'))
      setSongs([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData(skip)
  }, [skip, loadData])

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

  const genres = useMemo(() => {
    const set = new Set()
    enrichedSongs.forEach((s) => {
      if (s.genre) set.add(s.genre)
    })
    return ['ALL', ...Array.from(set).sort()]
  }, [enrichedSongs])

  const filteredSongs = useMemo(() => {
    const q = search.trim().toLowerCase()
    return enrichedSongs.filter((song) => {
      if (selectedGenre !== 'ALL' && song.genre !== selectedGenre) return false
      if (!q) return true
      return (
        song.title.toLowerCase().includes(q) ||
        song.genre.toLowerCase().includes(q) ||
        (song.albumName && song.albumName.toLowerCase().includes(q)) ||
        (song.artistName && song.artistName.toLowerCase().includes(q))
      )
    })
  }, [enrichedSongs, search, selectedGenre])

  async function handleDelete(e, song) {
    e.stopPropagation()
    if (!window.confirm(`Delete "${song.title}"?`)) return
    setDeletingId(song.id)
    setError('')
    try {
      await songsAPI.delete(song.id)
      setSongs((prev) => prev.filter((item) => item.id !== song.id))
    } catch (err) {
      setError(extractApiError(err, 'Failed to delete song.'))
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="songs-page">
      <header className="songs-header">
        <div className="songs-title-row">
          <div>
            <h1>Song Library</h1>
            <p className="songs-subtitle">Stream tracks uploaded by creators across Musify.</p>
          </div>
          {user?.role === 'CREATOR' && (
            <Link to="/studio" className="btn btn-primary btn-sm">
              + Upload Song
            </Link>
          )}
        </div>

        <div className="songs-controls">
          <div className="songs-search-wrap">
            <span className="search-icon">🔍</span>
            <input
              type="text"
              className="songs-search"
              placeholder="Filter by title, genre, album, or artist…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {genres.length > 1 && (
            <div className="genre-filters">
              {genres.map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`genre-pill ${selectedGenre === g ? 'active' : ''}`}
                  onClick={() => setSelectedGenre(g)}
                >
                  {g === 'ALL' ? 'All Genres' : g}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="songs-loading">
          <div className="spinner" />
        </div>
      ) : filteredSongs.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state-icon">🎵</span>
          <h2>No songs {search || selectedGenre !== 'ALL' ? 'matched' : 'available yet'}</h2>
          <p>
            {search || selectedGenre !== 'ALL'
              ? 'Try clearing your search or selecting a different genre.'
              : 'Creators can publish tracks from Creator Studio.'}
          </p>
        </div>
      ) : (
        <div className="track-list">
          <div className="songs-table-header">
            <span className="track-num">#</span>
            <span>Title</span>
            <span className="col-album">Album</span>
            <span className="col-genre">Genre</span>
            <span className="col-status">Audio</span>
            <span className="track-duration">⏱</span>
            <span className="col-actions" />
          </div>

          {filteredSongs.map((song, i) => {
            const isCurrent = currentSong?.id === song.id
            const hasAudio = Boolean(song.audio_storage_path)
            const canDelete = user && (user.role === 'ADMIN' || user.id === song.creator_id)

            return (
              <div
                key={song.id}
                className={`songs-table-row ${isCurrent ? 'track-row-active' : ''}`}
                onClick={() => playSong(song, filteredSongs)}
              >
                <span className="track-num">
                  {isCurrent && isPlaying ? (
                    <span className="track-playing-icon">♫</span>
                  ) : (
                    skip + i + 1
                  )}
                </span>

                <div className="track-info">
                  <Link
                    to={`/songs/${song.id}`}
                    className="track-title-link"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {song.title}
                  </Link>
                  <span className="track-artist">
                    {song.artistName || `Creator #${song.creator_id}`}
                  </span>
                </div>

                <span className="col-album">
                  {song.album_id ? (
                    <Link
                      to={`/albums/${song.album_id}`}
                      className="inline-link"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {song.albumName || `Album #${song.album_id}`}
                    </Link>
                  ) : (
                    <span className="text-muted">Single</span>
                  )}
                </span>

                <span className="col-genre">{song.genre}</span>

                <span className="col-status">
                  <span className={`pill ${hasAudio ? 'pill-ready' : 'pill-pending'}`}>
                    {hasAudio ? 'Ready' : 'No MP3'}
                  </span>
                </span>

                <span className="track-duration">{formatDuration(song.duration_seconds)}</span>

                <div className="col-actions" onClick={(e) => e.stopPropagation()}>
                  <Link to={`/songs/${song.id}`} className="btn btn-ghost btn-sm">
                    Details
                  </Link>
                  {canDelete && (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={deletingId === song.id}
                      onClick={(e) => handleDelete(e, song)}
                    >
                      {deletingId === song.id ? '…' : 'Delete'}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <div className="pagination-bar">
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={skip === 0 || loading}
          onClick={() => setSkip((s) => Math.max(0, s - PAGE_SIZE))}
        >
          ← Previous
        </button>
        <span className="pagination-info">
          Showing {songs.length > 0 ? `${skip + 1}–${skip + songs.length}` : '0'}
        </span>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={songs.length < PAGE_SIZE || loading}
          onClick={() => setSkip((s) => s + PAGE_SIZE)}
        >
          Next →
        </button>
      </div>
    </div>
  )
}
