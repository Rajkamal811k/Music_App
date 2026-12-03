import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import './Navbar.css'

export default function Navbar() {
  const { user, userProfile, logout } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)

  function handleLogout() {
    setMenuOpen(false)
    logout()
    navigate('/login')
  }

  function closeMenu() {
    setMenuOpen(false)
  }

  const displayName = userProfile?.full_name || user?.username || ''
  const avatarInitial = (user?.username?.[0] || 'U').toUpperCase()

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <NavLink to="/" className="navbar-brand" onClick={closeMenu}>
          <span className="brand-icon">♫</span>
          <span className="brand-text">Musify</span>
        </NavLink>

        <button
          type="button"
          className="nav-toggle"
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? '✕' : '☰'}
        </button>

        <div className={`navbar-links ${menuOpen ? 'open' : ''}`}>
          <NavLink to="/" className="nav-link" end onClick={closeMenu}>
            Discover
          </NavLink>
          <NavLink to="/songs" className="nav-link" onClick={closeMenu}>
            Songs
          </NavLink>
          <NavLink to="/albums" className="nav-link" onClick={closeMenu}>
            Albums
          </NavLink>

          {user?.role === 'CREATOR' && (
            <NavLink to="/studio" className="nav-link nav-link-studio" onClick={closeMenu}>
              Creator Studio
            </NavLink>
          )}

          {user ? (
            <div className="nav-user">
              <NavLink to="/profile" className="nav-profile-link" onClick={closeMenu}>
                {userProfile?.avatar_url ? (
                  <img
                    src={userProfile.avatar_url}
                    alt={displayName}
                    className="nav-avatar-img"
                  />
                ) : (
                  <span className="nav-avatar">{avatarInitial}</span>
                )}
                <span className="nav-username">{displayName}</span>
              </NavLink>
              <button className="btn btn-ghost btn-sm" onClick={handleLogout}>
                Logout
              </button>
            </div>
          ) : (
            <div className="nav-auth-actions">
              <NavLink to="/login" className="nav-link" onClick={closeMenu}>
                Login
              </NavLink>
              <NavLink to="/register" className="btn btn-primary btn-sm" onClick={closeMenu}>
                Sign Up
              </NavLink>
            </div>
          )}
        </div>
      </div>
    </nav>
  )
}
