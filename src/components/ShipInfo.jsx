import React from 'react';
import '../styles/ShipInfo.css';

const ShipInfo = ({ ships, crashes }) => {
  return (
    <div className="ship-info-panel">
      <div className="info-section">
        <h3>🚢 Active Ships ({ships.length})</h3>
        <div className="ships-list">
          {ships.length === 0 ? (
            <p className="empty-message">No active ships</p>
          ) : (
            ships.map(ship => (
              <div key={ship.shipId} className="ship-item">
                <div className="ship-id">{ship.shipId}</div>
                <div className="ship-name">{ship.name || 'Unknown'}</div>
                <div className="ship-coords">
                  Position: ({ship.lastAbsX}, {ship.lastAbsY})
                </div>
                <div className="ship-time">
                  Last seen: {ship.lastSeen ? new Date(ship.lastSeen).toLocaleString() : 'N/A'}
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
            <p className="empty-message">No crashes recorded</p>
          ) : (
            crashes.map(crash => (
              <div key={crash.id} className="crash-item">
                <div className="crash-ship">{crash.shipId}</div>
                <div className="crash-coords">
                  Sector: ({crash.sectorX}, {crash.sectorY})
                </div>
                <div className="crash-message">{crash.message}</div>
                <div className="crash-time">
                  {crash.timestamp ? new Date(crash.timestamp).toLocaleString() : 'N/A'}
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

