import React from 'react';

const StatusPanel = ({ ships, crashes, moves, lastUpdate }) => {
  const getTimeAgo = (date) => {
    const seconds = Math.floor((new Date() - date) / 1000);
    if (seconds < 60) return `${seconds}s ago`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    return `${Math.floor(seconds / 3600)}h ago`;
  };

  return (
    <div style={styles.panel}>
      <h4 style={styles.title}>System Status</h4>
      <div style={styles.stats}>
        <div style={styles.stat}>
          <span style={styles.label}>Ships:</span>
          <span style={styles.value}>{ships?.length || 0}</span>
        </div>
        <div style={styles.stat}>
          <span style={styles.label}>Crashes:</span>
          <span style={styles.value}>{crashes?.length || 0}</span>
        </div>
        <div style={styles.stat}>
          <span style={styles.label}>Moves:</span>
          <span style={styles.value}>{moves?.length || 0}</span>
        </div>
        <div style={styles.stat}>
          <span style={styles.label}>Last Update:</span>
          <span style={styles.value}>{getTimeAgo(lastUpdate)}</span>
        </div>
      </div>
    </div>
  );
};

const styles = {
  panel: {
    position: 'absolute',
    top: '100px',
    right: '20px',
    background: 'rgba(20, 24, 41, 0.95)',
    border: '1px solid #00ff00',
    borderRadius: '4px',
    padding: '15px',
    color: '#00ff00',
    fontFamily: "'Courier New', monospace",
    fontSize: '12px',
    zIndex: 100,
    minWidth: '200px',
    backdropFilter: 'blur(10px)',
  },
  title: {
    margin: '0 0 10px 0',
    fontSize: '14px',
    fontWeight: 'bold',
    textShadow: '0 0 10px rgba(0, 255, 0, 0.5)',
  },
  stats: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  stat: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '10px',
  },
  label: {
    color: '#888',
  },
  value: {
    fontWeight: 'bold',
    color: '#00ff00',
  },
};

export default StatusPanel;

