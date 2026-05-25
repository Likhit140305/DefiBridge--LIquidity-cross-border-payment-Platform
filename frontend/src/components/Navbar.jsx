import { Link, useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useAuth } from '../hooks/useAuth'

const NAV_LINKS = [
  { to: '/',        label: 'Home' },
  { to: '/send',    label: 'Send' },
  { to: '/receive', label: 'Receive' },
  { to: '/pools',   label: 'Pools' },
  { to: '/explorer',label: 'Explorer' },
  { to: '/compare', label: 'SWIFT vs DeFi' },
]

export default function Navbar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()

  const handleLogout = () => {
    logout()
    navigate('/auth')
  }

  return (
    <nav className="sticky top-0 z-50 border-b border-border/50 bg-bg-primary/80 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 group">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-blue to-brand-purple flex items-center justify-center text-bg-primary font-bold text-sm">
            DB
          </div>
          <span className="font-bold text-lg hidden sm:block">
            <span className="gradient-text">DeFiBridge</span>
            <span className="text-gray-400 font-normal"> Global</span>
          </span>
        </Link>

        {/* Nav links */}
        <div className="flex items-center gap-1">
          {NAV_LINKS.map(({ to, label }) => {
            const active = pathname === to
            return (
              <Link
                key={to}
                to={to}
                className={`relative px-3 py-2 rounded-lg text-sm font-medium transition-colors duration-200 ${
                  active ? 'text-brand-blue' : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 bg-brand-blue/10 rounded-lg border border-brand-blue/30"
                    transition={{ type: 'spring', bounce: 0.2, duration: 0.4 }}
                  />
                )}
                <span className="relative">{label}</span>
              </Link>
            )
          })}
        </div>

        {/* Auth controls */}
        <div className="flex items-center gap-3">
          {user ? (
            <>
              <div className="hidden lg:block text-right">
                <p className="text-xs font-semibold text-white">{user.name}</p>
                <p className="text-[10px] text-gray-500 uppercase">{user.role}</p>
              </div>
              <button onClick={handleLogout} className="btn-secondary px-3 py-2 text-xs">
                Logout
              </button>
            </>
          ) : (
            <Link to="/auth" className="btn-primary px-3 py-2 text-xs">Login</Link>
          )}
        </div>
      </div>
    </nav>
  )
}
