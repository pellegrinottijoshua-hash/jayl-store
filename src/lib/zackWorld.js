// Lo stato della home 3D di Zack, condiviso tra pagina (ZackWorldPage),
// header (ZackNavbar) e App (footer si'/no). `on` diventa false se il browser
// non ha WebGL 2 o se il mondo non si carica: allora torna la home classica.
import { create } from 'zustand'

function hasWebGL2() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch { return false }
}

export const useZackWorld = create((set) => ({
  on: typeof document !== 'undefined' && hasWebGL2(),
  zone: 'zack',
  goTo: null, // (zona) => void, la mette la pagina quando il mondo e' pronto
  setZone: (zone) => set({ zone }),
  setGoTo: (goTo) => set({ goTo }),
  turnOff: () => set({ on: false, goTo: null }),
}))

// Le voci dell'header, nell'ordine della pagina: [dove va, nome, solo da schermi larghi].
// «Cast» resta accesa su tutti e sei, «Play» sui tre giochi.
export const ZACK_ZONES = [
  ['play', 'Play', false, ['flap', 'run', 'sling']],
  ['tartaruga', 'Cast', false, ['tartaruga', 'piccione', 'gabbiano', 'gatto', 'formica', 'falena']],
  ['together', 'Gags', true, ['together']], ['films', 'Films', true, ['films']],
]
