import { Capacitor } from '@capacitor/core';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register service worker for web/PWA only (skip inside native Capacitor APK)
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && !Capacitor.isNativePlatform()) {
  registerSW({
    immediate: true,
    onRegisterError() {
      // Silently ignore registration issues inside restricted iframe sandboxes
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
