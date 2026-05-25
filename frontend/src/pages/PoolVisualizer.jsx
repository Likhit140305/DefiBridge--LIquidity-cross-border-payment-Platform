import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area, CartesianGrid, Legend } from 'recharts'
import { useApi } from '../hooks/useApi'
import { useWebSocket } from '../hooks/useWebSocket'

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="glass-card p-3 text-xs border border-border">
      <p className="font-bold text-white mb-1">{label}</p>
      {payload.map(p => (
        <p key={p.name} style={{ color: p.color }}>{p.name}: {Number(p.value).toLocaleString()}</p>
      ))}
    </div>
  )
}

export default function PoolVisualizer() {
  const api = useApi()
  const { poolData } = useWebSocket()
  const [pools, setPools] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getPoolsStatus().then(p => { setPools(p); setLoading(false) }).catch(() => setLoading(false))
  }, [])

  // Prefer live WS data
  const displayPools = (poolData.length > 0 ? poolData : pools).filter(Boolean)

  const chartData = displayPools.map(p => ({
    name: p.pair?.replace('/USDc', '').replace('c', '') || p.token_a?.replace('c', ''),
    [`${p.token_a} Reserve`]: Math.round(p.reserve_a),
    'USD Reserve': Math.round(p.reserve_b),
    'Spot Price (USD)': Number(p.spot_price?.toFixed(4)),
    'TVL (USD)': Math.round(p.total_liquidity_usd),
  }))

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h1 className="section-title">Liquidity Pool Visualizer</h1>
        <p className="section-sub">Real-time AMM pool reserves — updates live via WebSocket after each swap</p>
      </motion.div>

      {loading ? (
        <div className="text-gray-500 text-center py-20">Loading pool data...</div>
      ) : displayPools.length === 0 ? (
        <div className="glass-card p-12 text-center text-gray-500">
          <p className="text-4xl mb-3">🏊</p>
          <p>No pool data. Deploy contracts and seed liquidity first.</p>
        </div>
      ) : (
        <>
          {/* Pool cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {displayPools.map((p, i) => (
              <motion.div key={p.pair} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                className="glass-card-hover p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="badge-blue text-xs">{p.pair?.replace('/USDc', '/USD')}</span>
                  <span className="live-dot" />
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-400">{p.token_a} Reserve</span>
                    <span className="font-mono text-white">{Math.round(p.reserve_a).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">USD Reserve</span>
                    <span className="font-mono text-brand-blue">{Math.round(p.reserve_b).toLocaleString()}</span>
                  </div>
                  <div className="pt-2 border-t border-border">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Spot Price</span>
                      <span className="font-mono text-brand-gold">${p.spot_price?.toFixed(4)}</span>
                    </div>
                    <div className="flex justify-between mt-1">
                      <span className="text-gray-400">TVL</span>
                      <span className="font-mono text-brand-green">${Math.round(p.total_liquidity_usd).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Reserves Bar Chart */}
          <div className="glass-card p-6 mb-6">
            <h2 className="font-bold mb-4">Pool Reserves Comparison</h2>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={chartData} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={v => v >= 1_000_000 ? `${(v/1_000_000).toFixed(1)}M` : v >= 1000 ? `${(v/1000).toFixed(0)}K` : v} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ color: '#94a3b8', fontSize: 12 }} />
                <Bar dataKey="USD Reserve" fill="#38bdf8" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* TVL Area Chart */}
          <div className="glass-card p-6">
            <h2 className="font-bold mb-4">Total Value Locked (USD) per Pool</h2>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="tvlGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#34d399" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#34d399" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={v => `$${(v/1000).toFixed(0)}K`} />
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="TVL (USD)" stroke="#34d399" fill="url(#tvlGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </div>
  )
}
