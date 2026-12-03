import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { usePlayer } from '../context/PlayerContext'
import { albumsAPI, songsAPI } from '../services/api'
import { extractApiError, formatDate, formatDuration, nullableString } from '../utils/format'
import './DetailPages.css'

export default function SongDetailPage() {
  const { songId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { playSong, currentSong, isPlaying } = usePlayer()

  const [song, setSong] = useState(null)
  const [album, setAlbum] = useState(null)
  const [myAlbums, setMyAlbums] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState({ type: '', text: '' })

  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({
    title: '',
    genre: '',
    duration_seconds: '',
    album_id: '',
    lyrics: '',
  })
  const [saving, setSaving] = useState(false)

  const [audioFile, setAudioFile] = useState(null)
  const [uploadingAudio, setUploadingAudio] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)

  const loadSong = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const songRes = await songsAPI.getById(songId)
      const s = songRes.data
      setSong(s)
      setEditForm({
        title: s.title || '',
        genre: s.genre || '',
        duration_seconds: String(s.duration_seconds || ''),
        album_id: s.album_id ? String(s.album_id) : '',
        lyrics: s.lyrics || '',
      })

      if (s.album_id) {
        albumsAPI
          .getById(s.album_id)
          .then((res) => setAlbum(res.data))
          .catch(() => setAlbum(null))
      } else {
        setAlbum(null)
      }
    } catch (err) {
      setError(extractApiError(err, 'Song not found.'))
    } finally {
      setLoading(false)
    }
  }, [songId])

  useEffect(() => {
    loadSong()
  }, [loadSong])

  useEffect(() => {
    if (user?.role === 'CREATOR') {
      albumsAPI
        .getMyAlbums()
        .then((res) => setMyAlbums(Array.isArray(res.data) ? res.data : []))
        .catch(() => setMyAlbums([]))
    }
  }, [user])

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Loading track…</p>
      </div>
    )
  }

  if (error || !song) {
    return (
      <div className="page-container">
        <div className="alert alert-error">{error || 'Song not found.'}</div>
        <Link to="/songs" className="btn btn-outline">
          ← Back to Songs
        </Link>
      </div>
    )
  }

  const isOwner = user && user.id === song.creator_id && user.role === 'CREATOR'
  const canDelete = user && (user.id === song.creator_id || user.role === 'ADMIN')
  const isCurrent = currentSong?.id === song.id
  const enrichedSong = {
    ...song,
    albumName: album?.name || null,
    artistName: album?.artist || null,
  }

  async function handleSaveEdit(e) {
    e.preventDefault()
    setSaving(true)
    setFeedback({ type: '', text: '' })
    try {
      const payload = {
        title: editForm.title.trim(),
        genre: editForm.genre.trim(),
        duration_seconds: Number(editForm.duration_seconds),
        album_id: editForm.album_id ? Number(editForm.album_id) : null,
        lyrics: nullableString(editForm.lyrics),
      }
      const res = await songsAPI.update(song.id, payload)
      setSong(res.data)
      setEditing(false)
      setFeedback({ type: 'success', text: 'Song metadata updated.' })
      loadSong()
    } catch (err) {
      setFeedback({ type: 'error', text: extractApiError(err, 'Failed to update song.') })
    } finally {
      setSaving(false)
    }
  }

  async function handleAudioUpload(e) {
    e.preventDefault()
    if (!audioFile) return
    setUploadingAudio(true)
    setUploadProgress(0)
    setFeedback({ type: '', text: '' })
    try {
      const res = await songsAPI.uploadAudio(song.id, audioFile, (evt) => {
        if (evt.total) {
          setUploadProgress(Math.round((evt.loaded / evt.total) * 100))
        }
      })
      setSong(res.data)
      setAudioFile(null)
      setFeedback({ type: 'success', text: 'MP3 audio uploaded successfully!' })
    } catch (err) {
      setFeedback({ type: 'error', text: extractApiError(err, 'Audio upload failed.') })
    } finally {
      setUploadingAudio(false)
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete "${song.title}"?`)) return
    try {
      await songsAPI.delete(song.id)
      navigate('/songs')
    } catch (err) {
      setFeedback({ type: 'error', text: extractApiError(err, 'Failed to delete song.') })
    }
  }

  return (
    <div className="detail-page">
      <Link to="/songs" className="back-link">
        ← Back to Song Library
      </Link>

      {feedback.text && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {feedback.text}
        </div>
      )}

      <div className="detail-hero">
        <div className="detail-artwork">♫</div>
        <div className="detail-hero-info">
          <div className="detail-kicker">
            <span className="pill">{song.genre}</span>
            <span className={`pill ${song.audio_storage_path ? 'pill-ready' : 'pill-pending'}`}>
              {song.audio_storage_path ? 'MP3 Ready' : 'Audio Pending'}
            </span>
          </div>
          <h1>{song.title}</h1>
          <p className="detail-meta-line">
            {album ? (
              <>
                {album.artist} • Album:{' '}
                <Link to={`/albums/${album.id}`} className="accent-link">
                  {album.name}
                </Link>
              </>
            ) : (
              `Single • Creator #${song.creator_id}`
            )}
            {' • '}
            {formatDuration(song.duration_seconds)}
          </p>
          <p className="detail-submeta">
            Added {formatDate(song.created_at)} • Updated {formatDate(song.updated_at)}
          </p>

          <div className="detail-actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!song.audio_storage_path}
              onClick={() => playSong(enrichedSong, [enrichedSong])}
            >
              {isCurrent && isPlaying ? '♫ Playing Now' : '▶ Play Track'}
            </button>
            {isOwner && (
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setEditing((v) => !v)}
              >
                {editing ? 'Cancel Edit' : 'Edit Song'}
              </button>
            )}
            {canDelete && (
              <button type="button" className="btn btn-danger" onClick={handleDelete}>
                Delete
              </button>
            )}
          </div>
        </div>
      </div>

      {isOwner && editing && (
        <section className="detail-panel">
          <h2>Edit Song Metadata</h2>
          <form onSubmit={handleSaveEdit} className="auth-form">
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="edit-title">Title</label>
                <input
                  id="edit-title"
                  type="text"
                  minLength={2}
                  maxLength={150}
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="edit-genre">Genre</label>
                <input
                  id="edit-genre"
                  type="text"
                  minLength={2}
                  maxLength={100}
                  value={editForm.genre}
                  onChange={(e) => setEditForm({ ...editForm, genre: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="edit-duration">Duration (seconds)</label>
                <input
                  id="edit-duration"
                  type="number"
                  min={1}
                  value={editForm.duration_seconds}
                  onChange={(e) =>
                    setEditForm({ ...editForm, duration_seconds: e.target.value })
                  }
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="edit-album">Album</label>
                <select
                  id="edit-album"
                  value={editForm.album_id}
                  onChange={(e) => setEditForm({ ...editForm, album_id: e.target.value })}
                >
                  <option value="">Single (No album)</option>
                  {myAlbums.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} — {a.artist}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="edit-lyrics">Lyrics</label>
              <textarea
                id="edit-lyrics"
                value={editForm.lyrics}
                onChange={(e) => setEditForm({ ...editForm, lyrics: e.target.value })}
                placeholder="Optional song lyrics..."
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </form>
        </section>
      )}

      {isOwner && (
        <section className="detail-panel">
          <h2>{song.audio_storage_path ? 'Replace Audio File' : 'Upload MP3 Audio'}</h2>
          <p className="detail-panel-hint">
            Backend accepts valid <code>.mp3</code> files only.
          </p>
          <form onSubmit={handleAudioUpload} className="inline-upload-form">
            <input
              type="file"
              accept=".mp3,audio/mpeg,audio/mp3"
              onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
            />
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={!audioFile || uploadingAudio}
            >
              {uploadingAudio ? `Uploading ${uploadProgress}%…` : 'Upload MP3'}
            </button>
          </form>
        </section>
      )}

      <section className="detail-panel">
        <h2>Lyrics</h2>
        {song.lyrics ? (
          <pre className="lyrics-box">{song.lyrics}</pre>
        ) : (
          <p className="text-muted">No lyrics provided for this track.</p>
        )}
      </section>
    </div>
  )
}
