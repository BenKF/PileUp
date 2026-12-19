import { createRoot } from 'react-dom/client'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-800.css'
import '@fontsource/barlow-condensed/latin-900-italic.css'
import App from './App'
import './style.css'

createRoot(document.getElementById('root')!).render(<App />)
