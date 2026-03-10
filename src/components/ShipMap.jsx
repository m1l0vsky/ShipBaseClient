import React, { useEffect, useRef, useMemo, useState } from 'react';
import '../styles/ShipMap.css';

const GRID_SIZE = 100;
const CELL_SIZE = 7;
const CANVAS_SIZE = GRID_SIZE * CELL_SIZE;

const GROUND_COLORS = {
  WATER:   '#0a1628',
  SAND:    '#c2b280',
  ROCK:    '#6b6b6b',
  CORAL:   '#ff6f61',
  MUD:     '#5c4033',
  GRAVEL:  '#a0a0a0',
  ICE:     '#b0e0e6',
  KELP:    '#2e7d32',
  CLAY:    '#b07040',
  BASALT:  '#3b3b3b',
};

const getGroundColor = (ground, height) => {
  const base = GROUND_COLORS[ground?.toUpperCase()] || GROUND_COLORS.WATER;
  if (!ground) return GROUND_COLORS.WATER;
  // Darken/lighten based on height
  const factor = Math.max(0.4, Math.min(1.4, 1 + height / 200));
  return adjustBrightness(base, factor);
};

const adjustBrightness = (hex, factor) => {
  const r = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(1, 3), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(3, 5), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(5, 7), 16) * factor)));
  return `rgb(${r},${g},${b})`;
};

const ShipMap = ({ ships, crashes, radars, selectedShip, onSelectShip }) => {
  const canvasRef = useRef(null);
  const [tooltip, setTooltip] = useState(null);

  // Build lookup maps for fast rendering
  const radarMap = useMemo(() => {
    const map = new Map();
    radars.forEach(r => map.set(`${r.sectorX},${r.sectorY}`, r));
    return map;
  }, [radars]);

  const crashMap = useMemo(() => {
    const map = new Map();
    crashes.forEach(c => {
      const key = `${c.sectorX},${c.sectorY}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(c);
    });
    return map;
  }, [crashes]);

  const shipMap = useMemo(() => {
    const map = new Map();
    ships.forEach(s => {
      const key = `${s.lastAbsX},${s.lastAbsY}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(s);
    });
    return map;
  }, [ships]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    // Clear
    ctx.fillStyle = '#0a1628';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Draw ground (radar data)
    for (let x = 0; x < GRID_SIZE; x++) {
      for (let y = 0; y < GRID_SIZE; y++) {
        const radar = radarMap.get(`${x},${y}`);
        if (radar) {
          ctx.fillStyle = getGroundColor(radar.ground, radar.height);
          ctx.fillRect(x * CELL_SIZE, y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
        }
      }
    }

    // Draw grid lines (subtle)
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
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
      ctx.fillText(i, 12, i * CELL_SIZE + CELL_SIZE / 2 + 3);
    }

    // Draw crashes
    crashMap.forEach((crashList, key) => {
      const [cx, cy] = key.split(',').map(Number);
      const px = cx * CELL_SIZE + CELL_SIZE / 2;
      const py = cy * CELL_SIZE + CELL_SIZE / 2;
      const s = CELL_SIZE / 2;

      ctx.strokeStyle = '#ff3333';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px - s, py - s);
      ctx.lineTo(px + s, py + s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px + s, py - s);
      ctx.lineTo(px - s, py + s);
      ctx.stroke();

      // Red glow
      ctx.fillStyle = 'rgba(255,0,0,0.15)';
      ctx.fillRect(cx * CELL_SIZE, cy * CELL_SIZE, CELL_SIZE, CELL_SIZE);
    });

    // Draw ships
    ships.forEach(ship => {
      const px = ship.lastAbsX * CELL_SIZE + CELL_SIZE / 2;
      const py = ship.lastAbsY * CELL_SIZE + CELL_SIZE / 2;
      const isSelected = selectedShip && selectedShip.shipId === ship.shipId;

      // Selection highlight
      if (isSelected) {
        ctx.strokeStyle = '#ffff00';
        ctx.lineWidth = 2;
        ctx.strokeRect(
          ship.lastAbsX * CELL_SIZE - 2,
          ship.lastAbsY * CELL_SIZE - 2,
          CELL_SIZE + 4,
          CELL_SIZE + 4
        );
        // Glow
        ctx.shadowColor = '#ffff00';
        ctx.shadowBlur = 8;
      }

      // Ship dot
      ctx.fillStyle = isSelected ? '#ffff00' : '#00ff88';
      ctx.beginPath();
      ctx.arc(px, py, CELL_SIZE / 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;

      // Ship name label
      ctx.fillStyle = isSelected ? '#ffff00' : '#00ff88';
      ctx.font = `bold 8px monospace`;
      ctx.textAlign = 'left';
      ctx.fillText(ship.name || ship.shipId, px + CELL_SIZE / 2 + 2, py - 2);
    });

  }, [ships, crashes, radarMap, crashMap, selectedShip]);

  const handleCanvasClick = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_SIZE / rect.width;
    const scaleY = CANVAS_SIZE / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;
    const cellX = Math.floor(mx / CELL_SIZE);
    const cellY = Math.floor(my / CELL_SIZE);

    // Check if a ship is at this cell
    const clickedShip = ships.find(
      s => s.lastAbsX === cellX && s.lastAbsY === cellY
    );
    if (clickedShip) {
      onSelectShip?.(clickedShip);
    } else {
      onSelectShip?.(null);
    }
  };

  const handleCanvasMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_SIZE / rect.width;
    const scaleY = CANVAS_SIZE / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;
    const cellX = Math.floor(mx / CELL_SIZE);
    const cellY = Math.floor(my / CELL_SIZE);

    if (cellX < 0 || cellX >= GRID_SIZE || cellY < 0 || cellY >= GRID_SIZE) {
      setTooltip(null);
      return;
    }

    const shipHere = ships.filter(s => s.lastAbsX === cellX && s.lastAbsY === cellY);
    const crashHere = crashMap.get(`${cellX},${cellY}`) || [];
    const radar = radarMap.get(`${cellX},${cellY}`);

    const lines = [`Sektor (${cellX}, ${cellY})`];
    if (radar) lines.push(`Boden: ${radar.ground}, Höhe: ${radar.height}`);
    shipHere.forEach(s => lines.push(`🚢 ${s.name || s.shipId}`));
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

  // Collect unique ground types for legend
  const groundTypes = useMemo(() => {
    const types = new Set();
    radars.forEach(r => types.add(r.ground?.toUpperCase()));
    return [...types].filter(Boolean);
  }, [radars]);

  return (
    <div className="ship-map-container">
      <div className="map-header">
        <span className="map-title">🗺️ Sektorkarte ({GRID_SIZE}×{GRID_SIZE})</span>
        <span className="map-stats">
          {ships.length} Schiffe · {crashes.length} Crashes · {radars.length} Radar-Sektoren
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
              style={{ backgroundColor: GROUND_COLORS[type] || '#0a1628' }}
            ></span>
            <span>{type}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ShipMap;

