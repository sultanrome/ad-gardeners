import React, { Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

// The editor lives at /admin. It is loaded on demand, so website visitors never download it.
const Admin = React.lazy(() => import('./admin/Admin'));
const isAdmin = /^\/admin(\/|$)/.test(window.location.pathname);

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    {isAdmin ? (
      <Suspense fallback={null}>
        <Admin />
      </Suspense>
    ) : (
      <App />
    )}
  </React.StrictMode>
);
