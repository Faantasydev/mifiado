import { render } from 'preact';
import { App } from './app/App';
import './styles/tokens.css';
import './app/app.css';

render(<App />, document.getElementById('app')!);

// Registro del Service Worker (PWA offline) generado por vite-plugin-pwa
import('virtual:pwa-register')
  .then(({ registerSW }) => registerSW({ immediate: true }))
  .catch(() => {});
