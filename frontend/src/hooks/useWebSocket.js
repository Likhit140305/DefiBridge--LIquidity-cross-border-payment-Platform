import { useState, useEffect, useRef, useCallback } from 'react'

const WS_URL = 'ws://localhost:8000/ws/payments'

export function useWebSocket() {
  const [messages, setMessages]     = useState([])
  const [connected, setConnected]   = useState(false)
  const [poolData, setPoolData]     = useState([])
  const wsRef = useRef(null)
  const reconnectTimer = useRef(null)

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    const ws = new WebSocket(WS_URL)
    wsRef.current = ws

    ws.onopen = () => {
      setConnected(true)
      clearTimeout(reconnectTimer.current)
    }

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)

        if (data.type === 'pool_update') {
          setPoolData(data.pools || [])
          return
        }

        setMessages(prev => [
          { ...data, id: Date.now() + Math.random() },
          ...prev.slice(0, 49), // keep last 50
        ])

        // Keep pool data fresh
        if (data.type === 'payment_completed') {
          ws.send('ping') // trigger pong to stay alive
        }
      } catch (e) {
        console.error('WS parse error:', e)
      }
    }

    ws.onclose = () => {
      setConnected(false)
      // Auto-reconnect after 3s
      reconnectTimer.current = setTimeout(connect, 3000)
    }

    ws.onerror = () => {
      ws.close()
    }
  }, [])

  useEffect(() => {
    connect()
    return () => {
      clearTimeout(reconnectTimer.current)
      wsRef.current?.close()
    }
  }, [connect])

  const sendPing = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send('ping')
    }
  }, [])

  return { messages, connected, poolData, sendPing }
}
