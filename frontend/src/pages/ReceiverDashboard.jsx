import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useWebSocket } from '../hooks/useWebSocket'
import { useApi } from '../hooks/useApi'
import { useAuth } from '../hooks/useAuth'
import { useNavigate } from 'react-router-dom'

function BalanceCard({ bal }) {
  return (
    <motion.div layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
      className="glass-card p-4 flex items-center gap-4">
      <div className="w-10 h-10 rounded-full bg-brand-blue/10 flex items-center justify-center font-bold text-brand-blue text-sm">
        {bal.currency}
      </div>
      <div className="flex-1">
        <p className="font-bold text-lg ticker">{bal.balance.toLocaleString(undefined, { maximumFractionDigits: 4 })}</p>
        <p className="text-xs text-gray-400">{bal.token}</p>
      </div>
    </motion.div>
  )
}

function TxRow({ tx }) {
  const isReceived = tx.direction === 'received'
  return (
    <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
      className="glass-card p-4 flex items-center gap-4">
      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${isReceived ? 'bg-brand-green/20 text-brand-green' : 'bg-brand-blue/20 text-brand-blue'}`}>
        {isReceived ? '↓' : '↑'}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className={`font-semibold text-sm ${isReceived ? 'text-brand-green' : 'text-brand-blue'}`}>
            {isReceived ? 'Received' : 'Sent'}
          </span>
          <span className="badge-purple text-xs">{tx.hops || 2} hop{(tx.hops || 2) > 1 ? 's' : ''}</span>
        </div>
        <p className="text-xs text-gray-400 truncate mt-0.5">{tx.memo}</p>
      </div>
      <div className="text-right shrink-0">
        <p className={`font-bold ticker ${isReceived ? 'text-brand-green' : 'text-white'}`}>
          {isReceived ? '+' : '-'}{(isReceived ? tx.amountOut : tx.amountIn).toFixed(4)}
        </p>
        <p className="text-xs text-gray-500">{isReceived ? tx.tokenOut : tx.tokenIn}</p>
      </div>
    </motion.div>
  )
}

export default function ReceiverDashboard() {
  const api = useApi()
  const { user } = useAuth()
  const navigate = useNavigate()
  const { messages, connected } = useWebSocket()

  const [users, setUsers]       = useState([])
  const [selected, setSelected] = useState(null)
  const [balances, setBalances] = useState([])
  const [history, setHistory]   = useState([])
  const [notifs, setNotifs]     = useState([])
  const [loading, setLoading]   = useState(false)

  useEffect(() => {
    if (!user) {
      navigate('/auth')
      return
    }
    api.getUsers().then(list => {
      setUsers(list)
      if (user) setSelected(list.find(u => u.id === user.id) || null)
    }).catch(() => {})
  }, [user])

  useEffect(() => {
    if (!selected) return
    setLoading(true)
    Promise.all([
      api.getBalances(selected.id),
      api.getPaymentHistory(selected.id),
    ]).then(([bals, hist]) => {
      setBalances(bals)
      setHistory(hist.transactions || [])
    }).finally(() => setLoading(false))
  }, [selected])

  // React to WS payment_completed
  useEffect(() => {
    const latest = messages[0]
    if (!latest || latest.type !== 'payment_completed') return
    if (!selected) return
    if (latest.receiverId === selected.id || latest.receiver?.toLowerCase() === selected.address?.toLowerCase()) {
      // New payment received!
      setNotifs(prev => [{ ...latest, id: Date.now() }, ...prev.slice(0, 4)])
      // Refresh balances
      api.getBalances(selected.id).then(setBalances)
      api.getPaymentHistory(selected.id).then(r => setHistory(r.transactions || []))
    }
  }, [messages, selected])

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h1 className="section-title">Receiver Dashboard</h1>
        <p className="section-sub">Live wallet updates & transaction history</p>
      </motion.div>

      {/* User portal identity */}
      <div className="glass-card p-5 mb-6">
        <label className="text-sm text-gray-400 mb-2 block">Logged-in Receiver</label>
        <div className="select-field max-w-sm flex items-center gap-2">
          <span>{selected?.flag}</span>
          <span>{selected?.name || 'Loading account...'}</span>
          <span className="text-gray-500">({selected?.country})</span>
        </div>
      </div>

      {/* Notifications */}
      <AnimatePresence>
        {notifs.map(n => (
          <motion.div key={n.id} initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}
            className="glass-card border border-brand-green/40 p-4 mb-4 flex items-center gap-3">
            <span className="text-2xl">💸</span>
            <div>
              <p className="font-bold text-brand-green">Incoming Payment!</p>
              <p className="text-sm text-gray-400">
                You received <span className="text-white font-mono">{n.amountOut?.toFixed(4)} {n.tokenOut}</span> from {n.sender}
              </p>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>

      {selected ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Balances */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <h2 className="font-semibold">Wallet Balances</h2>
              <span className={`w-2 h-2 rounded-full ${connected ? 'bg-brand-green animate-pulse-slow' : 'bg-gray-600'}`} />
            </div>
            {loading ? (
              <div className="text-gray-500 text-sm">Loading...</div>
            ) : balances.length === 0 ? (
              <div className="text-gray-500 text-sm">No balances found</div>
            ) : (
              <div className="space-y-3">
                {balances.map(b => <BalanceCard key={b.token} bal={b} />)}
              </div>
            )}
          </div>

          {/* Transaction History */}
          <div className="lg:col-span-2">
            <h2 className="font-semibold mb-3">Transaction History</h2>
            {loading ? (
              <div className="text-gray-500 text-sm">Loading...</div>
            ) : history.length === 0 ? (
              <div className="glass-card p-8 text-center text-gray-500">
                <p className="text-3xl mb-3">📭</p>
                <p>No transactions yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {history.map(tx => <TxRow key={tx.txHash + tx.direction} tx={tx} />)}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="glass-card p-16 text-center text-gray-500">
          <p className="text-4xl mb-4">👤</p>
          <p className="text-lg">Select a user to view their dashboard</p>
        </div>
      )}
    </div>
  )
}
