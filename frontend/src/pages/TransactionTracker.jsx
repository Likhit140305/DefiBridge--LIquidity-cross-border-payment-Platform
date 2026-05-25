import { useWebSocket } from '../hooks/useWebSocket'
import { motion, AnimatePresence } from 'framer-motion'

const STEP_ICONS  = ['🔓', '⚡', '✅']
const STEP_LABELS = ['Approve Token Spend', 'Execute Blockchain Swap', 'Payment Confirmed']

export default function TransactionTracker() {
  const { messages, connected } = useWebSocket()

  // Track most recent payment flow
  const started   = messages.find(m => m.type === 'payment_started')
  const steps     = messages.filter(m => m.type === 'payment_step').slice(0, 2).reverse()
  const completed = messages.find(m => m.type === 'payment_completed')

  const currentStep = completed ? 3 : steps.length

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h1 className="section-title">Transaction Tracker</h1>
        <p className="section-sub">Live step-by-step blockchain payment progress</p>
      </motion.div>

      {/* Connection status */}
      <div className="flex items-center gap-2 mb-6 text-sm">
        <span className={`w-2.5 h-2.5 rounded-full ${connected ? 'bg-brand-green animate-pulse-slow' : 'bg-gray-600'}`} />
        <span className={connected ? 'text-brand-green' : 'text-gray-500'}>
          {connected ? 'Connected to live feed' : 'Disconnected — reconnecting...'}
        </span>
      </div>

      {/* Active payment info */}
      <AnimatePresence>
        {started && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            className="glass-card p-5 mb-6 border border-brand-blue/30">
            <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">Active Payment</p>
            <div className="flex items-center gap-4">
              <div>
                <p className="font-bold">{started.sender}</p>
                <p className="text-xs text-gray-400">{started.tokenIn}</p>
              </div>
              <div className="flex-1 flex items-center gap-2">
                <div className="flex-1 h-0.5 bg-gradient-to-r from-brand-blue to-brand-purple" />
                <span className="text-xl">🌐</span>
                <div className="flex-1 h-0.5 bg-gradient-to-r from-brand-purple to-brand-green" />
              </div>
              <div className="text-right">
                <p className="font-bold">{started.receiver}</p>
                <p className="text-xs text-gray-400">{started.tokenOut}</p>
              </div>
            </div>
            <p className="text-brand-gold font-mono text-lg font-bold mt-3">
              {started.amount?.toLocaleString()} {started.tokenIn}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Step tracker */}
      <div className="glass-card p-6 mb-6">
        <h2 className="font-semibold mb-6">Execution Steps</h2>
        <div className="space-y-4">
          {STEP_LABELS.map((label, i) => {
            const done    = i < currentStep
            const active  = i === currentStep && !completed
            const pending = i > currentStep

            return (
              <motion.div key={label} layout className="flex items-start gap-4">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg border-2 shrink-0 transition-all duration-500 ${
                  done    ? 'bg-brand-green border-brand-green' :
                  active  ? 'border-brand-blue animate-glow-blue' :
                            'border-border opacity-40'
                }`}>
                  {done ? '✓' : STEP_ICONS[i]}
                </div>
                <div className="flex-1 pt-1">
                  <p className={`font-semibold ${done ? 'text-brand-green' : active ? 'text-brand-blue' : 'text-gray-500'}`}>
                    {label}
                  </p>
                  {active && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2 mt-1">
                      <span className="w-3 h-3 border-2 border-brand-blue/40 border-t-brand-blue rounded-full animate-spin" />
                      <span className="text-xs text-gray-400">Processing on blockchain...</span>
                    </motion.div>
                  )}
                  {done && steps[i] && (
                    <p className="text-xs text-gray-500 font-mono mt-0.5">
                      tx: {steps[i]?.txHash?.slice(0, 20)}...
                    </p>
                  )}
                </div>
                {done && <span className="badge-green text-xs shrink-0">Done</span>}
                {active && <span className="badge-blue text-xs shrink-0">Active</span>}
                {pending && <span className="badge text-xs bg-gray-800 text-gray-500 shrink-0">Pending</span>}
              </motion.div>
            )
          })}
        </div>
      </div>

      {/* Completed */}
      <AnimatePresence>
        {completed && (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
            className="glass-card p-6 border border-brand-green/40 text-center">
            <div className="text-5xl mb-3">🎉</div>
            <h3 className="font-black text-xl text-brand-green mb-2">Payment Complete!</h3>
            <p className="text-gray-400 text-sm">
              <span className="text-white font-bold">{completed.amountIn?.toFixed(4)} {completed.tokenIn}</span>
              {' '}→{' '}
              <span className="text-brand-green font-bold">{completed.amountOut?.toFixed(4)} {completed.tokenOut}</span>
            </p>
            <p className="font-mono text-xs text-gray-600 mt-3 break-all">{completed.txHash}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {!started && !completed && (
        <div className="glass-card p-12 text-center text-gray-500">
          <p className="text-4xl mb-4">📡</p>
          <p className="text-lg">Waiting for a payment to be initiated</p>
          <p className="text-sm mt-2">Go to <span className="text-brand-blue">Send Payment</span> to start a transfer</p>
        </div>
      )}
    </div>
  )
}
