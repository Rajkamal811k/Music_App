import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { usePlayer } from '../context/PlayerContext'
import { albumsAPI, songsAPI } from '../services/api'
import { extractApiError, formatDate, formatDuration, nullableString } from '../utils/format'
import './DetailPages.css'

export default function AlbumDetailPage() {
  const { albumId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { playSong, currentSong, isPlaying } = usePlayer()

  const [album, setAlbum] = useState(null)
  const [tracks, setTracks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState({ type: '', text: '' })

  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({
    name: '',
    artist: '',
    description: '',
    cover_image_url: '',
    release_date: '',
  })
  const [saving, setSaving] = useState(false)

  const loadAlbum = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [albumRes, songsRes] = await Promise.all([
        albumsAPI.getById(albumId),
        songsAPI.getAll({ skip: 0, limit: 100 }).catch(() => ({ data: [] })),
      ])
      const a = albumRes.data
      setAlbum(a)
      setEditForm({
        name: a.name || '',
        artist: a.artist || '',
        description: a.description || '',
        cover_image_url: a.cover_image_url || '',
        release_date: a.release_date || '',
      })

      const allSongs = Array.isArray(songsRes.data) ? songsRes.data : []
      const albumTracks = allSongs
        .filter((s) => Number(s.album_id) === Number(albumId))
        .map((s) => ({
          ...s,
          albumName: a.name,
          artistName: a.artist,
        }))
      setTracks(albumTracks)
    } catch (err) {
      setError(extractApiError(err, 'Album not found.'))
    } finally {
      setLoading(false)
    }
  }, [albumId])

  useEffect(() => {
    loadAlbum()
  }, [loadAlbum])

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Loading album…</p>
      </div>
    )
  }

  if (error || !album) {
    return (
      <div className="page-container">
        <div className="alert alert-error">{error || 'Album not found.'}</div>
        <Link to="/albums" className="btn btn-outline">
          ← Back to Albums
        </Link>
      </div>
    )
  }

  const isOwner = user && user.id === album.creator_id && user.role === 'CREATOR'
  const canDelete = user && (user.id === album.creator_id || user.role === 'ADMIN')
  const playableTracks = tracks.filter((t) => Boolean(t.audio_storage_path))

  async function handleSaveEdit(e) {
    e.preventDefault()
    setSaving(true)
    setFeedback({ type: '', text: '' })
    try {
      const payload = {
        name: editForm.name.trim(),
        artist: editForm.artist.trim(),
        description: nullableString(editForm.description),
        cover_image_url: nullableString(editForm.cover_image_url),
        release_date: nullableString(editForm.release_date),
      }
      const res = await albumsAPI.update(album.id, payload)
      setAlbum(res.data)
      setEditing(false)
      setFeedback({ type: 'success', text: 'Album updated successfully.' })
    } catch (err) {
      setFeedback({ type: 'error', text: extractApiError(err, 'Failed to update album.') })
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete album "${album.name}"?`)) return
    try {
      await albumsAPI.delete(album.id)
      navigate('/albums')
    } catch (err) {
      setFeedback({ type: 'error', text: extractApiError(err, 'Failed to delete album.') })
    }
  }

  return (
    <div className="detail-page">
      <Link to="/albums" className="back-link">
        ← Back to Albums
      </Link>

      {feedback.text && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {feedback.text}
        </div>
      )}

      <div className="detail-hero">
        <div className="detail-artwork">
          {album.cover_image_url ? (
            <img
              src={album.cover_image_url}
              alt={album.name}
              className="detail-artwork-img"
              onError={(e) => {
                e.currentTarget.style.display = 'none'
              }}
            />
          ) : null}
          <span>💿</span>
        </div>

        <div className="detail-hero-info">
          <div className="detail-kicker">
            <span className="pill">Album</span>
            <span className="pill">{tracks.length} tracks</span>
          </div>
          <h1>{album.name}</h1>
          <p className="detail-meta-line">
            {album.artist}
            {album.release_date ? ` • Released ${formatDate(album.release_date)}` : ''}
          </p>
          {album.description && <p className="detail-description">{album.description}</p>}

          <div className="detail-actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={playableTracks.length === 0}
              onClick={() => playSong(playableTracks[0], playableTracks)}
            >
              ▶ Play Album
            </button>
            {isOwner && (
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setEditing((v) => !v)}
              >
                {editing ? 'Cancel Edit' : 'Edit Album'}
              </button>
            )}
            {canDelete && (
              <button type="button" className="btn btn-danger" onClick={handleDelete}>
                Delete Album
              </button>
            )}
          </div>
        </div>
      </div>

      {isOwner && editing && (
        <section className="detail-panel">
          <h2>Edit Album</h2>
          <form onSubmit={handleSaveEdit} className="auth-form">
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="album-name">Album Name</label>
                <input
                  id="album-name"
                  type="text"
                  minLength={2}
                  maxLength={150}
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="album-artist">Artist</label>
                <input
                  id="album-artist"
                  type="text"
                  minLength={2}
                  maxLength={150}
                  value={editForm.artist}
                  onChange={(e) => setEditForm({ ...editForm, artist: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="album-cover">Cover Image URL</label>
                <input
                  id="album-cover"
                  type="url"
                  maxLength={500}
                  value={editForm.cover_image_url}
                  onChange={(e) =>
                    setEditForm({ ...editForm, cover_image_url: e.target.value })
                  }
                  placeholder="https://example.com/cover.jpg"
                />
              </div>
              <div className="form-group">
                <label htmlFor="album-date">Release Date</label>
                <input
                  id="album-date"
                  type="date"
                  value={editForm.release_date}
                  onChange={(e) => setEditForm({ ...editForm, release_date: e.target.value })}
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="album-desc">Description</label>
              <textarea
                id="album-desc"
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save Album'}
            </button>
          </form>
        </section>
      )}

      <section className="detail-panel">
        <h2>Tracklist</h2>
        {tracks.length === 0 ? (
          <p className="text-muted">No tracks assigned to this album yet.</p>
        ) : (
          <div className="track-list">
            <div className="track-list-header">
              <span className="track-num">#</span>
              <span>Title</span>
              <span className="track-album">Genre / Audio</span>
              <span className="track-duration">⏱</span>
            </div>
            {tracks.map((track, idx) => {
              const isCurrent = currentSong?.id === track.id
              return (
                <div
                  key={track.id}
                  className={`track-row ${isCurrent ? 'track-row-active' : ''}`}
                  onClick={() => playSong(track, tracks)}
                >
                  <span className="track-num">
                    {isCurrent && isPlaying ? (
                      <span className="track-playing-icon">♫</span>
                    ) : (
                      idx + 1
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
                    <span className="track-artist">{album.artist}</span>
                  </div>
                  <span className="track-album">
                    {track.genre}
                    {!track.audio_storage_path ? ' • No MP3' : ''}
                  </span>
                  <span className="track-duration">{formatDuration(track.duration_seconds)}</span>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
