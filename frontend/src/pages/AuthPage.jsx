import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useAuth } from '../hooks/useAuth'

const COUNTRIES = ['India', 'USA', 'UK', 'Germany', 'Switzerland', 'Australia', 'New Zealand', 'Singapore', 'Malaysia']

export default function AuthPage() {
  const { login, requestOtp, verifyOtp, register, loading } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', email: '', password: '', country: 'India', role: 'sender' })
  const [otpSent, setOtpSent] = useState(false)
  const [otp, setOtp] = useState('')
  const [otpInfo, setOtpInfo] = useState('')
  const [error, setError] = useState('')

  const routeFor = (user) => user.role === 'admin' ? '/admin' : user.role === 'receiver' ? '/receive' : '/send'

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      const user = mode === 'login'
        ? await login(form.email, form.password)
        : await register(form)
      navigate(routeFor(user))
    } catch (err) {
      setError(err.response?.data?.detail || 'Authentication failed')
    }
  }

  const sendOtp = async () => {
    setError('')
    setOtpInfo('')
    try {
      const result = await requestOtp(form.email, form.password)
      setOtpSent(true)
      setOtpInfo(result.dev_otp ? `Development OTP: ${result.dev_otp}` : result.message)
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not send OTP')
    }
  }

  const submitOtp = async () => {
    setError('')
    try {
      const user = await verifyOtp(form.email, otp)
      navigate(routeFor(user))
    } catch (err) {
      setError(err.response?.data?.detail || 'Invalid OTP')
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] grid place-items-center px-4 py-10">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-5xl grid lg:grid-cols-2 gap-6">
        <div className="glass-card p-8">
          <span className="badge-blue mb-5">Secure JWT + Email OTP</span>
          <h1 className="text-4xl font-black mb-4">Welcome to <span className="gradient-text">DeFiBridge Global</span></h1>
          <p className="text-gray-400 mb-6">Access your dedicated sender, receiver, or administrator portal with password and email OTP verification.</p>
          <div className="space-y-3">
            {[
              ['Multi-role portals', 'Separate secured dashboards for senders, receivers, and administrators.'],
              ['Email OTP verification', 'One-time passcodes add an additional layer of account protection.'],
              ['Blockchain settlement', 'Payments are routed through deployed smart contracts and AMM pools.'],
            ].map(([title, body]) => (
              <div key={title} className="bg-bg-secondary border border-border rounded-xl p-4">
                <p className="font-semibold">{title}</p>
                <p className="text-xs text-gray-500">{body}</p>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={submit} className="glass-card p-8 space-y-4">
          <div className="flex bg-bg-secondary rounded-xl p-1">
            {['login', 'register'].map(m => (
              <button type="button" key={m} onClick={() => setMode(m)} className={`flex-1 py-2 rounded-lg capitalize ${mode === m ? 'bg-brand-blue text-bg-primary font-bold' : 'text-gray-400'}`}>{m}</button>
            ))}
          </div>
          {mode === 'register' && <input className="input-field" placeholder="Full name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />}
          <input className="input-field" placeholder="Email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
          <input className="input-field" type="password" placeholder="Password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
          {mode === 'login' && (
            <div className="glass-card p-4 space-y-3 bg-brand-blue/5">
              <div className="grid sm:grid-cols-2 gap-2">
                <button type="button" onClick={sendOtp} className="btn-secondary">Send Email OTP</button>
                <input className="input-field" placeholder="6-digit OTP" value={otp} onChange={e => setOtp(e.target.value)} />
              </div>
              <button type="button" disabled={!otpSent || otp.length !== 6} onClick={submitOtp} className="btn-success w-full">Verify OTP & Login</button>
              {otpInfo && <p className="text-xs text-brand-green">{otpInfo}</p>}
            </div>
          )}
          {mode === 'register' && (
            <div className="grid sm:grid-cols-2 gap-3">
              <select className="select-field" value={form.country} onChange={e => setForm({ ...form, country: e.target.value })}>
                {COUNTRIES.map(c => <option key={c}>{c}</option>)}
              </select>
              <select className="select-field" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
                <option value="sender">Sender</option>
                <option value="receiver">Receiver</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          )}
          {error && <div className="text-sm text-brand-red bg-brand-red/10 border border-brand-red/30 rounded-xl p-3">{error}</div>}
          <button disabled={loading} className="btn-primary w-full">{loading ? 'Please wait...' : mode === 'login' ? 'Login with Password' : 'Create Account'}</button>
        </form>
      </motion.div>
    </div>
  )
}
