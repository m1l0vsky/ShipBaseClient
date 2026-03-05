import { useState, useEffect } from 'react'
import './App.css'
import ShipMap from './components/ShipMap'
import ShipInfo from './components/ShipInfo'
import SearchPanel from './components/SearchPanel'
import { shipApi } from './api/shipApi'

function App() {
  const [ships, setShips] = useState([])
  const [moves, setMoves] = useState([])
  const [crashes, setCrashes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [lastUpdate, setLastUpdate] = useState(new Date())
  const [selectedShip, setSelectedShip] = useState(null)

  const fetchData = async () => {
    try {
      setError(null)
      const [shipsRes, movesRes, crashesRes] = await Promise.all([
        shipApi.getAllShips(),
        shipApi.getAllMoves(),
        shipApi.getAllCrashes()
      ])

      setShips(shipsRes.data || [])
      setMoves(movesRes.data || [])
      setCrashes(crashesRes.data || [])
      setLastUpdate(new Date())
      setLoading(false)
    } catch (err) {
      console.error('Error fetching data:', err)
      setError(err.message)
      setLoading(false)
    }
  }

  // Initial load
  useEffect(() => {
    fetchData()
  }, [])

  // Auto-refresh every 3 seconds
  useEffect(() => {
    const interval = setInterval(fetchData, 3000)
    return () => clearInterval(interval)
  }, [])

  if (loading && ships.length === 0) {
    return (
      <div className="app-container loading">
        <div className="loading-spinner">
          <div className="spinner"></div>
          <p>Loading ship data...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>🚢 Ship Base Tracker</h1>
        <div className="header-info">
          <span className="status-indicator alive"></span>
          <span>Active Ships: {ships.length}</span>
          <span className="separator">|</span>
          <span className="status-indicator crash"></span>
          <span>Crashes: {crashes.length}</span>
          <span className="separator">|</span>
          <span className="last-update">Last Update: {lastUpdate.toLocaleTimeString()}</span>
        </div>
      </header>

      {error && (
        <div className="error-banner">
          ⚠️ Error: {error}
          <button onClick={fetchData} className="retry-btn">Retry</button>
        </div>
      )}

      <SearchPanel ships={ships} onSelectShip={setSelectedShip} selectedShip={selectedShip} />
      <ShipMap ships={ships} moves={moves} crashes={crashes} selectedShip={selectedShip} />
      <ShipInfo ships={ships} crashes={crashes} />
    </div>
  )
}

export default App


