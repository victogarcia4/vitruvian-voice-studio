import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

try {
  const rootElement = document.getElementById('root');
  if (rootElement) {
    console.log('Mounting React app...');
    createRoot(rootElement).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    console.log('Render command sent.');
  } else {
    console.error('Root element not found!');
  }
} catch (error) {
  console.error('Failed to render React app:', error);
}
