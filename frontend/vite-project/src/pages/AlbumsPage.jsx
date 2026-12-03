import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { albumsAPI } from '../services/api'
import { extractApiError, formatDate } from '../utils/format'
import './AlbumsPage.css'

const PAGE_SIZE = 12

const CARD_GRADIENTS = [
  'linear-gradient(135deg, #6366f1, #a855f7)',
  'linear-gradient(135deg, #ec4899, #f43f5e)',
  'linear-gradient(135deg, #0ea5e9, #22d3ee)',
  'linear-gradient(135deg, #10b981, #14b8a6)',
  'linear-gradient(135deg, #f59e0b, #ef4444)',
  'linear-gradient(135deg, #8b5cf6, #ec4899)',
]

export default function AlbumsPage() {
  const { user } = useAuth()
  const [albums, setAlbums] = useState([])
  const [skip, setSkip] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    albumsAPI
      .getAll({ skip, limit: PAGE_SIZE })
      .then((res) => {
        if (!active) return
        setAlbums(Array.isArray(res.data) ? res.data : [])
      })
      .catch((err) => {
        if (!active) return
        setError(extractApiError(err, 'Failed to load albums.'))
        setAlbums([])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [skip])

  const filteredAlbums = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return albums
    return albums.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.artist.toLowerCase().includes(q) ||
        (a.description && a.description.toLowerCase().includes(q))
    )
  }, [albums, search])

  return (
    <div className="albums-page">
      <header className="albums-header">
        <div className="albums-title-row">
          <div>
            <h1>Albums</h1>
            <p className="albums-subtitle">Discover full-length albums and EPs on Musify.</p>
          </div>
          {user?.role === 'CREATOR' && (
            <Link to="/studio?tab=albums" className="btn btn-primary btn-sm">
              + Create Album
            </Link>
          )}
        </div>

        <div className="songs-search-wrap">
          <span className="search-icon">🔍</span>
          <input
            type="text"
            className="songs-search"
            placeholder="Filter albums by name or artist…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </header>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="songs-loading">
          <div className="spinner" />
        </div>
      ) : filteredAlbums.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state-icon">💿</span>
          <h2>No albums {search ? 'found' : 'published yet'}</h2>
          <p>
            {search
              ? 'Try another search query.'
              : 'Creators can publish new albums from Creator Studio.'}
          </p>
        </div>
      ) : (
        <div className="albums-grid">
          {filteredAlbums.map((album, idx) => (
            <Link key={album.id} to={`/albums/${album.id}`} className="album-card">
              <div
                className="album-cover-wrap"
                style={{ background: CARD_GRADIENTS[idx % CARD_GRADIENTS.length] }}
              >
                {album.cover_image_url ? (
                  <img
                    src={album.cover_image_url}
                    alt={album.name}
                    className="album-cover-img"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none'
                    }}
                  />
                ) : null}
                <span className="album-cover-fallback">💿</span>
              </div>
              <div className="album-card-body">
                <h3>{album.name}</h3>
                <p className="album-card-artist">{album.artist}</p>
                {album.release_date && (
                  <span className="album-card-date">{formatDate(album.release_date)}</span>
                )}
              </div>
            </Link>
          ))}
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
          Showing {albums.length > 0 ? `${skip + 1}–${skip + albums.length}` : '0'}
        </span>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={albums.length < PAGE_SIZE || loading}
          onClick={() => setSkip((s) => s + PAGE_SIZE)}
        >
          Next →
        </button>
      </div>
    </div>
  )
}
