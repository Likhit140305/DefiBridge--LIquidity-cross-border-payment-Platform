import { motion, AnimatePresence } from 'framer-motion'

const TYPE_STYLES = {
  payment_completed: { border: 'border-brand-green/40', icon: '✅', color: 'text-brand-green' },
  payment_started:   { border: 'border-brand-blue/40',  icon: '🚀', color: 'text-brand-blue' },
  payment_step:      { border: 'border-brand-purple/40',icon: '⚡', color: 'text-brand-purple' },
  pool_update:       { border: 'border-brand-gold/40',  icon: '📊', color: 'text-brand-gold' },
  connected:         { border: 'border-gray-600',       icon: '🔗', color: 'text-gray-400' },
}

function FeedItem({ msg }) {
  const style = TYPE_STYLES[msg.type] || TYPE_STYLES.connected

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, height: 0 }}
      className={`glass-card border ${style.border} p-3 text-xs`}
    >
      <div className="flex items-start gap-2">
        <span className="text-base">{style.icon}</span>
        <div className="flex-1 min-w-0">
          {msg.type === 'payment_completed' && (
            <>
              <p className={`font-semibold ${style.color}`}>Payment Confirmed</p>
              <p className="text-gray-400 truncate">
                {msg.amountIn?.toFixed(2)} {msg.tokenIn} → {msg.amountOut?.toFixed(4)} {msg.tokenOut}
              </p>
              <p className="text-gray-500 mt-0.5">
                {msg.sender} → {msg.receiver}
              </p>
            </>
          )}
          {msg.type === 'payment_started' && (
            <>
              <p className={`font-semibold ${style.color}`}>Payment Initiated</p>
              <p className="text-gray-400">{msg.amount?.toFixed(2)} {msg.tokenIn} → {msg.tokenOut}</p>
            </>
          )}
          {msg.type === 'payment_step' && (
            <>
              <p className={`font-semibold ${style.color}`}>Step {msg.step}: {msg.label}</p>
              <p className="text-gray-500">{msg.status}</p>
            </>
          )}
          {msg.type === 'connected' && (
            <p className={style.color}>{msg.message}</p>
          )}
        </div>
        <span className="text-gray-600 shrink-0">
          {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
        </span>
      </div>
    </motion.div>
  )
}

export default function LiveFeed({ messages, connected }) {
  return (
    <div className="glass-card p-4 h-full flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-sm text-white">Live Blockchain Feed</h3>
        <div className="flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${connected ? 'bg-brand-green animate-pulse-slow' : 'bg-gray-600'}`} />
          <span className="text-xs text-gray-500">{connected ? 'Live' : 'Disconnected'}</span>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto space-y-2 min-h-0">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-600 text-sm gap-2">
            <span className="text-2xl">📡</span>
            <span>Waiting for events...</span>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {messages.slice(0, 20).map(msg => (
              <FeedItem key={msg.id} msg={msg} />
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  )
}
