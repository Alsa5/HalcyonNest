import axios from 'axios';
import { API_BASE_URL } from '../config';

let authToken = null;
let handleUnauthorized = () => {};

export const setAuthToken = (token) => {
  authToken = token;
};

export const setUnauthorizedHandler = (handler) => {
  handleUnauthorized = handler;
};

const api = axios.create({ baseURL: API_BASE_URL, timeout: 8000 });

api.interceptors.request.use((config) => {
  if (authToken) config.headers.Authorization = `Bearer ${authToken}`;
  config.metadata = { startedAt: Date.now() };
  return config;
});

api.interceptors.response.use(
  (response) => {
    const { method, url, metadata } = response.config;
    console.log(`${method.toUpperCase()} ${url} ${response.status} (${Date.now() - metadata.startedAt}ms)`);
    return response;
  },
  (error) => {
    if (error.response?.status === 401) handleUnauthorized();
    const message = error.response
      ? error.response.data?.message || `Server error (${error.response.status})`
      : 'Cannot reach the server. Is json-server running and is the phone on the same Wi-Fi?';
    return Promise.reject(new Error(message));
  }
);

export default api;
