import { useState, useEffect, useCallback } from 'react'
import './App.css'
import ShipMap from './components/ShipMap'
import StatusPanel from './components/StatusPanel'
import { shipApi } from './api/shipApi'

function App() {
  const [ships, setShips] = useState([])
  const [moves, setMoves] = useState([])
  const [crashes, setCrashes] = useState([])
  const [radars, setRadars] = useState([])
  const [scans, setScans] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [lastUpdate, setLastUpdate] = useState(new Date())
  const [selectedShip, setSelectedShip] = useState(null)

  const fetchData = useCallback(async () => {
    try {
      setError(null)
      const [shipsRes, movesRes, crashesRes, radarsRes, scansRes] = await Promise.all([
        shipApi.getAllShips(),
        shipApi.getAllMoves(),
        shipApi.getAllCrashes(),
        shipApi.getAllRadars(),
        shipApi.getAllScans()
      ])

      setShips(shipsRes.data || [])
      setMoves(movesRes.data || [])
      setCrashes(crashesRes.data || [])
      setRadars(radarsRes.data || [])
      setScans(scansRes.data || [])
      setLastUpdate(new Date())
      setLoading(false)
    } catch (err) {
      console.error('Error fetching data:', err)
      setError(err.message)
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  useEffect(() => {
    const interval = setInterval(fetchData, 1000)
    return () => clearInterval(interval)
  }, [fetchData])

  if (loading && ships.length === 0) {
    return (
      <div className="app-container loading">
        <div className="loading-spinner">
          <div className="spinner"></div>
          <p>Lade Schiffsdaten...</p>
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
          <span>Schiffe: {ships.length}</span>
          <span className="separator">|</span>
          <span className="status-indicator crash"></span>
          <span>Crashes: {crashes.length}</span>
          <span className="separator">|</span>
          <span>Radar: {radars.length} Sektoren</span>
          <span className="separator">|</span>
          <span className="last-update">Update: {lastUpdate.toLocaleTimeString()}</span>
        </div>
      </header>

      {error && (
        <div className="error-banner">
          ⚠️ Fehler: {error}
          <button onClick={fetchData} className="retry-btn">Erneut versuchen</button>
        </div>
      )}

      <div className="main-content">
        <div className="sidebar">
          <StatusPanel ships={ships} moves={moves} crashes={crashes} selectedShip={selectedShip} onSelectShip={setSelectedShip} />
        </div>
        <ShipMap
          ships={ships}
          moves={moves}
          crashes={crashes}
          radars={radars}
          scans={scans}
          selectedShip={selectedShip}
          onSelectShip={setSelectedShip}
        />
      </div>
    </div>
  )
}

export default App
