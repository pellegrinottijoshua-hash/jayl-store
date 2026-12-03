import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { SITE } from './lib/world'
import './index.css'

// index.html e' uno solo per i due domini e porta i testi di Zack: su
// jayl.store le pagine senza usePageMeta (contatti, cassa, legali, 404)
// restavano "Zack the Duck — JAYL" nella scheda del browser (3/12).
if (SITE === 'jayl') {
  document.title = 'JAYL — Premium Art & Wearable Art'
  document.querySelector('meta[name="description"]')?.setAttribute('content',
    'Premium print-on-demand art and streetwear. AI-reinterpreted art movements, contemporary subjects.')
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
