import React, { useMemo, useState } from 'react';
import '../styles/StatusPanel.css';
import { shipApi } from '../api/shipApi';

const StatusPanel = ({ ships, moves, crashes, selectedShip, onSelectShip }) => {
  const [searchTerm, setSearchTerm] = useState('');

  const latestMoveMap = useMemo(() => {
    const map = new Map();
    (moves || []).forEach(m => {
      const prev = map.get(m.shipId);
      if (!prev || m.timestamp > prev.timestamp) {
        map.set(m.shipId, m);
      }
    });
    return map;
  }, [moves]);

  const crashedIds = useMemo(() => {
    const ids = new Set();
    (crashes || []).forEach(c => ids.add(c.shipId));
    return ids;
  }, [crashes]);

  const crashMap = useMemo(() => {
    const map = new Map();
    (crashes || []).forEach(c => map.set(c.shipId, c));
    return map;
  }, [crashes]);

  const inactiveIds = useMemo(() => {
    const now = Date.now();
    const ids = new Set();
    (ships || []).forEach(ship => {
      if (crashedIds.has(ship.shipId)) return;
      const move = latestMoveMap.get(ship.shipId);
      const ts = move ? new Date(move.timestamp).getTime() : (ship.lastSeen ? new Date(ship.lastSeen).getTime() : 0);
      if (ts && (now - ts) > 20000) ids.add(ship.shipId);
    });
    return ids;
  }, [ships, latestMoveMap, crashedIds]);

  const filtered = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return ships.filter(s =>
      s.shipId?.toLowerCase().includes(term) ||
      s.name?.toLowerCase().includes(term)
    );
  }, [ships, searchTerm]);

  const activeShips = filtered.filter(s => !crashedIds.has(s.shipId) && !inactiveIds.has(s.shipId));
  const inactiveShips = filtered.filter(s => !crashedIds.has(s.shipId) && inactiveIds.has(s.shipId));
  const crashedShips = filtered.filter(s => crashedIds.has(s.shipId));

  const getSector = (ship) => {
    const crash = crashMap.get(ship.shipId);
    if (crash) return { x: crash.sectorX, y: crash.sectorY };
    const move = latestMoveMap.get(ship.shipId);
    if (move) return { x: move.sectorX, y: move.sectorY };
    if (ship.lastAbsX != null && ship.lastAbsY != null) {
      return { x: Math.floor(ship.lastAbsX / 100), y: Math.floor(ship.lastAbsY / 100) };
    }
    return null;
  };

  const renderShipEntry = (ship, statusClass) => {
    const isSelected = selectedShip?.shipId === ship.shipId;
    const sector = getSector(ship);
    const crash = crashMap.get(ship.shipId);

    return (
      <div
        key={ship.shipId}
        className={`ship-entry ${statusClass} ${isSelected ? 'selected' : ''}`}
        onClick={() => onSelectShip(isSelected ? null : ship)}
      >
        <div className="ship-entry-header">
          <span className={`ship-status-dot ${statusClass}`}></span>
          <span className="ship-entry-name">{ship.name || 'Unbekannt'}</span>
        </div>
        <div className="ship-entry-details">
          <span className="ship-entry-sector">
            {sector ? `Sektor (${sector.x}, ${sector.y})` : '–'}
          </span>
        </div>
        {statusClass === 'crashed' && crash?.message && (
          <div className="ship-entry-crash-msg">{crash.message}</div>
        )}
      </div>
    );
  };

  return (
    <div className="status-panel">
      <input
        type="text"
        placeholder="Schiff suchen..."
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        className="status-search-input"
      />

      <div className="status-section">
        <div className="status-header">
          <h3>🚢 Aktiv ({activeShips.length})</h3>
        </div>
        <div className="ship-list">
          {activeShips.length === 0 ? (
            <div className="empty-msg">Keine aktiven Schiffe</div>
          ) : (
            activeShips.map(s => renderShipEntry(s, 'active'))
          )}
        </div>
      </div>

      <div className="status-section">
        <div className="status-header inactive-header">
          <h3>⏸ Inaktiv ({inactiveShips.length})</h3>
        </div>
        <div className="ship-list">
          {inactiveShips.length === 0 ? (
            <div className="empty-msg">Keine inaktiven Schiffe</div>
          ) : (
            inactiveShips.map(s => renderShipEntry(s, 'inactive'))
          )}
        </div>
      </div>

      <div className="status-section">
        <div className="status-header crashes-header">
          <h3>💥 Crashed ({crashedShips.length})</h3>
        </div>
        <div className="ship-list">
          {crashedShips.length === 0 ? (
            <div className="empty-msg">Keine Crashes</div>
          ) : (
            crashedShips.map(s => renderShipEntry(s, 'crashed'))
          )}
        </div>
      </div>

      <div className="status-actions">
        <button
          className="action-btn delete-ships-btn"
          onClick={async () => {
            if (!confirm('Alle Schiffe, Moves und Crashes löschen?')) return;
            try {
              await shipApi.deleteAllShips();
              onSelectShip(null);
            } catch (e) {
              console.error('Fehler beim Löschen:', e);
            }
          }}
        >
          🗑 Alle Schiffe löschen
        </button>
        <button
          className="action-btn delete-scan-btn"
          onClick={async () => {
            if (!confirm('Alle Scan- und Radar-Daten löschen?')) return;
            try {
              await shipApi.deleteAllScanAndRadar();
            } catch (e) {
              console.error('Fehler beim Löschen:', e);
            }
          }}
        >
          🗑 Scan/Radar löschen
        </button>
      </div>
    </div>
  );
};

export default StatusPanel;

