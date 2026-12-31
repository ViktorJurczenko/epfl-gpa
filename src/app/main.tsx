import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import 'bootstrap/dist/css/bootstrap.css';
import '../styles/global.css';
import { withoutUrlDetails } from '../lib/withoutUrlDetails';
import App from './App.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    {/* Counts page views. Vercel's script reports the full page address, which can hold a
        student's sign-in tokens, so beforeSend removes them before anything is sent. */}
    <Analytics beforeSend={withoutUrlDetails} />
  </StrictMode>,
);
