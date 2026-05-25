import { Routes, Route } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import Navbar from './components/Navbar'
import Landing from './pages/Landing'
import SenderDashboard from './pages/SenderDashboard'
import ReceiverDashboard from './pages/ReceiverDashboard'
import QuotePage from './pages/QuotePage'
import TransactionTracker from './pages/TransactionTracker'
import PoolVisualizer from './pages/PoolVisualizer'
import Explorer from './pages/Explorer'
import SwiftComparison from './pages/SwiftComparison'
import AuthPage from './pages/AuthPage'
import AdminDashboard from './pages/AdminDashboard'

export default function App() {
  return (
    <div className="min-h-screen bg-bg-primary">
      <Navbar />
      <AnimatePresence mode="wait">
        <Routes>
          <Route path="/"          element={<Landing />} />
          <Route path="/auth"      element={<AuthPage />} />
          <Route path="/send"      element={<SenderDashboard />} />
          <Route path="/receive"   element={<ReceiverDashboard />} />
          <Route path="/admin"     element={<AdminDashboard />} />
          <Route path="/quote"     element={<QuotePage />} />
          <Route path="/tracker"   element={<TransactionTracker />} />
          <Route path="/pools"     element={<PoolVisualizer />} />
          <Route path="/explorer"  element={<Explorer />} />
          <Route path="/compare"   element={<SwiftComparison />} />
        </Routes>
      </AnimatePresence>
    </div>
  )
}
