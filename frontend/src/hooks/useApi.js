import axios from 'axios'

const api = axios.create({ baseURL: '/api', timeout: 30000 })

export const authApi = axios.create({ baseURL: '/', timeout: 30000 })

authApi.interceptors.request.use(config => {
  const token = localStorage.getItem('defibridge_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.request.use(config => {
  const token = localStorage.getItem('defibridge_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export const useApi = () => ({
  login:             (body)        => authApi.post('/auth/login', body).then(r => r.data),
  requestOtp:        (body)        => authApi.post('/auth/request-otp', body).then(r => r.data),
  verifyOtp:         (body)        => authApi.post('/auth/verify-otp', body).then(r => r.data),
  register:          (body)        => authApi.post('/auth/register', body).then(r => r.data),
  me:                ()            => authApi.get('/auth/me').then(r => r.data),
  getUsers:          ()            => api.get('/users').then(r => r.data),
  getBalances:       (userId)      => api.get(`/wallet/${userId}/balances`).then(r => r.data),
  mintTokens:        (body)        => api.post('/wallet/mint', body).then(r => r.data),
  getQuote:          (body)        => api.post('/payment/quote', body).then(r => r.data),
  executePayment:    (body)        => api.post('/payment/execute', body).then(r => r.data),
  getPaymentHistory: (userId)      => api.get(`/payment/history/${userId}`).then(r => r.data),
  getNotifications:  (userId)      => api.get(`/notifications/${userId}`).then(r => r.data),
  getPoolsStatus:    ()            => api.get('/pools/status').then(r => r.data),
  verifyTx:          (txHash)      => api.get(`/blockchain/verify/${txHash}`).then(r => r.data),
  getAdminAnalytics: ()            => api.get('/admin/analytics').then(r => r.data),
})

export default useApi
