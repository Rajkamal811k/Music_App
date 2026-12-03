import { Navigate, Route, Routes } from 'react-router-dom'
import AudioPlayer from './components/AudioPlayer'
import Navbar from './components/Navbar'
import ProtectedRoute from './components/ProtectedRoute'
import { usePlayer } from './context/PlayerContext'
import AlbumDetailPage from './pages/AlbumDetailPage'
import AlbumsPage from './pages/AlbumsPage'
import CreatorStudioPage from './pages/CreatorStudioPage'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import NotFoundPage from './pages/NotFoundPage'
import ProfilePage from './pages/ProfilePage'
import RegisterPage from './pages/RegisterPage'
import SongDetailPage from './pages/SongDetailPage'
import SongsPage from './pages/SongsPage'

export default function App() {
  const { currentSong, playerError } = usePlayer()
  const hasPlayer = Boolean(currentSong || playerError)

  return (
    <div className={`app ${hasPlayer ? 'has-player' : ''}`}>
      <Navbar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/songs" element={<SongsPage />} />
          <Route path="/songs/:songId" element={<SongDetailPage />} />
          <Route path="/albums" element={<AlbumsPage />} />
          <Route path="/albums/:albumId" element={<AlbumDetailPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/studio"
            element={
              <ProtectedRoute>
                <CreatorStudioPage />
              </ProtectedRoute>
            }
          />
          <Route path="/upload" element={<Navigate to="/studio" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <AudioPlayer />
    </div>
  )
}
