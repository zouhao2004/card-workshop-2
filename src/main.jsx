import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/itim/400.css'
import '@fontsource/sriracha/400.css'
import '@fontsource/charm/400.css'
import '@fontsource/charm/700.css'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
