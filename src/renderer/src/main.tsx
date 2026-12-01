import './assets/main.css'

import { Buffer } from 'buffer'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'

// music-metadata-browser usa Buffer internamente; el renderer no tiene Node activado.
if (!globalThis.Buffer) globalThis.Buffer = Buffer

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
