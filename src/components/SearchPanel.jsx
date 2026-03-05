import React, { useState } from 'react';
import '../styles/SearchPanel.css';

const SearchPanel = ({ ships, onSelectShip, selectedShip }) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredShips = ships.filter(ship =>
    ship.shipId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    ship.name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSelect = (ship) => {
    onSelectShip(ship);
    setSearchTerm('');
  };

  return (
    <div className="search-panel">
      <input
        type="text"
        placeholder="Search ships by ID or name..."
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        className="search-input"
      />

      {searchTerm && filteredShips.length > 0 && (
        <div className="search-results">
          {filteredShips.map(ship => (
            <div
              key={ship.shipId}
              className={`search-result-item ${selectedShip?.shipId === ship.shipId ? 'selected' : ''}`}
              onClick={() => handleSelect(ship)}
            >
              <div className="result-id">{ship.shipId}</div>
              <div className="result-name">{ship.name}</div>
              <div className="result-coords">({ship.lastAbsX}, {ship.lastAbsY})</div>
            </div>
          ))}
        </div>
      )}

      {searchTerm && filteredShips.length === 0 && (
        <div className="search-results">
          <div className="no-results">No ships found</div>
        </div>
      )}

      {selectedShip && (
        <div className="selected-ship-info">
          <div className="selected-title">Selected Ship</div>
          <div className="selected-id">{selectedShip.shipId}</div>
          <div className="selected-name">{selectedShip.name}</div>
          <div className="selected-coords">
            Position: ({selectedShip.lastAbsX}, {selectedShip.lastAbsY})
          </div>
          <button
            className="clear-selection-btn"
            onClick={() => {
              onSelectShip(null);
              setSearchTerm('');
            }}
          >
            Clear Selection
          </button>
        </div>
      )}
    </div>
  );
};

export default SearchPanel;

