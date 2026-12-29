import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { SafeZoneProvider } from './contexts/SafeZoneContext.tsx';
import { ThemeProvider } from './theme/ThemeProvider.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ThemeProvider>
    <SafeZoneProvider>
      <App />
    </SafeZoneProvider>
  </ThemeProvider>
);
