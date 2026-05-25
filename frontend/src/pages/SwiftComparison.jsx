import { motion } from 'framer-motion'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, CartesianGrid } from 'recharts'

const METRICS = [
  {
    category: 'Settlement Time',
    swift:     '3–5 Business Days',
    defi:      '< 30 Seconds',
    swiftNum:  4320,
    defiNum:   0.5,
    unit:       'minutes',
    winner:     'DeFi',
    improvement: '12,000× faster',
  },
  {
    category: 'Total Cost (₹100,000)',
    swift:     '₹3,000–₹8,000',
    defi:      '₹300 (~0.3%)',
    swiftNum:  5000,
    defiNum:   300,
    unit:       '₹',
    winner:     'DeFi',
    improvement: '~17× cheaper',
  },
  {
    category: 'Transparency',
    swift:     'Opaque / Closed Network',
    defi:      'Fully On-Chain, Verifiable',
    swiftNum:  1,
    defiNum:   10,
    unit:       'score',
    winner:     'DeFi',
    improvement: 'Open & auditable',
  },
  {
    category: 'Intermediaries',
    swift:     '3–5 Correspondent Banks',
    defi:      '0 Intermediaries (Smart Contract)',
    swiftNum:  4,
    defiNum:   0,
    unit:       'parties',
    winner:     'DeFi',
    improvement: 'Trustless execution',
  },
  {
    category: 'Availability',
    swift:     'Business Hours Only',
    defi:      '24/7/365 Always-On',
    swiftNum:  40,
    defiNum:   168,
    unit:       'hrs/week',
    winner:     'DeFi',
    improvement: '4.2× more available',
  },
  {
    category: 'FX Rate Transparency',
    swift:     'Hidden Spreads (1–3%)',
    defi:      'On-Chain AMM Rate (0.3% fee)',
    swiftNum:  2,
    defiNum:   0.3,
    unit:       '% spread',
    winner:     'DeFi',
    improvement: '6× lower spread',
  },
]

const chartData = [
  { metric: 'Cost (₹)',       SWIFT: 5000,  DeFiBridge: 300 },
  { metric: 'Intermediaries', SWIFT: 4,     DeFiBridge: 0 },
  { metric: 'FX Spread %',    SWIFT: 2,     DeFiBridge: 0.3 },
  { metric: 'Hours/Week',     SWIFT: 40,    DeFiBridge: 168 },
]

const container = { hidden: {}, show: { transition: { staggerChildren: 0.08 } } }
const item = { hidden: { opacity: 0, x: -20 }, show: { opacity: 1, x: 0 } }

export default function SwiftComparison() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h1 className="section-title">SWIFT vs DeFiBridge Global</h1>
        <p className="section-sub">Traditional banking infrastructure vs decentralized finance — side-by-side comparison</p>
      </motion.div>

      {/* Summary banner */}
      <div className="glass-card p-6 mb-8 border border-brand-green/30 bg-gradient-to-r from-brand-green/5 to-transparent">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
          {[
            { icon: '⚡', v: '12,000×', l: 'Faster Settlement' },
            { icon: '💰', v: '~17×',    l: 'Cost Reduction' },
            { icon: '🔗', v: '0',        l: 'Intermediaries' },
            { icon: '🌐', v: '24/7',     l: 'Availability' },
          ].map(s => (
            <div key={s.l}>
              <div className="text-3xl mb-1">{s.icon}</div>
              <div className="text-2xl font-black gradient-text">{s.v}</div>
              <div className="text-xs text-gray-400 mt-0.5">{s.l}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Comparison table */}
      <div className="glass-card mb-8 overflow-hidden">
        <div className="grid grid-cols-4 gap-0 bg-bg-secondary p-4 border-b border-border">
          <div className="font-semibold text-sm text-gray-400">Metric</div>
          <div className="font-semibold text-sm text-center text-gray-400">🏦 SWIFT</div>
          <div className="font-semibold text-sm text-center text-brand-blue">🔗 DeFiBridge</div>
          <div className="font-semibold text-sm text-center text-brand-green">Improvement</div>
        </div>
        <motion.div variants={container} initial="hidden" animate="show">
          {METRICS.map((m, i) => (
            <motion.div key={m.category} variants={item}
              className={`grid grid-cols-4 gap-0 p-4 border-b border-border/50 ${i % 2 === 0 ? '' : 'bg-white/[0.02]'}`}>
              <div className="font-medium text-sm text-white pr-4">{m.category}</div>
              <div className="text-center">
                <span className="text-sm text-brand-red bg-brand-red/10 rounded-lg px-2 py-1 text-xs">{m.swift}</span>
              </div>
              <div className="text-center">
                <span className="text-sm text-brand-green bg-brand-green/10 rounded-lg px-2 py-1 text-xs">{m.defi}</span>
              </div>
              <div className="text-center">
                <span className="badge-green text-xs">{m.improvement}</span>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>

      {/* Bar chart */}
      <div className="glass-card p-6">
        <h2 className="font-bold mb-1">Visual Comparison</h2>
        <p className="text-xs text-gray-500 mb-5">Lower is better for cost, intermediaries, and spread</p>
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={chartData} barGap={8}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="metric" tick={{ fill: '#94a3b8', fontSize: 11 }} />
            <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
            <Tooltip
              contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8 }}
              labelStyle={{ color: '#fff' }}
            />
            <Legend wrapperStyle={{ color: '#94a3b8', fontSize: 12 }} />
            <Bar dataKey="SWIFT"      fill="#f87171" radius={[4,4,0,0]} />
            <Bar dataKey="DeFiBridge" fill="#34d399" radius={[4,4,0,0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* How it works */}
      <div className="glass-card p-6 mt-6">
        <h2 className="font-bold mb-4">How DeFiBridge Works</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { n: '1', t: 'Mint & Approve', d: 'User mints stablecoin (e.g. INRc) via ERC-20 smart contract and approves the PaymentRouter' },
            { n: '2', t: 'AMM Swap Route', d: 'PaymentRouter executes N-hop swap: INRc → USDc → GBPc using x·y=k constant product formula' },
            { n: '3', t: 'Receive', d: 'Receiver gets GBPc directly to their wallet. Event emitted on-chain for full transparency' },
          ].map(s => (
            <div key={s.n} className="bg-bg-secondary rounded-xl p-4">
              <div className="w-8 h-8 rounded-full bg-brand-blue/20 border border-brand-blue/50 flex items-center justify-center text-brand-blue font-bold text-sm mb-3">{s.n}</div>
              <h3 className="font-semibold text-sm mb-1">{s.t}</h3>
              <p className="text-xs text-gray-400">{s.d}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
