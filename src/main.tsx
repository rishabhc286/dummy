import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { PlanetThemeProvider } from './components/PlanetThemeProvider'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PlanetThemeProvider>
      <App />
    </PlanetThemeProvider>
  </StrictMode>,
)
