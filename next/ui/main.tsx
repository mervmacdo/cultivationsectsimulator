import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import './game.css';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// Pinching zooms the sect, never the page (Safari asks separately).
document.addEventListener('gesturestart', (e) => e.preventDefault());
