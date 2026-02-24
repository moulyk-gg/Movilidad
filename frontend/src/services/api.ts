import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export const api = axios.create({
  baseURL: API_URL
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('mu_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status as number | undefined;
    const url = String(error?.config?.url ?? '');
    const isLoginRequest = url.includes('/auth/login');

    if (status === 401 && !isLoginRequest) {
      if (!error.response.data || typeof error.response.data !== 'object') {
        error.response.data = {};
      }
      error.response.data.message = 'Tu sesión expiró o no es válida. Inicia sesión nuevamente.';
    }

    if (status === 403) {
      if (!error.response.data || typeof error.response.data !== 'object') {
        error.response.data = {};
      }
      error.response.data.message = 'No tienes permisos para este recurso.';
    }

    return Promise.reject(error);
  }
);

