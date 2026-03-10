import React, { useMemo } from 'react';
import '../styles/ShipInfo.css';

const ShipInfo = ({ ships, moves, crashes, selectedShip }) => {
  // Derive sector position from latest move per ship
  const shipWithSector = useMemo(() => {
    const latestMove = new Map();
    (moves || []).forEach(m => {
      const prev = latestMove.get(m.shipId);
      if (!prev || new Date(m.timestamp) > new Date(prev.timestamp)) {
        latestMove.set(m.shipId, m);
      }
    });

    return ships.map(ship => {
      const move = latestMove.get(ship.shipId);
      return {
        ...ship,
        sectorX: move ? move.sectorX : null,
        sectorY: move ? move.sectorY : null,
      };
    });
  }, [ships, moves]);

  // If a ship is selected, show it prominently at the top
  const sortedShips = selectedShip
    ? [
        shipWithSector.find(s => s.shipId === selectedShip.shipId),
        ...shipWithSector.filter(s => s.shipId !== selectedShip.shipId)
      ].filter(Boolean)
    : shipWithSector;

  return (
    <div className="ship-info-panel">
      <div className="info-section">
        <h3>🚢 Aktive Schiffe ({ships.length})</h3>
        <div className="ships-list">
          {sortedShips.length === 0 ? (
            <p className="empty-message">Keine aktiven Schiffe</p>
          ) : (
            sortedShips.map(ship => (
              <div
                key={ship.shipId}
                className={`ship-item ${selectedShip?.shipId === ship.shipId ? 'highlighted' : ''}`}
              >
                <div className="ship-id">{ship.shipId}</div>
                <div className="ship-name">{ship.name || 'Unbekannt'}</div>
                <div className="ship-coords">
                  Sektor: {ship.sectorX != null ? `(${ship.sectorX}, ${ship.sectorY})` : '–'}
                </div>
                <div className="ship-time">
                  Zuletzt gesehen: {ship.lastSeen ? new Date(ship.lastSeen).toLocaleString('de-DE') : 'N/A'}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="info-section">
        <h3>💥 Crashes ({crashes.length})</h3>
        <div className="crashes-list">
          {crashes.length === 0 ? (
            <p className="empty-message">Keine Crashes aufgezeichnet</p>
          ) : (
            crashes.map(crash => (
              <div key={crash.id} className="crash-item">
                <div className="crash-ship">{crash.shipId}</div>
                <div className="crash-coords">
                  Sektor: ({crash.sectorX}, {crash.sectorY})
                </div>
                <div className="crash-message">{crash.message}</div>
                <div className="crash-time">
                  {crash.timestamp ? new Date(crash.timestamp).toLocaleString('de-DE') : 'N/A'}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default ShipInfo;
