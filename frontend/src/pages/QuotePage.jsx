import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import CountrySelector from '../components/CountrySelector'
import { useApi } from '../hooks/useApi'

export default function QuotePage() {
  const api = useApi()
  const [sender, setSender]   = useState(null)
  const [receiver, setReceiver] = useState(null)
  const [amount, setAmount]   = useState('')
  const [quote, setQuote]     = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState('')

  const handleQuote = async () => {
    if (!sender || !receiver || !amount) return
    setLoading(true); setError(''); setQuote(null)
    try {
      const q = await api.getQuote({ sender_country: sender.name, receiver_country: receiver.name, amount: parseFloat(amount) })
      setQuote(q)
    } catch (e) {
      setError(e.response?.data?.detail || 'Failed to get quote')
    } finally { setLoading(false) }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h1 className="section-title">Payment Quote</h1>
        <p className="section-sub">Full hop-by-hop route breakdown with fees and slippage</p>
      </motion.div>

      <div className="glass-card p-6 space-y-5 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <CountrySelector label="From Country" value={sender?.name} onChange={setSender} exclude={receiver?.name} />
          <CountrySelector label="To Country" value={receiver?.name} onChange={setReceiver} exclude={sender?.name} />
        </div>

        <div>
          <label className="text-sm text-gray-400 mb-1.5 block">Amount ({sender?.currency || 'TOKEN'})</label>
          <input type="number" placeholder="e.g. 50000" value={amount}
            onChange={e => { setAmount(e.target.value); setQuote(null) }}
            className="input-field text-xl font-bold" />
        </div>

        <button onClick={handleQuote} disabled={!sender || !receiver || !amount || loading}
          className="btn-primary w-full py-4">
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-4 h-4 border-2 border-bg-primary/40 border-t-bg-primary rounded-full animate-spin" />
              Computing route...
            </span>
          ) : '📊 Get Full Quote'}
        </button>
      </div>

      {error && <div className="glass-card p-4 border border-brand-red/40 text-brand-red text-sm mb-4">⚠️ {error}</div>}

      <AnimatePresence>
        {quote && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>

            {/* Route visualization */}
            <div className="glass-card p-6 mb-4">
              <h3 className="font-bold text-white mb-4">🔀 Route Breakdown</h3>
              <div className="flex flex-col gap-3">
                {quote.hops.map((hop, i) => (
                  <motion.div key={i} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.15 }}>
                    <div className="flex items-stretch gap-3">
                      <div className="flex flex-col items-center">
                        <div className="w-8 h-8 rounded-full bg-brand-blue/20 border border-brand-blue/50 flex items-center justify-center text-brand-blue text-xs font-bold">{hop.hop}</div>
                        {i < quote.hops.length - 1 && <div className="w-0.5 bg-border/50 flex-1 my-1" />}
                      </div>
                      <div className="flex-1 glass-card p-4 mb-1">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3 font-mono text-sm">
                            <div>
                              <p className="text-gray-400 text-xs">Input</p>
                              <p className="text-white font-bold">{hop.amount_in.toLocaleString(undefined, { maximumFractionDigits: 4 })}</p>
                              <p className="text-brand-blue text-xs">{hop.token_in}</p>
                            </div>
                            <span className="text-brand-blue text-xl">→</span>
                            <div>
                              <p className="text-gray-400 text-xs">Output</p>
                              <p className="text-brand-green font-bold">{hop.amount_out.toLocaleString(undefined, { maximumFractionDigits: 4 })}</p>
                              <p className="text-brand-green text-xs">{hop.token_out}</p>
                            </div>
                          </div>
                          <div className="text-right text-xs">
                            <p className="text-gray-500">Pool</p>
                            <p className="font-mono text-gray-400">{hop.pool.slice(0, 10)}...</p>
                            <p className="text-brand-gold mt-1">Rate: {(hop.amount_out / hop.amount_in).toFixed(6)}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Summary */}
            <div className="glass-card p-6">
              <h3 className="font-bold text-white mb-4">📋 Quote Summary</h3>
              <div className="grid grid-cols-2 gap-4">
                {[
                  { l: 'You Send', v: `${parseFloat(amount).toLocaleString()} ${quote.token_in}`, c: 'text-white text-xl font-black' },
                  { l: 'Receiver Gets', v: `${quote.final_amount_out.toFixed(4)} ${quote.token_out}`, c: 'text-brand-green text-xl font-black' },
                  { l: 'Exchange Rate', v: `1 ${quote.token_in} = ${quote.exchange_rate.toFixed(6)} ${quote.token_out}`, c: 'text-brand-blue' },
                  { l: 'Platform Fee (0.3%)', v: `${quote.platform_fee.toFixed(4)} ${quote.token_in}`, c: 'text-brand-gold' },
                  { l: 'Slippage', v: `${quote.total_slippage_bps.toFixed(1)} bps (${(quote.total_slippage_bps / 100).toFixed(3)}%)`, c: 'text-gray-300' },
                  { l: 'Estimated Time', v: `~${quote.estimated_time_seconds} seconds`, c: 'text-brand-purple' },
                ].map(s => (
                  <div key={s.l} className="bg-bg-secondary rounded-xl p-4">
                    <p className="text-xs text-gray-500 mb-1">{s.l}</p>
                    <p className={`font-semibold ${s.c}`}>{s.v}</p>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
