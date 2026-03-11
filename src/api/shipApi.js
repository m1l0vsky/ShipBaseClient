import axios from 'axios';

const API_BASE = 'http://localhost:8080/';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 5000,
});

export const shipApi = {
  getAllShips: () => api.get('/all'),
  getAllMoves: () => api.get('/moves'),
  getAllCrashes: () => api.get('/crashes'),
  getAllRadars: () => api.get('/radars'),
  getAllScans: () => api.get('/scans'),
  deleteAllShips: () => api.delete('/ships'),
  deleteAllScanAndRadar: () => api.delete('/scans-radars'),
};

export default api;

