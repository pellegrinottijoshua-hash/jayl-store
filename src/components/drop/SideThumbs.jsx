import { motion } from 'framer-motion'

const areaStyle = (a) => ({ left: `${a.left * 100}%`, top: `${a.top * 100}%`, width: `${a.width * 100}%`, height: `${a.height * 100}%` })

/**
 * Le miniature Front/Back di un pezzo in home: per ogni lato che si puo'
 * comprare, il mockup liscio del colore con il disegno nella sua area
 * (stessa resa del trittico della scheda prodotto). `looks` viene da
 * sideLooks() in src/lib/homeFace.js; vuoto → niente.
 */
export default function SideThumbs({ looks, size = 40, className = '' }) {
  if (!looks?.length) return null
  return (
    <motion.div
      aria-hidden
      className={`flex gap-2 ${className}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
    >
      {looks.map((l) => (
        <span key={l.side} className="flex flex-col items-center gap-1">
          <span className="relative block overflow-hidden bg-white" style={{ width: size, height: size }}>
            <img src={l.base} alt="" decoding="async" className="absolute inset-0 w-full h-full object-contain" />
            <img src={l.print} alt="" decoding="async" className="absolute" style={areaStyle(l.area)} />
          </span>
          <span className="text-[8px] tracking-[0.25em] pl-[0.25em] uppercase text-white/70">{l.side}</span>
        </span>
      ))}
    </motion.div>
  )
}
