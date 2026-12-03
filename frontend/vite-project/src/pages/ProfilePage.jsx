import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { albumsAPI, creatorsAPI, songsAPI, usersAPI } from '../services/api'
import { extractApiError, nullableString } from '../utils/format'
import './ProfilePage.css'

export default function ProfilePage() {
  const { user, userProfile, setUserProfile } = useAuth()

  const [userForm, setUserForm] = useState({ full_name: '', avatar_url: '' })
  const [userSaving, setUserSaving] = useState(false)
  const [userMessage, setUserMessage] = useState({ type: '', text: '' })

  const [creatorProfile, setCreatorProfile] = useState(null)
  const [creatorMissing, setCreatorMissing] = useState(false)
  const [creatorForm, setCreatorForm] = useState({ artist_name: '', bio: '', website: '' })
  const [creatorSaving, setCreatorSaving] = useState(false)
  const [creatorMessage, setCreatorMessage] = useState({ type: '', text: '' })
  const [creatorStats, setCreatorStats] = useState({ albums: 0, songs: 0 })
  const [avatarBroken, setAvatarBroken] = useState(false)

  useEffect(() => {
    setUserForm({
      full_name: userProfile?.full_name || '',
      avatar_url: userProfile?.avatar_url || '',
    })
    setAvatarBroken(false)
  }, [userProfile])

  useEffect(() => {
    if (!user || user.role !== 'CREATOR') return

    let active = true
    creatorsAPI
      .getProfile()
      .then((res) => {
        if (!active) return
        setCreatorProfile(res.data)
        setCreatorMissing(false)
        setCreatorForm({
          artist_name: res.data.artist_name || '',
          bio: res.data.bio || '',
          website: res.data.website || '',
        })
      })
      .catch((err) => {
        if (!active) return
        if (err.response?.status === 404) {
          setCreatorMissing(true)
        }
      })

    Promise.all([
      albumsAPI.getMyAlbums().catch(() => ({ data: [] })),
      songsAPI.getMySongs({ skip: 0, limit: 100 }).catch(() => ({ data: [] })),
    ]).then(([albumsRes, songsRes]) => {
      if (!active) return
      setCreatorStats({
        albums: Array.isArray(albumsRes.data) ? albumsRes.data.length : 0,
        songs: Array.isArray(songsRes.data) ? songsRes.data.length : 0,
      })
    })

    return () => {
      active = false
    }
  }, [user])

  if (!user) return null

  const roleBadge = {
    ADMIN: { label: 'Admin', cls: 'badge-admin' },
    CREATOR: { label: 'Creator', cls: 'badge-creator' },
    USER: { label: 'Listener', cls: 'badge-user' },
  }
  const badge = roleBadge[user.role] || roleBadge.USER

  async function handleUserSave(e) {
    e.preventDefault()
    setUserSaving(true)
    setUserMessage({ type: '', text: '' })
    try {
      const payload = {
        full_name: nullableString(userForm.full_name),
        avatar_url: nullableString(userForm.avatar_url),
      }
      const res = await usersAPI.updateProfile(payload)
      setUserProfile(res.data)
      setAvatarBroken(false)
      setUserMessage({ type: 'success', text: 'Profile updated successfully.' })
    } catch (err) {
      setUserMessage({ type: 'error', text: extractApiError(err, 'Failed to update profile.') })
    } finally {
      setUserSaving(false)
    }
  }

  async function handleCreatorSave(e) {
    e.preventDefault()
    setCreatorSaving(true)
    setCreatorMessage({ type: '', text: '' })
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
      setCreatorMessage({
        type: 'success',
        text: creatorMissing ? 'Creator profile created!' : 'Creator profile updated!',
      })
    } catch (err) {
      setCreatorMessage({
        type: 'error',
        text: extractApiError(err, 'Failed to save creator profile.'),
      })
    } finally {
      setCreatorSaving(false)
    }
  }

  const displayName = userProfile?.full_name || user.username
  const avatarUrl = !avatarBroken ? userProfile?.avatar_url : null

  return (
    <div className="profile-page">
      <div className="profile-card">
        <div className="profile-banner" />
        <div className="profile-body">
          <div className="profile-avatar-wrap">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                className="profile-avatar-img"
                onError={() => setAvatarBroken(true)}
              />
            ) : (
              <div className="profile-avatar-lg">
                {user.username[0].toUpperCase()}
              </div>
            )}
          </div>
          <h1 className="profile-name">{displayName}</h1>
          <p className="profile-handle">@{user.username}</p>
          <span className={`badge ${badge.cls}`}>{badge.label}</span>

          <div className="profile-details">
            <div className="detail-row">
              <span className="detail-label">Email</span>
              <span className="detail-value">{user.email}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">User ID</span>
              <span className="detail-value">#{user.id}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Status</span>
              <span className={`detail-value status ${user.is_active ? 'active' : 'inactive'}`}>
                <span className="status-dot" />
                {user.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Role</span>
              <span className="detail-value">{user.role}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Edit User Profile */}
      <section className="profile-section-card">
        <h2>Personal Profile</h2>
        <p className="profile-section-sub">Update your display name and avatar image URL.</p>

        {userMessage.text && (
          <div className={`alert ${userMessage.type === 'error' ? 'alert-error' : 'alert-success'}`}>
            {userMessage.text}
          </div>
        )}

        <form onSubmit={handleUserSave} className="auth-form">
          <div className="form-group">
            <label htmlFor="full_name">Full Name</label>
            <input
              id="full_name"
              type="text"
              value={userForm.full_name}
              onChange={(e) => setUserForm({ ...userForm, full_name: e.target.value })}
              placeholder="Your full name (2–100 chars)"
              minLength={2}
              maxLength={100}
            />
          </div>
          <div className="form-group">
            <label htmlFor="avatar_url">Avatar URL</label>
            <input
              id="avatar_url"
              type="url"
              value={userForm.avatar_url}
              onChange={(e) => setUserForm({ ...userForm, avatar_url: e.target.value })}
              placeholder="https://example.com/avatar.jpg"
              maxLength={500}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={userSaving}>
            {userSaving ? 'Saving…' : 'Save Personal Profile'}
          </button>
        </form>
      </section>

      {/* Creator Section */}
      {user.role === 'CREATOR' && (
        <>
          <div className="profile-stats-grid">
            <div className="stat-card">
              <span className="stat-card-icon">💿</span>
              <span className="stat-card-num">{creatorStats.albums}</span>
              <span className="stat-card-label">My Albums</span>
            </div>
            <div className="stat-card">
              <span className="stat-card-icon">🎵</span>
              <span className="stat-card-num">{creatorStats.songs}</span>
              <span className="stat-card-label">My Songs</span>
            </div>
            <div className="stat-card">
              <span className="stat-card-icon">🎤</span>
              <span className="stat-card-num">
                {creatorProfile ? creatorProfile.artist_name : 'Not set'}
              </span>
              <span className="stat-card-label">Artist Name</span>
            </div>
          </div>

          <section className="profile-section-card">
            <div className="profile-section-head">
              <div>
                <h2>Creator Profile</h2>
                <p className="profile-section-sub">
                  {creatorMissing
                    ? 'Set up your public artist identity.'
                    : 'Manage your artist bio and website.'}
                </p>
              </div>
              <Link to="/studio" className="btn btn-outline btn-sm">
                Go to Creator Studio →
              </Link>
            </div>

            {creatorMessage.text && (
              <div
                className={`alert ${
                  creatorMessage.type === 'error' ? 'alert-error' : 'alert-success'
                }`}
              >
                {creatorMessage.text}
              </div>
            )}

            <form onSubmit={handleCreatorSave} className="auth-form">
              <div className="form-group">
                <label htmlFor="artist_name">Artist Name</label>
                <input
                  id="artist_name"
                  type="text"
                  value={creatorForm.artist_name}
                  onChange={(e) =>
                    setCreatorForm({ ...creatorForm, artist_name: e.target.value })
                  }
                  placeholder="Your stage or artist name"
                  minLength={2}
                  maxLength={100}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="creator_bio">Bio</label>
                <textarea
                  id="creator_bio"
                  value={creatorForm.bio}
                  onChange={(e) => setCreatorForm({ ...creatorForm, bio: e.target.value })}
                  placeholder="Tell listeners about your sound..."
                />
              </div>
              <div className="form-group">
                <label htmlFor="creator_website">Website</label>
                <input
                  id="creator_website"
                  type="url"
                  value={creatorForm.website}
                  onChange={(e) => setCreatorForm({ ...creatorForm, website: e.target.value })}
                  placeholder="https://yourwebsite.com"
                  maxLength={255}
                />
              </div>
              <button type="submit" className="btn btn-primary" disabled={creatorSaving}>
                {creatorSaving
                  ? 'Saving…'
                  : creatorMissing
                    ? 'Create Creator Profile'
                    : 'Update Creator Profile'}
              </button>
            </form>
          </section>
        </>
      )}
    </div>
  )
}
