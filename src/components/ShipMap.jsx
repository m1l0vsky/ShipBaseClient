import React, { useEffect, useRef, useMemo, useState } from 'react';
import '../styles/ShipMap.css';

const GRID_SIZE = 100;
const CELL_SIZE = 7;
const CANVAS_SIZE = GRID_SIZE * CELL_SIZE;

// Ground types from the Ocean server: Water, Land, Ice, Harbour, None
const GROUND_COLORS = {
  'Water':   '#0a2a4a',
  'Land':    '#3a7d2e',
  'Ice':     '#b0dce6',
  'Harbour': '#c2a83e',
  'None':    '#0a1628',
};

const getGroundColor = (ground, height) => {
  const key = ground || 'None';
  const base = GROUND_COLORS[key] || GROUND_COLORS['None'];
  // Darken/lighten based on height
  const factor = Math.max(0.5, Math.min(1.5, 1 + height / 200));
  return adjustBrightness(base, factor);
};

const adjustBrightness = (hex, factor) => {
  let r, g, b;
  if (hex.startsWith('#')) {
    r = parseInt(hex.slice(1, 3), 16);
    g = parseInt(hex.slice(3, 5), 16);
    b = parseInt(hex.slice(5, 7), 16);
  } else {
    return hex;
  }
  r = Math.min(255, Math.max(0, Math.round(r * factor)));
  g = Math.min(255, Math.max(0, Math.round(g * factor)));
  b = Math.min(255, Math.max(0, Math.round(b * factor)));
  return `rgb(${r},${g},${b})`;
};

const ShipMap = ({ ships, moves, crashes, radars, selectedShip, onSelectShip }) => {
  const canvasRef = useRef(null);
  const [tooltip, setTooltip] = useState(null);

  // Build radar lookup map
  const radarMap = useMemo(() => {
    const map = new Map();
    radars.forEach(r => map.set(`${r.sectorX},${r.sectorY}`, r));
    return map;
  }, [radars]);

  // Build crash lookup map (by sectorX, sectorY)
  const crashMap = useMemo(() => {
    const map = new Map();
    crashes.forEach(c => {
      const key = `${c.sectorX},${c.sectorY}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(c);
    });
    return map;
  }, [crashes]);

  // Derive each ship's last known SECTOR position from moves
  // Falls back to lastAbsX/Y if no moves exist (launch position)
  const shipPositions = useMemo(() => {
    // Group moves by shipId → get the latest move per ship
    const latestMove = new Map();
    moves.forEach(m => {
      const prev = latestMove.get(m.shipId);
      if (!prev || new Date(m.timestamp) > new Date(prev.timestamp)) {
        latestMove.set(m.shipId, m);
      }
    });

    return ships.map(ship => {
      const move = latestMove.get(ship.shipId);
      if (move) {
        return {
          ...ship,
          mapX: move.sectorX,
          mapY: move.sectorY,
          source: 'move',
        };
      }
      // Fallback: use lastAbsX/Y (launch position, also sector-based)
      return {
        ...ship,
        mapX: ship.lastAbsX,
        mapY: ship.lastAbsY,
        source: 'launch',
      };
    });
  }, [ships, moves]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    // Clear with deep ocean color
    ctx.fillStyle = GROUND_COLORS['None'];
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Draw ground (radar data)
    radarMap.forEach((radar, key) => {
      const [x, y] = key.split(',').map(Number);
      if (x >= 0 && x < GRID_SIZE && y >= 0 && y < GRID_SIZE) {
        ctx.fillStyle = getGroundColor(radar.ground, radar.height);
        ctx.fillRect(x * CELL_SIZE, y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
      }
    });

    // Draw grid lines every 10 sectors
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= GRID_SIZE; i += 10) {
      ctx.beginPath();
      ctx.moveTo(i * CELL_SIZE, 0);
      ctx.lineTo(i * CELL_SIZE, CANVAS_SIZE);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * CELL_SIZE);
      ctx.lineTo(CANVAS_SIZE, i * CELL_SIZE);
      ctx.stroke();
    }

    // Draw axis labels
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.font = '9px monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i <= GRID_SIZE; i += 10) {
      ctx.fillText(i, i * CELL_SIZE + CELL_SIZE / 2, CANVAS_SIZE - 2);
    }
    ctx.textAlign = 'right';
    for (let i = 0; i <= GRID_SIZE; i += 10) {
      ctx.fillText(i, CELL_SIZE * 3 - 2, i * CELL_SIZE + CELL_SIZE / 2 + 3);
    }

    // Draw crashes (X marks)
    crashMap.forEach((crashList, key) => {
      const [cx, cy] = key.split(',').map(Number);
      if (cx < 0 || cx >= GRID_SIZE || cy < 0 || cy >= GRID_SIZE) return;
      const px = cx * CELL_SIZE + CELL_SIZE / 2;
      const py = cy * CELL_SIZE + CELL_SIZE / 2;
      const s = CELL_SIZE / 2;

      // Red background
      ctx.fillStyle = 'rgba(255,0,0,0.2)';
      ctx.fillRect(cx * CELL_SIZE, cy * CELL_SIZE, CELL_SIZE, CELL_SIZE);

      // X mark
      ctx.strokeStyle = '#ff3333';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px - s, py - s);
      ctx.lineTo(px + s, py + s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px + s, py - s);
      ctx.lineTo(px - s, py + s);
      ctx.stroke();
    });

    // Draw ships at their sector positions
    shipPositions.forEach(ship => {
      const sx = ship.mapX;
      const sy = ship.mapY;
      if (sx == null || sy == null) return;
      if (sx < 0 || sx >= GRID_SIZE || sy < 0 || sy >= GRID_SIZE) return;

      const px = sx * CELL_SIZE + CELL_SIZE / 2;
      const py = sy * CELL_SIZE + CELL_SIZE / 2;
      const isSelected = selectedShip && selectedShip.shipId === ship.shipId;

      // Selection ring
      if (isSelected) {
        ctx.strokeStyle = '#ffff00';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, CELL_SIZE / 2 + 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowColor = '#ffff00';
        ctx.shadowBlur = 10;
      }

      // Ship dot
      ctx.fillStyle = isSelected ? '#ffff00' : '#00ff88';
      ctx.beginPath();
      ctx.arc(px, py, CELL_SIZE / 2, 0, Math.PI * 2);
      ctx.fill();

      // Reset shadow
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;

      // Name label
      ctx.fillStyle = isSelected ? '#ffff00' : '#00ff88';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'left';
      const label = ship.name || ship.shipId;
      ctx.fillText(label, px + CELL_SIZE / 2 + 2, py - 3);
    });

  }, [shipPositions, crashMap, radarMap, selectedShip]);

  // Convert mouse event to sector coordinates
  const mouseToSector = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_SIZE / rect.width;
    const scaleY = CANVAS_SIZE / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;
    const cellX = Math.floor(mx / CELL_SIZE);
    const cellY = Math.floor(my / CELL_SIZE);
    return { cellX, cellY };
  };

  const handleCanvasClick = (e) => {
    const pos = mouseToSector(e);
    if (!pos) return;
    const { cellX, cellY } = pos;

    const clickedShip = shipPositions.find(
      s => s.mapX === cellX && s.mapY === cellY
    );
    onSelectShip?.(clickedShip || null);
  };

  const handleCanvasMouseMove = (e) => {
    const pos = mouseToSector(e);
    if (!pos) return;
    const { cellX, cellY } = pos;

    if (cellX < 0 || cellX >= GRID_SIZE || cellY < 0 || cellY >= GRID_SIZE) {
      setTooltip(null);
      return;
    }

    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();

    const shipsHere = shipPositions.filter(s => s.mapX === cellX && s.mapY === cellY);
    const crashHere = crashMap.get(`${cellX},${cellY}`) || [];
    const radar = radarMap.get(`${cellX},${cellY}`);

    const lines = [`Sektor (${cellX}, ${cellY})`];
    if (radar) lines.push(`Boden: ${radar.ground}, Höhe: ${radar.height}`);
    shipsHere.forEach(s => lines.push(`🚢 ${s.name || s.shipId}`));
    crashHere.forEach(c => lines.push(`💥 ${c.shipId}: ${c.message || 'Crash'}`));

    setTooltip({
      x: e.clientX - rect.left + 15,
      y: e.clientY - rect.top - 10,
      lines,
    });
  };

  const handleCanvasMouseLeave = () => {
    setTooltip(null);
  };

  // Unique ground types for legend
  const groundTypes = useMemo(() => {
    const types = new Set();
    radars.forEach(r => {
      if (r.ground) types.add(r.ground);
    });
    return [...types];
  }, [radars]);

  return (
    <div className="ship-map-container">
      <div className="map-header">
        <span className="map-title">🗺️ Sektorkarte ({GRID_SIZE}×{GRID_SIZE})</span>
        <span className="map-stats">
          {ships.length} Schiffe · {crashes.length} Crashes · {radars.length} Radar
        </span>
      </div>

      <div className="canvas-wrapper">
        <canvas
          ref={canvasRef}
          width={CANVAS_SIZE}
          height={CANVAS_SIZE}
          className="ship-map-canvas"
          onClick={handleCanvasClick}
          onMouseMove={handleCanvasMouseMove}
          onMouseLeave={handleCanvasMouseLeave}
        />
        {tooltip && (
          <div
            className="map-tooltip"
            style={{ left: tooltip.x, top: tooltip.y }}
          >
            {tooltip.lines.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
        )}
      </div>

      <div className="map-legend">
        <div className="legend-item">
          <span className="legend-dot" style={{ backgroundColor: '#00ff88' }}></span>
          <span>Schiff</span>
        </div>
        <div className="legend-item">
          <span className="legend-x">✕</span>
          <span>Crash</span>
        </div>
        {groundTypes.map(type => (
          <div className="legend-item" key={type}>
            <span
              className="legend-color"
              style={{ backgroundColor: GROUND_COLORS[type] || GROUND_COLORS['None'] }}
            ></span>
            <span>{type}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ShipMap;

