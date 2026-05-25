import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useApi } from '../hooks/useApi'

function EventCard({ evt }) {
  return (
    <div className="glass-card p-4 border border-brand-purple/30">
      <div className="flex items-center justify-between mb-3">
        <span className="badge-purple">{evt.event}</span>
        <span className="text-xs text-gray-500">Block event</span>
      </div>
      <div className="space-y-2 font-mono text-xs">
        {[
          ['Payment ID',   evt.paymentId],
          ['Sender',       evt.sender],
          ['Receiver',     evt.receiver],
          ['Token In',     evt.tokenIn],
          ['Token Out',    evt.tokenOut],
          ['Amount In',    evt.amountIn?.toFixed(6)],
          ['Amount Out',   evt.amountOut?.toFixed(6)],
          ['Platform Fee', evt.platformFee?.toFixed(6)],
          ['Hops',         evt.hops],
          ['Memo',         evt.memo],
        ].map(([k, v]) => v !== undefined && (
          <div key={k} className="flex gap-2">
            <span className="text-gray-500 w-28 shrink-0">{k}:</span>
            <span className="text-white break-all">{String(v)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function Explorer() {
  const api = useApi()
  const [txHash, setTxHash] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError]   = useState('')

  const handleVerify = async () => {
    if (!txHash.trim()) return
    setLoading(true); setError(''); setResult(null)
    try {
      const r = await api.verifyTx(txHash.trim())
      setResult(r)
    } catch (e) {
      setError(e.response?.data?.detail || 'Transaction not found')
    } finally { setLoading(false) }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h1 className="section-title">Blockchain Explorer</h1>
        <p className="section-sub">Look up any transaction by hash and decode smart contract events</p>
      </motion.div>

      <div className="glass-card p-6 mb-6">
        <label className="text-sm text-gray-400 mb-2 block">Transaction Hash</label>
        <div className="flex gap-3">
          <input
            className="input-field font-mono text-sm flex-1"
            placeholder="0x..."
            value={txHash}
            onChange={e => { setTxHash(e.target.value); setResult(null) }}
            onKeyDown={e => e.key === 'Enter' && handleVerify()}
          />
          <button onClick={handleVerify} disabled={!txHash || loading} className="btn-primary px-5">
            {loading ? <span className="w-4 h-4 border-2 border-bg-primary/40 border-t-bg-primary rounded-full animate-spin" /> : '🔍'}
          </button>
        </div>
      </div>

      {error && <div className="glass-card p-4 border border-brand-red/40 text-brand-red text-sm mb-4">⚠️ {error}</div>}

      <AnimatePresence>
        {result && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">

            {/* Tx details */}
            <div className="glass-card p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-bold">Transaction Details</h2>
                <span className={`badge ${result.status === 'success' ? 'badge-green' : 'bg-brand-red/20 text-brand-red'}`}>
                  {result.status}
                </span>
              </div>
              <div className="space-y-2 font-mono text-sm">
                {[
                  ['TX Hash',    result.tx_hash],
                  ['Block',      result.block_number],
                  ['From',       result.from_address],
                  ['To',         result.to_address],
                  ['Gas Used',   result.gas_used?.toLocaleString()],
                  ['Timestamp',  new Date(result.timestamp * 1000).toLocaleString()],
                ].map(([k, v]) => (
                  <div key={k} className="flex gap-2">
                    <span className="text-gray-500 w-24 shrink-0 text-xs">{k}:</span>
                    <span className="text-white break-all text-xs">{v}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Decoded events */}
            {result.events?.length > 0 && (
              <div>
                <h2 className="font-bold mb-3">Decoded Events ({result.events.length})</h2>
                <div className="space-y-3">
                  {result.events.map((evt, i) => <EventCard key={i} evt={evt} />)}
                </div>
              </div>
            )}
            {result.events?.length === 0 && (
              <div className="glass-card p-6 text-center text-gray-500">No PaymentExecuted events found</div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
