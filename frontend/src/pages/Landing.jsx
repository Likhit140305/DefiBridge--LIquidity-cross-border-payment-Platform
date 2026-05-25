import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'

const FEATURES = [
  { icon: '⚡', title: 'Instant Settlement', desc: 'Sub-30 second cross-border transfers via AMM pools on Ethereum-compatible blockchain', color: 'text-brand-blue' },
  { icon: '💰', title: '0.3% Total Cost', desc: 'Platform fee + AMM swap fee. Up to 99% cheaper than traditional wire transfers', color: 'text-brand-green' },
  { icon: '🔗', title: 'Fully On-Chain', desc: 'All swaps execute on Solidity smart contracts. Every transaction is verifiable and immutable', color: 'text-brand-purple' },
  { icon: '🌍', title: '9 Countries', desc: 'INR · USD · EUR · GBP · CHF · AUD · NZD · SGD · MYR — all routed through USD liquidity hub', color: 'text-brand-gold' },
]

const ROUTES = [
  { from: '🇮🇳 INR', to: '🇬🇧 GBP', hops: 'INRc → USDc → GBPc' },
  { from: '🇲🇾 MYR', to: '🇩🇪 EUR', hops: 'MYRc → USDc → EURc' },
  { from: '🇦🇺 AUD', to: '🇸🇬 SGD', hops: 'AUDc → USDc → SGDc' },
  { from: '🇳🇿 NZD', to: '🇨🇭 CHF', hops: 'NZDc → USDc → CHFc' },
]

const container = { hidden: {}, show: { transition: { staggerChildren: 0.1 } } }
const item = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }

export default function Landing() {
  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="relative pt-20 pb-32 px-4 overflow-hidden">
        {/* Background orbs */}
        <div className="absolute top-20 left-1/4 w-96 h-96 bg-brand-blue/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-40 right-1/4 w-80 h-80 bg-brand-purple/5 rounded-full blur-3xl pointer-events-none" />

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="max-w-4xl mx-auto text-center"
        >
          <div className="badge-blue mb-6 inline-flex items-center gap-2">
            <span className="live-dot" />
            Blockchain-Powered · AMM Liquidity Pools · Solidity Smart Contracts
          </div>

          <h1 className="text-5xl sm:text-7xl font-black tracking-tight mb-6 leading-tight">
            Cross-Border Payments
            <br />
            <span className="gradient-text">Reimagined on DeFi</span>
          </h1>

          <p className="text-xl text-gray-400 mb-10 max-w-2xl mx-auto leading-relaxed">
            DeFiBridge Global replaces SWIFT with AMM liquidity pools. Send money from{' '}
            <span className="text-white">India to UK</span> in seconds, not days, at a fraction of the cost.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link to="/send" className="btn-primary text-base px-8 py-4">
              🚀 Send Payment
            </Link>
            <Link to="/compare" className="btn-secondary text-base px-8 py-4">
              📊 SWIFT vs DeFi
            </Link>
          </div>

          {/* Stats row */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="grid grid-cols-3 gap-6 mt-16 max-w-lg mx-auto"
          >
            {[
              { value: '< 30s', label: 'Settlement' },
              { value: '0.3%', label: 'Total Fee' },
              { value: '9', label: 'Countries' },
            ].map(s => (
              <div key={s.label} className="text-center">
                <div className="text-3xl font-black gradient-text ticker">{s.value}</div>
                <div className="text-sm text-gray-500 mt-1">{s.label}</div>
              </div>
            ))}
          </motion.div>
        </motion.div>
      </section>

      {/* Features */}
      <section className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-3">Why DeFiBridge?</h2>
          <p className="text-gray-400 text-center mb-12">Built on real Solidity smart contracts, not a simulation</p>

          <motion.div
            variants={container} initial="hidden" whileInView="show"
            viewport={{ once: true }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
          >
            {FEATURES.map(f => (
              <motion.div key={f.title} variants={item} className="glass-card-hover p-6">
                <div className={`text-4xl mb-4`}>{f.icon}</div>
                <h3 className={`font-bold text-lg mb-2 ${f.color}`}>{f.title}</h3>
                <p className="text-gray-400 text-sm leading-relaxed">{f.desc}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Example Routes */}
      <section className="py-20 px-4 bg-bg-secondary/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-3">Example Routes</h2>
          <p className="text-gray-400 text-center mb-12">Every cross-border transfer routes through the USD liquidity hub</p>

          <motion.div
            variants={container} initial="hidden" whileInView="show" viewport={{ once: true }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            {ROUTES.map(r => (
              <motion.div key={r.from} variants={item} className="glass-card p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-lg font-bold">{r.from}</span>
                  <span className="text-brand-blue text-xl">→</span>
                  <span className="text-lg font-bold">{r.to}</span>
                </div>
                <div className="font-mono text-xs text-brand-blue bg-brand-blue/5 rounded-lg px-3 py-2 text-center">
                  {r.hops}
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Tech Stack */}
      <section className="py-20 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold mb-3">Built With Real Blockchain</h2>
          <p className="text-gray-400 mb-10">Hardhat · Solidity · OpenZeppelin · Web3.py · FastAPI · React</p>
          <div className="flex flex-wrap justify-center gap-3">
            {['Solidity ^0.8.20', 'OpenZeppelin v5', 'Hardhat', 'Web3.py', 'FastAPI', 'React', 'AMM x·y=k', 'ERC-20'].map(t => (
              <span key={t} className="tag py-2 px-4 text-sm">{t}</span>
            ))}
          </div>
          <div className="mt-10 flex justify-center gap-4">
            <Link to="/send" className="btn-primary">Start Sending</Link>
            <Link to="/pools" className="btn-secondary">View Pools</Link>
          </div>
        </div>
      </section>
    </div>
  )
}
