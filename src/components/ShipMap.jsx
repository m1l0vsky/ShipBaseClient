import React, { useEffect, useRef, useMemo, useState, useCallback } from 'react';
import '../styles/ShipMap.css';

const GRID_SIZE = 100;
const CELL_SIZE = 7;
const CANVAS_SIZE = GRID_SIZE * CELL_SIZE;

const GROUND_COLORS = {
  'Water':   '#0a2a4a',
  'Land':    '#3a7d2e',
  'Ice':     '#b0dce6',
  'Harbour': '#c2a83e',
  'None':    '#0a1628',
};

// Pre-compute color cache to avoid repeated hex parsing
const colorCache = new Map();
const getGroundColor = (ground, height) => {
  const cacheKey = `${ground}:${height}`;
  let color = colorCache.get(cacheKey);
  if (color) return color;

  const key = ground || 'None';
  const hex = GROUND_COLORS[key] || GROUND_COLORS['None'];
  const factor = Math.max(0.5, Math.min(1.5, 1 + height / 200));
  const r = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(1, 3), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(3, 5), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(5, 7), 16) * factor)));
  color = `rgb(${r},${g},${b})`;
  colorCache.set(cacheKey, color);
  return color;
};

const toCanvasX = (sectorX) => sectorX * CELL_SIZE;
const toCanvasY = (sectorY) => (GRID_SIZE - 1 - sectorY) * CELL_SIZE;
const toCenterX = (sectorX) => sectorX * CELL_SIZE + CELL_SIZE / 2;
const toCenterY = (sectorY) => (GRID_SIZE - 1 - sectorY) * CELL_SIZE + CELL_SIZE / 2;

const ShipMap = ({ ships, moves, crashes, radars, selectedShip, onSelectShip }) => {
  const canvasRef = useRef(null);
  const bgCanvasRef = useRef(null);       // offscreen canvas for static background
  const bgRadarCountRef = useRef(0);      // track radar data changes
  const tooltipRef = useRef(null);        // avoid re-renders for tooltip
  const [tooltipState, setTooltipState] = useState(null);

  // Build radar lookup map — only when radars actually change
  const radarMap = useMemo(() => {
    const map = new Map();
    radars.forEach(r => map.set(`${r.sectorX},${r.sectorY}`, r));
    return map;
  }, [radars]);

  // Ship positions from latest move — avoid new Date() per comparison
  const shipPositions = useMemo(() => {
    const latestMove = new Map();
    moves.forEach(m => {
      const prev = latestMove.get(m.shipId);
      // Compare ISO timestamp strings directly (lexicographic = chronological for ISO)
      if (!prev || (m.timestamp > prev.timestamp)) {
        latestMove.set(m.shipId, m);
      }
    });

    return ships
      .map(ship => {
        const move = latestMove.get(ship.shipId);
        if (move) {
          return { shipId: ship.shipId, name: ship.name, mapX: move.sectorX, mapY: move.sectorY };
        }
        return null;
      })
      .filter(Boolean);
  }, [ships, moves]);

  // === BACKGROUND LAYER (radar + grid) — cached on offscreen canvas ===
  useEffect(() => {
    // Only redraw background if radar data actually changed
    if (bgRadarCountRef.current === radars.length && bgCanvasRef.current) return;
    bgRadarCountRef.current = radars.length;

    let offscreen = bgCanvasRef.current;
    if (!offscreen) {
      offscreen = document.createElement('canvas');
      offscreen.width = CANVAS_SIZE;
      offscreen.height = CANVAS_SIZE;
      bgCanvasRef.current = offscreen;
    }

    const ctx = offscreen.getContext('2d');

    // Clear with ocean
    ctx.fillStyle = GROUND_COLORS['None'];
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Draw ground — batch by color to minimize state changes
    const byColor = new Map();
    radarMap.forEach((radar, key) => {
      const [x, y] = key.split(',').map(Number);
      if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) return;
      const color = getGroundColor(radar.ground, radar.height);
      if (!byColor.has(color)) byColor.set(color, []);
      byColor.get(color).push([toCanvasX(x), toCanvasY(y)]);
    });

    byColor.forEach((cells, color) => {
      ctx.fillStyle = color;
      cells.forEach(([px, py]) => ctx.fillRect(px, py, CELL_SIZE, CELL_SIZE));
    });

    // Grid lines every 10 sectors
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

    // Axis labels
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.font = '9px monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i <= GRID_SIZE; i += 10) {
      ctx.fillText(i, i * CELL_SIZE + CELL_SIZE / 2, CANVAS_SIZE - 2);
    }
    ctx.textAlign = 'right';
    for (let i = 0; i <= GRID_SIZE; i += 10) {
      ctx.fillText(i, CELL_SIZE * 3 - 2, toCanvasY(i) + CELL_SIZE / 2 + 3);
    }
  }, [radars, radarMap]);

  // === FOREGROUND LAYER (ships + crashes) — redrawn on data change ===
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    // Blit cached background
    if (bgCanvasRef.current) {
      ctx.drawImage(bgCanvasRef.current, 0, 0);
    } else {
      ctx.fillStyle = GROUND_COLORS['None'];
      ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    }

    // Draw crashes
    if (crashes.length > 0) {
      ctx.fillStyle = 'rgba(255, 50, 50, 0.3)';
      crashes.forEach(c => {
        if (c.sectorX < 0 || c.sectorX >= GRID_SIZE || c.sectorY < 0 || c.sectorY >= GRID_SIZE) return;
        ctx.fillRect(toCanvasX(c.sectorX), toCanvasY(c.sectorY), CELL_SIZE, CELL_SIZE);
      });

      ctx.strokeStyle = '#ff3333';
      ctx.lineWidth = 2;
      crashes.forEach(c => {
        if (c.sectorX < 0 || c.sectorX >= GRID_SIZE || c.sectorY < 0 || c.sectorY >= GRID_SIZE) return;
        const px = toCenterX(c.sectorX);
        const py = toCenterY(c.sectorY);
        const s = CELL_SIZE / 2 + 1;
        ctx.beginPath();
        ctx.moveTo(px - s, py - s);
        ctx.lineTo(px + s, py + s);
        ctx.moveTo(px + s, py - s);
        ctx.lineTo(px - s, py + s);
        ctx.stroke();
      });
    }

    // Draw ships
    shipPositions.forEach(ship => {
      const { mapX: sx, mapY: sy } = ship;
      if (sx == null || sy == null || sx < 0 || sx >= GRID_SIZE || sy < 0 || sy >= GRID_SIZE) return;

      const px = toCenterX(sx);
      const py = toCenterY(sy);
      const isSelected = selectedShip?.shipId === ship.shipId;

      if (isSelected) {
        ctx.strokeStyle = '#ffff00';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, CELL_SIZE / 2 + 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowColor = '#ffff00';
        ctx.shadowBlur = 10;
      }

      ctx.fillStyle = isSelected ? '#ffff00' : '#00ff88';
      ctx.beginPath();
      ctx.arc(px, py, CELL_SIZE / 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;

      ctx.fillStyle = isSelected ? '#ffff00' : '#00ff88';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(ship.name || ship.shipId, px + CELL_SIZE / 2 + 2, py - 3);
    });

  }, [shipPositions, crashes, selectedShip, radars]);

  // Mouse → sector (no state, no re-render)
  const mouseToSector = useCallback((e) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (CANVAS_SIZE / rect.width);
    const my = (e.clientY - rect.top) * (CANVAS_SIZE / rect.height);
    return {
      cellX: Math.floor(mx / CELL_SIZE),
      cellY: GRID_SIZE - 1 - Math.floor(my / CELL_SIZE),
    };
  }, []);

  const handleCanvasClick = useCallback((e) => {
    const pos = mouseToSector(e);
    if (!pos) return;
    const clickedShip = shipPositions.find(s => s.mapX === pos.cellX && s.mapY === pos.cellY);
    onSelectShip?.(clickedShip || null);
  }, [shipPositions, mouseToSector, onSelectShip]);

  const handleCanvasMouseMove = useCallback((e) => {
    const pos = mouseToSector(e);
    if (!pos) return;
    const { cellX, cellY } = pos;

    if (cellX < 0 || cellX >= GRID_SIZE || cellY < 0 || cellY >= GRID_SIZE) {
      if (tooltipRef.current) {
        tooltipRef.current = null;
        setTooltipState(null);
      }
      return;
    }

    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();

    const shipsHere = shipPositions.filter(s => s.mapX === cellX && s.mapY === cellY);
    const crashHere = crashes.filter(c => c.sectorX === cellX && c.sectorY === cellY);
    const radar = radarMap.get(`${cellX},${cellY}`);

    const lines = [`Sektor (${cellX}, ${cellY})`];
    if (radar) lines.push(`Boden: ${radar.ground}, Höhe: ${radar.height}`);
    shipsHere.forEach(s => lines.push(`🚢 ${s.name || s.shipId}`));
    crashHere.forEach(c => lines.push(`💥 ${c.shipId}: ${c.message || 'Crash'}`));

    const newTooltip = {
      x: e.clientX - rect.left + 15,
      y: e.clientY - rect.top - 10,
      lines,
    };
    tooltipRef.current = newTooltip;
    setTooltipState(newTooltip);
  }, [shipPositions, crashes, radarMap, mouseToSector]);

  const handleCanvasMouseLeave = useCallback(() => {
    tooltipRef.current = null;
    setTooltipState(null);
  }, []);

  const groundTypes = useMemo(() => {
    const types = new Set();
    radars.forEach(r => { if (r.ground) types.add(r.ground); });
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
        {tooltipState && (
          <div className="map-tooltip" style={{ left: tooltipState.x, top: tooltipState.y }}>
            {tooltipState.lines.map((line, i) => (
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

export default React.memo(ShipMap);
