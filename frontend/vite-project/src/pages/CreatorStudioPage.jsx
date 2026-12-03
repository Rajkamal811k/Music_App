import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { usePlayer } from '../context/PlayerContext'
import { albumsAPI, creatorsAPI, songsAPI } from '../services/api'
import {
  extractApiError,
  formatDate,
  formatDuration,
  nullableString,
  readAudioDuration,
} from '../utils/format'
import './CreatorStudioPage.css'

const GENRE_SUGGESTIONS = [
  'Pop',
  'Rock',
  'Hip Hop',
  'R&B',
  'Jazz',
  'Classical',
  'Electronic',
  'Indie',
  'Lo-Fi',
  'Folk',
  'Metal',
  'Bollywood',
]

export default function CreatorStudioPage() {
  const { user } = useAuth()
  const { playSong, currentSong, isPlaying } = usePlayer()
  const [searchParams, setSearchParams] = useSearchParams()

  const initialTab = searchParams.get('tab') || 'songs'
  const [activeTab, setActiveTab] = useState(
    ['songs', 'albums', 'profile'].includes(initialTab) ? initialTab : 'songs'
  )

  const [loading, setLoading] = useState(true)
  const [banner, setBanner] = useState({ type: '', text: '' })

  // Creator Profile state
  const [creatorProfile, setCreatorProfile] = useState(null)
  const [creatorMissing, setCreatorMissing] = useState(false)
  const [creatorForm, setCreatorForm] = useState({ artist_name: '', bio: '', website: '' })
  const [savingCreator, setSavingCreator] = useState(false)

  // My Albums state
  const [myAlbums, setMyAlbums] = useState([])
  const [albumForm, setAlbumForm] = useState({
    name: '',
    artist: '',
    description: '',
    cover_image_url: '',
    release_date: '',
  })
  const [creatingAlbum, setCreatingAlbum] = useState(false)
  const [editingAlbum, setEditingAlbum] = useState(null)

  // My Songs state
  const [mySongs, setMySongs] = useState([])
  const [songForm, setSongForm] = useState({
    title: '',
    genre: '',
    duration_seconds: '',
    album_id: '',
    lyrics: '',
  })
  const [songFile, setSongFile] = useState(null)
  const [creatingSong, setCreatingSong] = useState(false)
  const [uploadPct, setUploadPct] = useState(0)
  const [editingSong, setEditingSong] = useState(null)
  const [uploadingSongId, setUploadingSongId] = useState(null)

  const loadStudio = useCallback(async () => {
    if (!user || user.role !== 'CREATOR') {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [profileRes, albumsRes, songsRes] = await Promise.all([
        creatorsAPI.getProfile().catch((err) => ({ __error: err })),
        albumsAPI.getMyAlbums().catch(() => ({ data: [] })),
        songsAPI.getMySongs({ skip: 0, limit: 100 }).catch(() => ({ data: [] })),
      ])

      if (profileRes?.__error) {
        if (profileRes.__error.response?.status === 404) {
          setCreatorMissing(true)
          setCreatorProfile(null)
        }
      } else if (profileRes?.data) {
        setCreatorProfile(profileRes.data)
        setCreatorMissing(false)
        setCreatorForm({
          artist_name: profileRes.data.artist_name || '',
          bio: profileRes.data.bio || '',
          website: profileRes.data.website || '',
        })
        setAlbumForm((prev) => ({
          ...prev,
          artist: prev.artist || profileRes.data.artist_name || '',
        }))
      }

      setMyAlbums(Array.isArray(albumsRes.data) ? albumsRes.data : [])
      setMySongs(Array.isArray(songsRes.data) ? songsRes.data : [])
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    loadStudio()
  }, [loadStudio])

  const albumMap = useMemo(() => {
    const map = new Map()
    myAlbums.forEach((a) => map.set(a.id, a))
    return map
  }, [myAlbums])

  const enrichedMySongs = useMemo(
    () =>
      mySongs.map((s) => {
        const album = s.album_id ? albumMap.get(s.album_id) : null
        return {
          ...s,
          albumName: album?.name || null,
          artistName: album?.artist || creatorProfile?.artist_name || null,
        }
      }),
    [mySongs, albumMap, creatorProfile]
  )

  function switchTab(tab) {
    setActiveTab(tab)
    setSearchParams({ tab })
    setBanner({ type: '', text: '' })
  }

  if (!user) return null

  if (user.role !== 'CREATOR') {
    return (
      <div className="page-container">
        <div className="empty-state">
          <span className="empty-state-icon">🎙️</span>
          <h2>Creator Account Required</h2>
          <p>
            You are signed in as <strong>{user.role}</strong>. Creator Studio is restricted to
            accounts with the <code>CREATOR</code> role.
          </p>
          <Link to="/songs" className="btn btn-primary">
            Browse Songs
          </Link>
        </div>
      </div>
    )
  }

  async function handleSelectNewSongFile(e) {
    const file = e.target.files?.[0] || null
    setSongFile(file)
    if (file) {
      const detected = await readAudioDuration(file)
      if (detected) {
        setSongForm((prev) => ({
          ...prev,
          duration_seconds: String(detected),
        }))
      }
    }
  }

  async function handleCreateSong(e) {
    e.preventDefault()
    setBanner({ type: '', text: '' })

    if (songFile && !songFile.name.toLowerCase().endsWith('.mp3')) {
      setBanner({ type: 'error', text: 'Only .mp3 audio files are supported.' })
      return
    }

    setCreatingSong(true)
    setUploadPct(0)
    try {
      const payload = {
        title: songForm.title.trim(),
        genre: songForm.genre.trim(),
        duration_seconds: Number(songForm.duration_seconds),
        album_id: songForm.album_id ? Number(songForm.album_id) : null,
        lyrics: nullableString(songForm.lyrics),
      }
      const createdRes = await songsAPI.create(payload)
      let finalSong = createdRes.data

      if (songFile) {
        try {
          const uploadRes = await songsAPI.uploadAudio(finalSong.id, songFile, (evt) => {
            if (evt.total) {
              setUploadPct(Math.round((evt.loaded / evt.total) * 100))
            }
          })
          finalSong = uploadRes.data
          setBanner({
            type: 'success',
            text: `"${finalSong.title}" created and MP3 uploaded!`,
          })
        } catch (uploadErr) {
          setMySongs((prev) => [finalSong, ...prev])
          setBanner({
            type: 'error',
            text: `Song created, but MP3 upload failed: ${extractApiError(uploadErr)}`,
          })
          return
        }
      } else {
        setBanner({
          type: 'success',
          text: `"${finalSong.title}" created! You can upload an MP3 anytime from the list below.`,
        })
      }

      setMySongs((prev) => [finalSong, ...prev])
      setSongForm({ title: '', genre: '', duration_seconds: '', album_id: '', lyrics: '' })
      setSongFile(null)
      const fileInput = document.getElementById('studio-song-file')
      if (fileInput) fileInput.value = ''
    } catch (err) {
      setBanner({ type: 'error', text: extractApiError(err, 'Failed to create song.') })
    } finally {
      setCreatingSong(false)
      setUploadPct(0)
    }
  }

  async function handleReplaceAudio(songId, file) {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.mp3')) {
      setBanner({ type: 'error', text: 'Only .mp3 audio files are allowed.' })
      return
    }
    setUploadingSongId(songId)
    setBanner({ type: '', text: '' })
    try {
      const res = await songsAPI.uploadAudio(songId, file)
      setMySongs((prev) => prev.map((s) => (s.id === songId ? res.data : s)))
      setBanner({ type: 'success', text: `Audio uploaded for "${res.data.title}".` })
    } catch (err) {
      setBanner({ type: 'error', text: extractApiError(err, 'Audio upload failed.') })
    } finally {
      setUploadingSongId(null)
    }
  }

  async function handleUpdateSong(e) {
    e.preventDefault()
    if (!editingSong) return
    setBanner({ type: '', text: '' })
    try {
      const payload = {
        title: editingSong.title.trim(),
        genre: editingSong.genre.trim(),
        duration_seconds: Number(editingSong.duration_seconds),
        album_id: editingSong.album_id ? Number(editingSong.album_id) : null,
        lyrics: nullableString(editingSong.lyrics),
      }
      const res = await songsAPI.update(editingSong.id, payload)
      setMySongs((prev) => prev.map((s) => (s.id === editingSong.id ? res.data : s)))
      setEditingSong(null)
      setBanner({ type: 'success', text: `"${res.data.title}" updated.` })
    } catch (err) {
      setBanner({ type: 'error', text: extractApiError(err, 'Failed to update song.') })
    }
  }

  async function handleDeleteSong(song) {
    if (!window.confirm(`Delete "${song.title}"?`)) return
    setBanner({ type: '', text: '' })
    try {
      await songsAPI.delete(song.id)
      setMySongs((prev) => prev.filter((s) => s.id !== song.id))
      setBanner({ type: 'success', text: `"${song.title}" removed.` })
    } catch (err) {
      setBanner({ type: 'error', text: extractApiError(err, 'Failed to delete song.') })
    }
  }

  async function handleCreateAlbum(e) {
    e.preventDefault()
    setCreatingAlbum(true)
    setBanner({ type: '', text: '' })
    try {
      const payload = {
        name: albumForm.name.trim(),
        artist: albumForm.artist.trim(),
        description: nullableString(albumForm.description),
        cover_image_url: nullableString(albumForm.cover_image_url),
        release_date: nullableString(albumForm.release_date),
      }
      const res = await albumsAPI.create(payload)
      setMyAlbums((prev) => [res.data, ...prev])
      setAlbumForm({
        name: '',
        artist: creatorProfile?.artist_name || '',
        description: '',
        cover_image_url: '',
        release_date: '',
      })
      setBanner({ type: 'success', text: `Album "${res.data.name}" created!` })
    } catch (err) {
      setBanner({ type: 'error', text: extractApiError(err, 'Failed to create album.') })
    } finally {
      setCreatingAlbum(false)
    }
  }

  async function handleUpdateAlbum(e) {
    e.preventDefault()
    if (!editingAlbum) return
    setBanner({ type: '', text: '' })
    try {
      const payload = {
        name: editingAlbum.name.trim(),
        artist: editingAlbum.artist.trim(),
        description: nullableString(editingAlbum.description),
        cover_image_url: nullableString(editingAlbum.cover_image_url),
        release_date: nullableString(editingAlbum.release_date),
      }
      const res = await albumsAPI.update(editingAlbum.id, payload)
      setMyAlbums((prev) => prev.map((a) => (a.id === editingAlbum.id ? res.data : a)))
      setEditingAlbum(null)
      setBanner({ type: 'success', text: `Album "${res.data.name}" updated.` })
    } catch (err) {
      setBanner({ type: 'error', text: extractApiError(err, 'Failed to update album.') })
    }
  }

  async function handleDeleteAlbum(album) {
    if (!window.confirm(`Delete album "${album.name}"?`)) return
    setBanner({ type: '', text: '' })
    try {
      await albumsAPI.delete(album.id)
      setMyAlbums((prev) => prev.filter((a) => a.id !== album.id))
      setBanner({ type: 'success', text: `Album "${album.name}" deleted.` })
    } catch (err) {
      setBanner({ type: 'error', text: extractApiError(err, 'Failed to delete album.') })
    }
  }

  async function handleSaveCreator(e) {
    e.preventDefault()
    setSavingCreator(true)
    setBanner({ type: '', text: '' })
    try {
      const payload = {
        artist_name: creatorForm.artist_name.trim(),
        bio: nullableString(creatorForm.bio),
        website: nullableString(creatorForm.website),
      }
      const res = creatorMissing
        ? await creatorsAPI.createProfile(payload)
        : await creatorsAPI.updateProfile(payload)
      setCreatorProfile(res.data)
      setCreatorMissing(false)
      setBanner({
        type: 'success',
        text: creatorMissing ? 'Creator profile created!' : 'Creator profile updated!',
      })
    } catch (err) {
      setBanner({ type: 'error', text: extractApiError(err, 'Failed to save creator profile.') })
    } finally {
      setSavingCreator(false)
    }
  }

  return (
    <div className="studio-page">
      <header className="studio-header">
        <div>
          <h1>Creator Studio</h1>
          <p>
            {creatorProfile
              ? `Publishing as ${creatorProfile.artist_name}`
              : 'Create albums, publish songs, and upload MP3 audio.'}
          </p>
        </div>

        <div className="studio-tabs">
          <button
            type="button"
            className={`studio-tab ${activeTab === 'songs' ? 'active' : ''}`}
            onClick={() => switchTab('songs')}
          >
            Songs ({mySongs.length})
          </button>
          <button
            type="button"
            className={`studio-tab ${activeTab === 'albums' ? 'active' : ''}`}
            onClick={() => switchTab('albums')}
          >
            Albums ({myAlbums.length})
          </button>
          <button
            type="button"
            className={`studio-tab ${activeTab === 'profile' ? 'active' : ''}`}
            onClick={() => switchTab('profile')}
          >
            Artist Profile
          </button>
        </div>
      </header>

      {creatorMissing && activeTab !== 'profile' && (
        <div className="alert alert-info studio-callout">
          <span>You haven&apos;t set up your Artist Profile yet.</span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => switchTab('profile')}
          >
            Set Up Profile
          </button>
        </div>
      )}

      {banner.text && (
        <div className={`alert ${banner.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {banner.text}
        </div>
      )}

      {loading ? (
        <div className="songs-loading">
          <div className="spinner" />
        </div>
      ) : activeTab === 'songs' ? (
        <div className="studio-grid">
          <section className="studio-card">
            <h2>Publish a New Song</h2>
            <p className="studio-card-sub">
              Creates your track metadata and optionally uploads an MP3 right away.
            </p>
            <form onSubmit={handleCreateSong} className="auth-form">
              <div className="form-group">
                <label htmlFor="song-title">Song Title</label>
                <input
                  id="song-title"
                  type="text"
                  minLength={2}
                  maxLength={150}
                  value={songForm.title}
                  onChange={(e) => setSongForm({ ...songForm, title: e.target.value })}
                  placeholder="Enter track title"
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="song-genre">Genre</label>
                  <input
                    id="song-genre"
                    list="genre-options"
                    minLength={2}
                    maxLength={100}
                    value={songForm.genre}
                    onChange={(e) => setSongForm({ ...songForm, genre: e.target.value })}
                    placeholder="e.g. Pop, Indie, Lo-Fi"
                    required
                  />
                  <datalist id="genre-options">
                    {GENRE_SUGGESTIONS.map((g) => (
                      <option key={g} value={g} />
                    ))}
                  </datalist>
                </div>

                <div className="form-group">
                  <label htmlFor="song-duration">Duration (seconds)</label>
                  <input
                    id="song-duration"
                    type="number"
                    min={1}
                    value={songForm.duration_seconds}
                    onChange={(e) =>
                      setSongForm({ ...songForm, duration_seconds: e.target.value })
                    }
                    placeholder="Auto-filled from MP3"
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="song-album">Album (optional)</label>
                <select
                  id="song-album"
                  value={songForm.album_id}
                  onChange={(e) => setSongForm({ ...songForm, album_id: e.target.value })}
                >
                  <option value="">Single (No album)</option>
                  {myAlbums.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} — {a.artist}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="studio-song-file">MP3 Audio File (optional now)</label>
                <div className="file-input-wrap">
                  <input
                    id="studio-song-file"
                    type="file"
                    accept=".mp3,audio/mpeg,audio/mp3"
                    onChange={handleSelectNewSongFile}
                    className="file-input"
                  />
                  <div className="file-input-display">
                    <span className="file-input-icon">📁</span>
                    <span className="file-input-text">
                      {songFile ? songFile.name : 'Choose an .mp3 file (auto-detects duration)'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="song-lyrics">Lyrics (optional)</label>
                <textarea
                  id="song-lyrics"
                  value={songForm.lyrics}
                  onChange={(e) => setSongForm({ ...songForm, lyrics: e.target.value })}
                  placeholder="Paste lyrics here…"
                />
              </div>

              <button type="submit" className="btn btn-primary btn-full" disabled={creatingSong}>
                {creatingSong ? <span className="spinner-sm" /> : null}
                {creatingSong
                  ? uploadPct > 0
                    ? `Uploading MP3 (${uploadPct}%)…`
                    : 'Publishing…'
                  : 'Publish Song'}
              </button>
            </form>
          </section>

          <section className="studio-card">
            <h2>My Songs ({enrichedMySongs.length})</h2>
            {enrichedMySongs.length === 0 ? (
              <p className="text-muted">You haven&apos;t created any songs yet.</p>
            ) : (
              <div className="studio-list">
                {enrichedMySongs.map((song) => {
                  const isCurrent = currentSong?.id === song.id
                  const isUploading = uploadingSongId === song.id
                  return (
                    <div key={song.id} className="studio-item">
                      <div className="studio-item-main">
                        <div className="studio-item-title-row">
                          <Link to={`/songs/${song.id}`} className="studio-item-title">
                            {song.title}
                          </Link>
                          <span
                            className={`pill ${
                              song.audio_storage_path ? 'pill-ready' : 'pill-pending'
                            }`}
                          >
                            {song.audio_storage_path ? 'MP3 Ready' : 'Needs MP3'}
                          </span>
                        </div>
                        <div className="studio-item-meta">
                          <span>{song.genre}</span>
                          <span>•</span>
                          <span>{formatDuration(song.duration_seconds)}</span>
                          {song.albumName && (
                            <>
                              <span>•</span>
                              <span>{song.albumName}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="studio-item-actions">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          disabled={!song.audio_storage_path}
                          onClick={() => playSong(song, enrichedMySongs)}
                        >
                          {isCurrent && isPlaying ? '♫ Playing' : '▶ Play'}
                        </button>

                        <label className="btn btn-outline btn-sm upload-label">
                          {isUploading
                            ? 'Uploading…'
                            : song.audio_storage_path
                              ? 'Replace MP3'
                              : 'Upload MP3'}
                          <input
                            type="file"
                            accept=".mp3,audio/mpeg,audio/mp3"
                            disabled={isUploading}
                            hidden
                            onChange={(e) => {
                              const file = e.target.files?.[0]
                              if (file) handleReplaceAudio(song.id, file)
                              e.target.value = ''
                            }}
                          />
                        </label>

                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() =>
                            setEditingSong({
                              id: song.id,
                              title: song.title,
                              genre: song.genre,
                              duration_seconds: String(song.duration_seconds),
                              album_id: song.album_id ? String(song.album_id) : '',
                              lyrics: song.lyrics || '',
                            })
                          }
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeleteSong(song)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      ) : activeTab === 'albums' ? (
        <div className="studio-grid">
          <section className="studio-card">
            <h2>Create an Album</h2>
            <p className="studio-card-sub">Group your tracks into an album or EP.</p>
            <form onSubmit={handleCreateAlbum} className="auth-form">
              <div className="form-group">
                <label htmlFor="new-album-name">Album Name</label>
                <input
                  id="new-album-name"
                  type="text"
                  minLength={2}
                  maxLength={150}
                  value={albumForm.name}
                  onChange={(e) => setAlbumForm({ ...albumForm, name: e.target.value })}
                  placeholder="Album title"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="new-album-artist">Artist</label>
                <input
                  id="new-album-artist"
                  type="text"
                  minLength={2}
                  maxLength={150}
                  value={albumForm.artist}
                  onChange={(e) => setAlbumForm({ ...albumForm, artist: e.target.value })}
                  placeholder="Artist name"
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="new-album-date">Release Date</label>
                  <input
                    id="new-album-date"
                    type="date"
                    value={albumForm.release_date}
                    onChange={(e) => setAlbumForm({ ...albumForm, release_date: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="new-album-cover">Cover Image URL</label>
                  <input
                    id="new-album-cover"
                    type="url"
                    maxLength={500}
                    value={albumForm.cover_image_url}
                    onChange={(e) =>
                      setAlbumForm({ ...albumForm, cover_image_url: e.target.value })
                    }
                    placeholder="https://…"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="new-album-desc">Description</label>
                <textarea
                  id="new-album-desc"
                  value={albumForm.description}
                  onChange={(e) => setAlbumForm({ ...albumForm, description: e.target.value })}
                  placeholder="Notes about this release…"
                />
              </div>

              <button type="submit" className="btn btn-primary btn-full" disabled={creatingAlbum}>
                {creatingAlbum ? 'Creating…' : 'Create Album'}
              </button>
            </form>
          </section>

          <section className="studio-card">
            <h2>My Albums ({myAlbums.length})</h2>
            {myAlbums.length === 0 ? (
              <p className="text-muted">You haven&apos;t created any albums yet.</p>
            ) : (
              <div className="studio-list">
                {myAlbums.map((album) => (
                  <div key={album.id} className="studio-item">
                    <div className="studio-item-main">
                      <Link to={`/albums/${album.id}`} className="studio-item-title">
                        {album.name}
                      </Link>
                      <div className="studio-item-meta">
                        <span>{album.artist}</span>
                        {album.release_date && (
                          <>
                            <span>•</span>
                            <span>{formatDate(album.release_date)}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="studio-item-actions">
                      <Link to={`/albums/${album.id}`} className="btn btn-outline btn-sm">
                        View
                      </Link>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() =>
                          setEditingAlbum({
                            id: album.id,
                            name: album.name,
                            artist: album.artist,
                            description: album.description || '',
                            cover_image_url: album.cover_image_url || '',
                            release_date: album.release_date || '',
                          })
                        }
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDeleteAlbum(album)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <section className="studio-card studio-card-narrow">
          <h2>{creatorMissing ? 'Create Artist Profile' : 'Edit Artist Profile'}</h2>
          <p className="studio-card-sub">
            Your artist profile represents your public creator identity.
          </p>
          <form onSubmit={handleSaveCreator} className="auth-form">
            <div className="form-group">
              <label htmlFor="studio-artist-name">Artist Name</label>
              <input
                id="studio-artist-name"
                type="text"
                minLength={2}
                maxLength={100}
                value={creatorForm.artist_name}
                onChange={(e) => setCreatorForm({ ...creatorForm, artist_name: e.target.value })}
                placeholder="Your stage name"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="studio-artist-bio">Bio</label>
              <textarea
                id="studio-artist-bio"
                value={creatorForm.bio}
                onChange={(e) => setCreatorForm({ ...creatorForm, bio: e.target.value })}
                placeholder="Share your musical story…"
              />
            </div>

            <div className="form-group">
              <label htmlFor="studio-artist-website">Website</label>
              <input
                id="studio-artist-website"
                type="url"
                maxLength={255}
                value={creatorForm.website}
                onChange={(e) => setCreatorForm({ ...creatorForm, website: e.target.value })}
                placeholder="https://yourwebsite.com"
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={savingCreator}>
              {savingCreator
                ? 'Saving…'
                : creatorMissing
                  ? 'Create Artist Profile'
                  : 'Save Artist Profile'}
            </button>
          </form>
        </section>
      )}

      {/* Edit Song Modal */}
      {editingSong && (
        <div className="modal-backdrop" onClick={() => setEditingSong(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Edit Song</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setEditingSong(null)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleUpdateSong} className="auth-form">
              <div className="form-group">
                <label htmlFor="modal-song-title">Title</label>
                <input
                  id="modal-song-title"
                  type="text"
                  minLength={2}
                  maxLength={150}
                  value={editingSong.title}
                  onChange={(e) => setEditingSong({ ...editingSong, title: e.target.value })}
                  required
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="modal-song-genre">Genre</label>
                  <input
                    id="modal-song-genre"
                    type="text"
                    minLength={2}
                    maxLength={100}
                    value={editingSong.genre}
                    onChange={(e) => setEditingSong({ ...editingSong, genre: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="modal-song-duration">Duration (sec)</label>
                  <input
                    id="modal-song-duration"
                    type="number"
                    min={1}
                    value={editingSong.duration_seconds}
                    onChange={(e) =>
                      setEditingSong({ ...editingSong, duration_seconds: e.target.value })
                    }
                    required
                  />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="modal-song-album">Album</label>
                <select
                  id="modal-song-album"
                  value={editingSong.album_id}
                  onChange={(e) => setEditingSong({ ...editingSong, album_id: e.target.value })}
                >
                  <option value="">Single (No album)</option>
                  {myAlbums.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} — {a.artist}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="modal-song-lyrics">Lyrics</label>
                <textarea
                  id="modal-song-lyrics"
                  value={editingSong.lyrics}
                  onChange={(e) => setEditingSong({ ...editingSong, lyrics: e.target.value })}
                />
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setEditingSong(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Song
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Album Modal */}
      {editingAlbum && (
        <div className="modal-backdrop" onClick={() => setEditingAlbum(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Edit Album</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setEditingAlbum(null)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleUpdateAlbum} className="auth-form">
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="modal-album-name">Name</label>
                  <input
                    id="modal-album-name"
                    type="text"
                    minLength={2}
                    maxLength={150}
                    value={editingAlbum.name}
                    onChange={(e) => setEditingAlbum({ ...editingAlbum, name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="modal-album-artist">Artist</label>
                  <input
                    id="modal-album-artist"
                    type="text"
                    minLength={2}
                    maxLength={150}
                    value={editingAlbum.artist}
                    onChange={(e) => setEditingAlbum({ ...editingAlbum, artist: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="modal-album-date">Release Date</label>
                  <input
                    id="modal-album-date"
                    type="date"
                    value={editingAlbum.release_date}
                    onChange={(e) =>
                      setEditingAlbum({ ...editingAlbum, release_date: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="modal-album-cover">Cover Image URL</label>
                  <input
                    id="modal-album-cover"
                    type="url"
                    maxLength={500}
                    value={editingAlbum.cover_image_url}
                    onChange={(e) =>
                      setEditingAlbum({ ...editingAlbum, cover_image_url: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="modal-album-desc">Description</label>
                <textarea
                  id="modal-album-desc"
                  value={editingAlbum.description}
                  onChange={(e) =>
                    setEditingAlbum({ ...editingAlbum, description: e.target.value })
                  }
                />
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setEditingAlbum(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Album
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
