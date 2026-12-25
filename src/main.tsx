import '@fontsource/lilita-one/latin-400.css'
import '@fontsource-variable/nunito/wght.css'
import './index.css'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App.tsx'

createRoot(document.getElementById('root')!).render(<App />)

// Not in dev, where a stored copy would hide every change.
if (import.meta.env.PROD) void navigator.serviceWorker?.register('./sw.js').catch(() => {})
