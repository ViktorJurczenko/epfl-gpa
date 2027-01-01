import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import 'bootstrap/dist/css/bootstrap.css';
import '../styles/global.css';
import App from './App.tsx';
import PageViews from './PageViews.tsx';

// App.tsx opens every page at the top. Without this, the browser would scroll a page back to where
// it was when the user returns to it.
window.history.scrollRestoration = 'manual';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
      <PageViews />
    </BrowserRouter>
  </StrictMode>,
);
