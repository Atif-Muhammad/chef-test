import axios from 'axios';

const api = axios.create({
  // Always same-origin: Vite proxies /api in dev, vercel.json rewrites it to the backend in production.
  // Calling the backend's own domain here makes the login cookies cross-site, and browsers drop them.
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Called once the server says the session is really over (not on network or server errors).
// AuthContext registers here and the route guards then send the person to the right login page.
let sessionEndedHandler = null;
export const onSessionEnded = (handler) => {
  sessionEndedHandler = handler;
  return () => {
    if (sessionEndedHandler === handler) sessionEndedHandler = null;
  };
};

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve();
    }
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const isAuthRoute =
      originalRequest?.url?.includes('/auth/login') ||
      originalRequest?.url?.includes('/auth/admin-login') ||
      originalRequest?.url?.includes('/auth/register') ||
      originalRequest?.url?.includes('/auth/refresh');

    if (error.response?.status === 401 && !originalRequest?._retry && !isAuthRoute) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then(() => {
            originalRequest._retry = true;
            return api(originalRequest);
          })
          .catch((err) => {
            if (!err.status) err.status = err.response?.status; // React Query doesn't retry 4xx
            return Promise.reject(err);
          });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        await axios.post('/api/auth/refresh', {}, { withCredentials: true });
        processQueue(null);
        return api(originalRequest);
      } catch (refreshErr) {
        // Requests that were waiting fail with their own 401, so they aren't retried
        processQueue(error);
        if (refreshErr.response?.status === 401) sessionEndedHandler?.();
      } finally {
        isRefreshing = false;
      }
    }

    // Still refused right after a successful refresh: the account is gone
    if (error.response?.status === 401 && originalRequest?._retry && !isRefreshing && !isAuthRoute) {
      sessionEndedHandler?.();
    }

    if (error.response?.status === 403 && (error.response?.data?.terminated || error.response?.data?.status === 'terminated')) {
      try {
        localStorage.removeItem('pcm_cart');
      } catch {}
      if (typeof window !== 'undefined' && !window.location.pathname.includes('/login') && !window.location.pathname.includes('/admin')) {
        window.location.href = '/login?terminated=1';
      }
    }

    const message =
      error.response?.data?.message ||
      error.response?.data?.errors?.join(', ') ||
      error.message ||
      'An unexpected error occurred';
    const normalizedError = new Error(message);
    normalizedError.status = error.response?.status; // lets React Query skip retries on 4xx
    normalizedError.code = error.response?.data?.code; // e.g. ALREADY_SUBMITTED
    return Promise.reject(normalizedError);
  }
);

export default api;
