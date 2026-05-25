import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import CountrySelector from '../components/CountrySelector'
import LiveFeed from '../components/LiveFeed'
import { useWebSocket } from '../hooks/useWebSocket'
import { useApi } from '../hooks/useApi'
import { useAuth } from '../hooks/useAuth'

const STEPS = ['Approve Token', 'Execute Swap', 'Confirmed']

export default function SenderDashboard() {
  const api = useApi()
  const { user } = useAuth()
  const navigate = useNavigate()
  const { messages, connected } = useWebSocket()

  const [users, setUsers]           = useState([])
  const [sender, setSender]         = useState(null)
  const [receiver, setReceiver]     = useState(null)
  const [amount, setAmount]         = useState('')
  const [quote, setQuote]           = useState(null)
  const [balances, setBalances]     = useState([])
  const [loading, setLoading]       = useState(false)
  const [executing, setExecuting]   = useState(false)
  const [step, setStep]             = useState(-1)
  const [result, setResult]         = useState(null)
  const [error, setError]           = useState('')

  useEffect(() => {
    if (!user) {
      navigate('/auth')
      return
    }
    api.getUsers().then(list => {
      setUsers(list)
      setSender(list.find(u => u.id === user.id) || null)
    }).catch(() => {})
  }, [user])

  useEffect(() => {
    if (sender) api.getBalances(sender.id).then(setBalances).catch(() => {})
  }, [sender])

  // Track payment steps from WS
  useEffect(() => {
    const latest = messages[0]
    if (!latest) return
    if (latest.type === 'payment_step')      setStep(latest.step - 1)
    if (latest.type === 'payment_completed') setStep(2)
  }, [messages])

  const handleQuote = async () => {
    if (!sender || !receiver || !amount) return
    setLoading(true); setError(''); setQuote(null)
    try {
      const q = await api.getQuote({ sender_country: sender.country, receiver_country: receiver.country, amount: parseFloat(amount) })
      setQuote(q)
    } catch (e) {
      setError(e.response?.data?.detail || 'Quote failed. Is the backend running?')
    } finally { setLoading(false) }
  }

  const handleExecute = async () => {
    if (!quote || !sender || !receiver) return
    setExecuting(true); setError(''); setStep(0); setResult(null)
    try {
      const r = await api.executePayment({
        sender_id: sender.id, receiver_id: receiver.id,
        amount: parseFloat(amount), memo: `${sender.country} → ${receiver.country} via DeFiBridge`
      })
      setResult(r)
      // Refresh balances
      api.getBalances(sender.id).then(setBalances)
    } catch (e) {
      setError(e.response?.data?.detail || 'Execution failed')
      setStep(-1)
    } finally { setExecuting(false) }
  }

  const senderBalance = balances.find(b => b.token === sender?.token)

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h1 className="section-title">Send Payment</h1>
        <p className="section-sub">Cross-border transfer via blockchain AMM pools</p>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Form */}
        <div className="lg:col-span-2 space-y-5">

          {/* User selectors */}
          <div className="glass-card p-6 space-y-5">
            <h2 className="font-semibold text-brand-blue text-sm uppercase tracking-wider">👤 Your Account & Beneficiary</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm text-gray-400 mb-1.5 block">Logged-in Sender</label>
                <div className="select-field flex items-center gap-2">
                  <span>{sender?.flag}</span>
                  <span>{sender?.name || 'Loading account...'}</span>
                  <span className="text-gray-500">({sender?.country})</span>
                </div>
              </div>
              <div>
                <label className="text-sm text-gray-400 mb-1.5 block">Beneficiary / Receiver</label>
                <select className="select-field" value={receiver?.id || ''} onChange={e => setReceiver(users.find(u => u.id === e.target.value))}>
                  <option value="" disabled>Select beneficiary...</option>
                  {users.filter(u => u.id !== sender?.id && u.id !== 'admin').map(u => <option key={u.id} value={u.id}>{u.flag} {u.name} ({u.country})</option>)}
                </select>
              </div>
            </div>

            {sender && (
              <div className="flex items-center gap-3 bg-brand-blue/5 rounded-xl p-3 border border-brand-blue/20">
                <span className="text-2xl">{sender.flag}</span>
                <div>
                  <p className="font-semibold text-sm">{sender.name}</p>
                  <p className="text-xs text-gray-400">
                    Balance: <span className="text-brand-green font-mono">
                      {senderBalance ? `${senderBalance.balance.toLocaleString(undefined, {maximumFractionDigits: 2})} ${senderBalance.token}` : 'Loading...'}
                    </span>
                  </p>
                </div>
                {receiver && (
                  <>
                    <div className="flex-1 flex items-center justify-center text-brand-blue text-2xl">→</div>
                    <div className="text-right">
                      <p className="font-semibold text-sm">{receiver.name}</p>
                      <p className="text-xs text-gray-400">{receiver.flag} {receiver.country}</p>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Amount */}
          <div className="glass-card p-6">
            <h2 className="font-semibold text-brand-blue text-sm uppercase tracking-wider mb-4">💱 Amount</h2>
            <div className="relative">
              <input
                type="number" placeholder="Enter amount"
                value={amount} onChange={e => { setAmount(e.target.value); setQuote(null) }}
                className="input-field text-2xl font-bold pr-20 py-4"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 font-semibold">
                {sender?.currency || 'TOKEN'}
              </span>
            </div>
            <div className="flex gap-3 mt-3">
              {[1000, 10000, 50000, 100000].map(v => (
                <button key={v} onClick={() => { setAmount(String(v)); setQuote(null) }}
                  className="text-xs px-3 py-1.5 rounded-lg border border-border hover:border-brand-blue/50 hover:text-brand-blue transition-colors">
                  {v.toLocaleString()}
                </button>
              ))}
            </div>
          </div>

          {/* Quote button */}
          <button
            onClick={handleQuote}
            disabled={!sender || !receiver || !amount || loading}
            className="btn-secondary w-full py-4 text-base"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-4 h-4 border-2 border-brand-blue/40 border-t-brand-blue rounded-full animate-spin" />
                Getting Quote...
              </span>
            ) : '📊 Get Quote'}
          </button>

          {/* Quote result */}
          <AnimatePresence>
            {quote && (
              <motion.div
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className="glass-card p-6 border border-brand-green/30"
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-brand-green">✅ Quote Ready</h3>
                  <span className="tag">{quote.route_label}</span>
                </div>

                {/* Hop breakdown */}
                <div className="mb-5">
                  <p className="text-xs text-gray-500 uppercase tracking-wider mb-3">Route Breakdown</p>
                  <div className="space-y-2">
                    {quote.hops.map(hop => (
                      <div key={hop.hop} className="flex items-center gap-3 bg-bg-secondary rounded-xl p-3">
                        <span className="badge-purple">Hop {hop.hop}</span>
                        <div className="flex-1 flex items-center gap-2 font-mono text-sm">
                          <span className="text-white">{hop.amount_in.toFixed(4)} <span className="text-gray-400">{hop.token_in}</span></span>
                          <span className="text-brand-blue">→</span>
                          <span className="text-brand-green">{hop.amount_out.toFixed(4)} <span className="text-gray-400">{hop.token_out}</span></span>
                        </div>
                        <span className="text-xs text-gray-600 font-mono truncate max-w-24">{hop.pool.slice(0,8)}...</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                  {[
                    { l: 'You Send',    v: `${parseFloat(amount).toLocaleString()} ${quote.token_in}`, c: 'text-white' },
                    { l: 'They Receive', v: `${quote.final_amount_out.toFixed(4)} ${quote.token_out}`, c: 'text-brand-green' },
                    { l: 'Exchange Rate', v: `1 ${quote.token_in} = ${quote.exchange_rate.toFixed(6)} ${quote.token_out}`, c: 'text-brand-blue' },
                    { l: 'Platform Fee', v: `${quote.platform_fee.toFixed(4)} ${quote.token_in} (0.3%)`, c: 'text-brand-gold' },
                  ].map(s => (
                    <div key={s.l} className="bg-bg-secondary rounded-xl p-3">
                      <p className="text-xs text-gray-500 mb-1">{s.l}</p>
                      <p className={`font-semibold text-sm ${s.c}`}>{s.v}</p>
                    </div>
                  ))}
                </div>

                <button
                  onClick={handleExecute}
                  disabled={executing}
                  className="btn-success w-full py-4 text-base"
                >
                  {executing ? (
                    <span className="flex items-center justify-center gap-2">
                      <span className="w-4 h-4 border-2 border-bg-primary/40 border-t-bg-primary rounded-full animate-spin" />
                      Executing on Blockchain...
                    </span>
                  ) : '🔗 Execute Payment'}
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Step progress */}
          <AnimatePresence>
            {step >= 0 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card p-5">
                <p className="text-sm font-semibold mb-4">Transaction Progress</p>
                <div className="flex items-center gap-2">
                  {STEPS.map((s, i) => (
                    <div key={s} className="flex items-center gap-2 flex-1">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 border-2 transition-all duration-500 ${
                        i < step ? 'bg-brand-green border-brand-green text-bg-primary' :
                        i === step ? 'border-brand-blue text-brand-blue animate-pulse' :
                        'border-border text-gray-600'
                      }`}>{i < step ? '✓' : i + 1}</div>
                      <span className={`text-xs flex-1 ${i === step ? 'text-brand-blue' : i < step ? 'text-brand-green' : 'text-gray-600'}`}>{s}</span>
                      {i < STEPS.length - 1 && <div className={`h-0.5 flex-1 ${i < step ? 'bg-brand-green' : 'bg-border'}`} />}
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Result */}
          <AnimatePresence>
            {result && (
              <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}
                className="glass-card p-6 border border-brand-green/40">
                <h3 className="font-bold text-brand-green text-lg mb-4">🎉 Payment Confirmed!</h3>
                <div className="space-y-2 font-mono text-sm">
                  {[
                    ['TX Hash', result.tx_hash],
                    ['Payment ID', result.payment_id],
                    ['Amount Sent', `${result.amount_in.toFixed(4)} ${result.token_in}`],
                    ['Amount Received', `${result.amount_out.toFixed(4)} ${result.token_out}`],
                    ['Block', result.block_number],
                  ].map(([k, v]) => (
                    <div key={k} className="flex gap-2">
                      <span className="text-gray-500 w-36 shrink-0">{k}:</span>
                      <span className="text-white break-all">{v}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {error && (
            <div className="glass-card p-4 border border-brand-red/40 text-brand-red text-sm">
              ⚠️ {error}
            </div>
          )}
        </div>

        {/* Right: Live Feed */}
        <div className="h-[600px]">
          <LiveFeed messages={messages} connected={connected} />
        </div>
      </div>
    </div>
  )
}
