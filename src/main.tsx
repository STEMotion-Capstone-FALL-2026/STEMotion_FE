import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import 'katex/dist/katex.min.css';
import './index.css';

// Always keep standard light UI and clear any previously saved dark-mode flag
document.documentElement.classList.remove('dark');
try {
  window.localStorage.removeItem('stemotion-dashboard-theme');
} catch {
  // Ignore storage access failures in restricted environments
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
