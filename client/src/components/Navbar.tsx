import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/')
  }

  return (
    <header className="navbar">
      <Link to="/" className="brand">
        CareSlot
      </Link>
      <nav className="nav-links">
        <NavLink to="/">Find a doctor</NavLink>

                {user?.role === 'PATIENT' && <NavLink to="/appointments">My appointments</NavLink>}
        {user?.role === 'PROVIDER' && (
          <>
            <NavLink to="/schedule">Schedule</NavLink>
            <NavLink to="/availability">My hours</NavLink>
          </>
        )}
        {user?.role === 'ADMIN' && (
          <>
            <NavLink to="/admin" end>
              Dashboard
            </NavLink>
            <NavLink to="/admin/appointments">Appointments</NavLink>
          </>
        )}
        
        {user ? (
          <>
            <span className="muted">Hi, {user.name}</span>
            <button className="btn btn-secondary" onClick={handleLogout}>
              Log out
            </button>
          </>
        ) : (
          <>
            <NavLink to="/login">Log in</NavLink>
            <Link to="/register" className="btn">
              Register
            </Link>
          </>
        )}
      </nav>
    </header>
  )
}