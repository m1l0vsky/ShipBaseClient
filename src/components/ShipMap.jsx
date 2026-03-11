import React, { useEffect, useRef, useMemo, useState, useCallback } from 'react';
import '../styles/ShipMap.css';

const GRID_SIZE = 100;
const CELL_SIZE = 7;
const CANVAS_SIZE = GRID_SIZE * CELL_SIZE;

const GROUND_COLORS = {
  'Water':   '#0e3b6e',
  'Land':    '#3a7d2e',
  'Ice':     '#b0dce6',
  'Harbour': '#c2a83e',
  'None':    '#0c2244',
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

const ShipMap = ({ ships, moves, crashes, radars, scans, selectedShip, onSelectShip }) => {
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

  // Build scan lookup map — for water depth coloring
  const scanMap = useMemo(() => {
    const map = new Map();
    scans.forEach(s => map.set(`${s.sectorX},${s.sectorY}`, s));
    return map;
  }, [scans]);

  // Set of crashed ship IDs — ships that crashed should not appear on the map
  const crashedShipIds = useMemo(() => {
    const ids = new Set();
    crashes.forEach(c => ids.add(c.shipId));
    return ids;
  }, [crashes]);

  // Build sorted moves per ship (for routes) and latest position
  const { shipPositions, shipRoutes } = useMemo(() => {
    const now = Date.now();
    const INACTIVE_THRESHOLD_MS = 20_000; // 20 seconds

    // Group moves by shipId
    const movesByShip = new Map();
    moves.forEach(m => {
      if (!movesByShip.has(m.shipId)) movesByShip.set(m.shipId, []);
      movesByShip.get(m.shipId).push(m);
    });

    // Sort each ship's moves by timestamp
    movesByShip.forEach((shipMoves) => {
      shipMoves.sort((a, b) => (a.timestamp > b.timestamp ? 1 : -1));
    });

    const positions = ships
      .filter(ship => !crashedShipIds.has(ship.shipId))
      .map(ship => {
        const shipMoves = movesByShip.get(ship.shipId);
        let mapX, mapY, lastTimestamp;

        if (shipMoves && shipMoves.length > 0) {
          const last = shipMoves[shipMoves.length - 1];
          mapX = last.sectorX;
          mapY = last.sectorY;
          lastTimestamp = last.timestamp;
        } else if (ship.lastAbsX != null && ship.lastAbsY != null) {
          // Fallback: freshly spawned ship with no move yet
          // absolute position = sector * 100 + 50, so sector = floor(abs / 100)
          mapX = Math.floor(ship.lastAbsX / 100);
          mapY = Math.floor(ship.lastAbsY / 100);
          lastTimestamp = ship.lastSeen;
        } else {
          return null;
        }

        // Determine if inactive (no movement for > 20s)
        let inactive = false;
        if (lastTimestamp) {
          const ts = new Date(lastTimestamp).getTime();
          inactive = (now - ts) > INACTIVE_THRESHOLD_MS;
        }

        return { shipId: ship.shipId, name: ship.name, mapX, mapY, inactive };
      })
      .filter(Boolean);

    // Build route data: array of {sectorX, sectorY} per ship
    const routes = new Map();
    movesByShip.forEach((shipMoves, shipId) => {
      routes.set(shipId, shipMoves.map(m => ({ x: m.sectorX, y: m.sectorY })));
    });

    return { shipPositions: positions, shipRoutes: routes };
  }, [ships, moves, crashedShipIds]);

  // === BACKGROUND LAYER (radar + scans + grid) — cached on offscreen canvas ===
  useEffect(() => {
    // Redraw background if radar or scan data changed
    const dataKey = radars.length + ':' + scans.length;
    if (bgRadarCountRef.current === dataKey && bgCanvasRef.current) return;
    bgRadarCountRef.current = dataKey;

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

    // Draw water depth from scan data — lighter = shallow, darker = deep
    // Dynamically compute min/max depth so every value gets a visibly different shade
    let minDepth = Infinity, maxDepth = -Infinity;
    scanMap.forEach((scan) => {
      if (scan.depth < minDepth) minDepth = scan.depth;
      if (scan.depth > maxDepth) maxDepth = scan.depth;
    });
    const depthRange = maxDepth - minDepth || 1; // avoid division by zero

    const depthByColor = new Map();
    scanMap.forEach((scan, key) => {
      const [x, y] = key.split(',').map(Number);
      if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) return;
      // Skip if radar says this is land/ice/harbour
      const radar = radarMap.get(key);
      if (radar && radar.ground !== 'Water' && radar.ground !== 'None') return;

      // t: 0 (deepest in dataset) → 1 (shallowest in dataset)
      const t = (scan.depth - minDepth) / depthRange;
      // Deep: rgb(10, 25, 80) (kräftiges Dunkelblau) → Shallow: rgb(60, 210, 240) (helles Türkis)
      const cr = Math.round(10 + t * 50);
      const cg = Math.round(25 + t * 185);
      const cb = Math.round(80 + t * 160);
      const color = `rgb(${cr},${cg},${cb})`;
      if (!depthByColor.has(color)) depthByColor.set(color, []);
      depthByColor.get(color).push([toCanvasX(x), toCanvasY(y)]);
    });

    depthByColor.forEach((cells, color) => {
      ctx.fillStyle = color;
      cells.forEach(([px, py]) => ctx.fillRect(px, py, CELL_SIZE, CELL_SIZE));
    });

    // Draw ground — batch by color to minimize state changes
    // Skip Water sectors that have scan data (depth coloring already applied above)
    const byColor = new Map();
    radarMap.forEach((radar, key) => {
      const [x, y] = key.split(',').map(Number);
      if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) return;
      if ((radar.ground === 'Water' || radar.ground === 'None') && scanMap.has(key)) return;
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


  }, [radars, radarMap, scans, scanMap]);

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

    // Draw ship routes — only for selected ship
    if (selectedShip) {
      const route = shipRoutes.get(selectedShip.shipId);
      if (route && route.length >= 2) {
        ctx.strokeStyle = '#ffff00';
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.moveTo(toCenterX(route[0].x), toCenterY(route[0].y));
        for (let i = 1; i < route.length; i++) {
          ctx.lineTo(toCenterX(route[i].x), toCenterY(route[i].y));
        }
        ctx.stroke();
        ctx.globalAlpha = 1.0;
      }
    }

    // Draw ships
    shipPositions.forEach(ship => {
      const { mapX: sx, mapY: sy, inactive } = ship;
      if (sx == null || sy == null || sx < 0 || sx >= GRID_SIZE || sy < 0 || sy >= GRID_SIZE) return;

      const px = toCenterX(sx);
      const py = toCenterY(sy);
      const isSelected = selectedShip?.shipId === ship.shipId;

      const shipColor = isSelected ? '#ffff00' : inactive ? '#666666' : '#00ff88';

      if (isSelected) {
        ctx.strokeStyle = '#ffff00';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, CELL_SIZE / 2 + 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowColor = '#ffff00';
        ctx.shadowBlur = 10;
      }

      ctx.fillStyle = shipColor;
      ctx.beginPath();
      ctx.arc(px, py, CELL_SIZE / 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;

      ctx.fillStyle = shipColor;
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(ship.name || ship.shipId, px + CELL_SIZE / 2 + 2, py - 3);
    });

  }, [shipPositions, shipRoutes, crashedShipIds, crashes, selectedShip, radars]);

  // Mouse → sector (no state, no re-render)
  const mouseToSector = useCallback((e) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    // Account for CSS border (1px each side)
    const borderW = 1;
    const contentW = rect.width - borderW * 2;
    const contentH = rect.height - borderW * 2;
    const mx = (e.clientX - rect.left - borderW) * (CANVAS_SIZE / contentW);
    const my = (e.clientY - rect.top - borderW) * (CANVAS_SIZE / contentH);
    return {
      cellX: Math.floor(mx / CELL_SIZE),
      cellY: GRID_SIZE - 1 - Math.floor(my / CELL_SIZE),
    };
  }, []);

  const handleCanvasClick = useCallback((e) => {
    const pos = mouseToSector(e);
    if (!pos) return;
    const clickedPos = shipPositions.find(s => s.mapX === pos.cellX && s.mapY === pos.cellY);
    if (clickedPos) {
      // Find full ship object for compatibility with StatusPanel
      const fullShip = ships.find(s => s.shipId === clickedPos.shipId);
      onSelectShip?.(fullShip || clickedPos);
    } else {
      onSelectShip?.(null);
    }
  }, [ships, shipPositions, mouseToSector, onSelectShip]);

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
    const scan = scanMap.get(`${cellX},${cellY}`);

    const lines = [`Sektor (${cellX}, ${cellY})`];
    if (radar) {
      lines.push(`Boden: ${radar.ground}`);
      lines.push(`Höhe: ${radar.height}`);
    }
    if (scan) {
      lines.push(`Tiefe: ${scan.depth}`);
      lines.push(`StdDev: ${scan.stdDev.toFixed(2)}`);
    }
    shipsHere.forEach(s => lines.push(`🚢 ${s.name || s.shipId}${s.inactive ? ' (inaktiv)' : ''}`));
    crashHere.forEach(c => lines.push(`💥 ${c.shipId}: ${c.message || 'Crash'}`));

    const newTooltip = {
      x: e.clientX - rect.left + 15,
      y: e.clientY - rect.top - 10,
      lines,
    };
    tooltipRef.current = newTooltip;
    setTooltipState(newTooltip);
  }, [shipPositions, crashes, radarMap, scanMap, mouseToSector]);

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
          <span className="legend-dot" style={{ backgroundColor: '#666666' }}></span>
          <span>Inaktiv</span>
        </div>
        <div className="legend-item">
          <span className="legend-x">✕</span>
          <span>Crash</span>
        </div>
        <div className="legend-item">
          <span className="legend-line">―</span>
          <span>Route</span>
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
