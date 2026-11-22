import { createRoot } from 'react-dom/client';
import '@fontsource-variable/figtree';
import '@fontsource/saira-condensed/600.css';
import '@fontsource/saira-condensed/700.css';
import './styles/app.css';
import App from './App.jsx';
import { applyPrefs, startHaptics } from './lib/prefs.js';

applyPrefs();
startHaptics();

createRoot(document.getElementById('root')).render(<App />);
