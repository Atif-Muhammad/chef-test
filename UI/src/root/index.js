import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import api from '../config/shared/api';
import '../styles/theme.css';

// Query keys are [url, params?]; the default queryFn GETs that url with those params.
// Invalidating a url prefix (e.g. ['/admin/visits']) refreshes every filtered variant.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: ({ queryKey: [url, params], signal }) => api.get(url, { params, signal }).then((res) => res.data),
      // Retry network/5xx failures up to 3 times; 4xx (auth, validation, not found) are final answers
      retry: (failureCount, error) => !(error?.status >= 400 && error?.status < 500) && failureCount < 3,
      refetchOnWindowFocus: true,
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')).render(
  React.createElement(
    React.StrictMode,
    null,
    React.createElement(
      QueryClientProvider,
      { client: queryClient },
      React.createElement(BrowserRouter, null, React.createElement(App))
    )
  )
);
