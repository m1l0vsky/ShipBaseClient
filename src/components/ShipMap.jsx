import React, { useEffect, useRef, useState } from 'react';
import '../styles/ShipMap.css';

const ShipMap = ({ ships, moves, crashes, selectedShip }) => {
  const canvasRef = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const MAP_SIZE = 1000;
  const CANVAS_SIZE = 1000;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();

    // Clear canvas
    ctx.fillStyle = '#0a0e27';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Draw grid
    drawGrid(ctx);

    // Draw crashes
    crashes.forEach(crash => {
      drawCrash(ctx, crash.sectorX, crash.sectorY);
    });

    // Draw ships
    ships.forEach(ship => {
      drawShip(ctx, ship.lastAbsX, ship.lastAbsY, ship.name, ship.shipId);
    });

  }, [ships, moves, crashes, zoom, pan, selectedShip]);

  const drawGrid = (ctx) => {
    ctx.strokeStyle = '#1a1f3a';
    ctx.lineWidth = 1;

    // Vertical lines
    for (let i = 0; i <= MAP_SIZE; i += 100) {
      const x = (i * zoom) + pan.x;
      if (x > 0 && x < CANVAS_SIZE) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, CANVAS_SIZE);
        ctx.stroke();
      }
    }

    // Horizontal lines
    for (let i = 0; i <= MAP_SIZE; i += 100) {
      const y = (i * zoom) + pan.y;
      if (y > 0 && y < CANVAS_SIZE) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(CANVAS_SIZE, y);
        ctx.stroke();
      }
    }
  };

  const drawShip = (ctx, x, y, name, shipId) => {
    const screenX = (x * zoom) + pan.x;
    const screenY = (y * zoom) + pan.y;
    const isSelected = selectedShip && selectedShip.shipId === shipId;

    // Draw selection circle if selected
    if (isSelected) {
      ctx.strokeStyle = '#ffff00';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(screenX, screenY, 15 * zoom, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw ship circle
    ctx.fillStyle = isSelected ? '#ffff00' : '#00ff00';
    ctx.beginPath();
    ctx.arc(screenX, screenY, 5 * zoom, 0, Math.PI * 2);
    ctx.fill();

    // Draw ship outline
    ctx.strokeStyle = isSelected ? '#ffcc00' : '#00cc00';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Draw ship name
    if (zoom > 0.5) {
      ctx.fillStyle = isSelected ? '#ffff00' : '#00ff00';
      ctx.font = `${12 * zoom}px Arial`;
      ctx.textAlign = 'left';
      ctx.fillText(name || shipId, screenX + 10, screenY - 10);
    }
  };

  const drawCrash = (ctx, x, y) => {
    const screenX = (x * zoom) + pan.x;
    const screenY = (y * zoom) + pan.y;

    // Draw X for crash
    ctx.strokeStyle = '#ff0000';
    ctx.lineWidth = 3 * zoom;
    const size = 8 * zoom;

    ctx.beginPath();
    ctx.moveTo(screenX - size, screenY - size);
    ctx.lineTo(screenX + size, screenY + size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(screenX + size, screenY - size);
    ctx.lineTo(screenX - size, screenY + size);
    ctx.stroke();
  };

  const handleWheel = (e) => {
    e.preventDefault();
    const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
    setZoom(prev => Math.max(0.1, Math.min(5, prev * zoomFactor)));
  };

  const handleMouseDown = (e) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;

    const deltaX = e.clientX - dragStart.x;
    const deltaY = e.clientY - dragStart.y;

    setPan(prev => ({
      x: prev.x + deltaX,
      y: prev.y + deltaY
    }));

    setDragStart({ x: e.clientX, y: e.clientY });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div className="ship-map-container">
      <div className="map-controls">
        <button onClick={resetView} className="control-btn">
          Reset View
        </button>
        <div className="zoom-info">
          Zoom: {zoom.toFixed(2)}x | Ships: {ships.length} | Crashes: {crashes.length}
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={CANVAS_SIZE}
        height={CANVAS_SIZE}
        className="ship-map-canvas"
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      />

      <div className="map-legend">
        <div className="legend-item">
          <span className="legend-color" style={{ backgroundColor: '#00ff00' }}></span>
          <span>Корабли</span>
        </div>
        <div className="legend-item">
          <span className="legend-color" style={{ backgroundColor: '#ff0000' }}></span>
          <span>Аварии</span>
        </div>
      </div>
    </div>
  );
};

export default ShipMap;

