import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || '/api';

export const api = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('edupulse_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !window.location.pathname.includes('/login')) {
      localStorage.removeItem('edupulse_token');
      localStorage.removeItem('edupulse_user');
    }
    return Promise.reject(error);
  }
);

export function getApiError(err: any, fallback = 'Something went wrong. Please try again.'): string {
  if (err?.response?.data?.error) {
    const details = err.response.data.details;
    if (Array.isArray(details) && details.length > 0) {
      return `${err.response.data.error}: ${details.map((d: any) => d.message).join(', ')}`;
    }
    return err.response.data.error;
  }
  return err?.message || fallback;
}

export function getDownloadUrl(path: string): string {
  const token = localStorage.getItem('edupulse_token') || '';
  const sep = path.includes('?') ? '&' : '?';
  return `${baseURL}${path}${sep}token=${encodeURIComponent(token)}`;
}
