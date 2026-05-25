import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { useApi } from '../hooks/useApi'
import { useAuth } from '../hooks/useAuth'

const COLORS = ['#38bdf8', '#34d399', '#a78bfa', '#fbbf24', '#f87171']

export default function AdminDashboard() {
  const api = useApi()
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.getAdminAnalytics().then(setData).catch(e => setError(e.response?.data?.detail || 'Login as admin to view analytics'))
  }, [])

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="glass-card p-8 text-center">
          <h1 className="text-2xl font-bold mb-2">Admin access required</h1>
          <p className="text-gray-400">Login with admin@defibridge.local / Admin@123</p>
        </div>
      </div>
    )
  }

  if (error) return <div className="max-w-3xl mx-auto px-4 py-16 text-brand-red">{error}</div>
  if (!data) return <div className="max-w-7xl mx-auto px-4 py-10 text-gray-400">Loading admin analytics...</div>

  const stats = [
    ['Users', data.total_users],
    ['Transactions', data.total_transactions],
    ['Volume', data.total_volume_usd_estimate.toLocaleString()],
    ['Fees', data.fees_collected.toFixed(4)],
    ['Pools', data.active_pools],
  ]

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="section-title">Admin Dashboard</h1>
        <p className="section-sub">System-wide fintech operations, liquidity, users, transactions, and blockchain settlement status</p>
      </motion.div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {stats.map(([label, value]) => <div key={label} className="stat-card"><span className="stat-label">{label}</span><span className="stat-value">{value}</span></div>)}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="glass-card p-6 h-80">
          <h2 className="font-bold mb-4">Volume by Country</h2>
          <ResponsiveContainer width="100%" height="85%">
            <BarChart data={data.volume_by_country}><XAxis dataKey="country" stroke="#94a3b8" /><YAxis stroke="#94a3b8" /><Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155' }} /><Bar dataKey="volume" fill="#38bdf8" radius={[8, 8, 0, 0]} /></BarChart>
          </ResponsiveContainer>
        </div>
        <div className="glass-card p-6 h-80">
          <h2 className="font-bold mb-4">Payment Statuses</h2>
          <ResponsiveContainer width="100%" height="85%">
            <PieChart><Pie data={data.status_breakdown} dataKey="count" nameKey="status" outerRadius={100} label>{data.status_breakdown.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155' }} /></PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="glass-card p-6 overflow-x-auto">
          <h2 className="font-bold mb-4">Active Liquidity Pools</h2>
          <table className="w-full text-sm"><tbody>{data.pools.map(p => <tr key={p.pair} className="border-b border-border"><td className="py-3 font-semibold">{p.pair}</td><td className="py-3 text-brand-green">{p.reserve_a.toLocaleString()} / {p.reserve_b.toLocaleString()}</td><td className="py-3 text-right text-gray-400">${p.total_liquidity_usd.toLocaleString()}</td></tr>)}</tbody></table>
        </div>
        <div className="glass-card p-6 overflow-x-auto">
          <h2 className="font-bold mb-4">All Users</h2>
          <table className="w-full text-sm"><tbody>{data.users.map(u => <tr key={u.id} className="border-b border-border"><td className="py-3">{u.name}<p className="text-xs text-gray-500">{u.email}</p></td><td className="py-3">{u.country}</td><td className="py-3"><span className="badge-purple">{u.role}</span></td></tr>)}</tbody></table>
        </div>
      </div>

      <div className="glass-card p-6 overflow-x-auto">
        <h2 className="font-bold mb-4">Blockchain Transactions</h2>
        <table className="w-full text-sm">
          <thead className="text-gray-500"><tr><th className="text-left py-2">Route</th><th className="text-left py-2">Amount</th><th className="text-left py-2">Status</th><th className="text-left py-2">Block</th><th className="text-left py-2">Tx</th></tr></thead>
          <tbody>{data.transactions.map(t => <tr key={t.id} className="border-t border-border"><td className="py-3">{t.sender} → {t.receiver}</td><td>{t.amount_in} {t.token_in} → {Number(t.amount_out || 0).toFixed(4)} {t.token_out}</td><td><span className="badge-green">{t.status}</span></td><td>{t.block_number}</td><td className="font-mono text-xs text-brand-blue">{t.tx_hash ? `${t.tx_hash.slice(0, 18)}...` : 'pending'}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  )
}
