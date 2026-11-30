import { useEffect, useRef, useState } from 'react'
import { urlEmbedInstagram } from '../../lib/instagram.js'

// Posteo o reel de Instagram (link pegado en Admin > Videos). La página /embed/ avisa su alto
// con postMessage ("MEASURE"): así la tarjeta mide lo justo, sin espacio vacío ni corte.
// Misma lógica que el carrusel "Viví nuestros viajes" de la Home.
export default function PosteoInstagram({ url, titulo, className = '' }) {
  const marco = useRef(null)
  const [alto, setAlto] = useState(560)

  useEffect(() => {
    function onMensaje(e) {
      if (e.source !== marco.current?.contentWindow || !/^https:\/\/(www\.)?instagram\.com$/.test(e.origin)) return
      try {
        const datos = typeof e.data === 'string' ? JSON.parse(e.data) : e.data
        if (datos?.type === 'MEASURE' && datos.details?.height > 0) setAlto(Math.ceil(datos.details.height))
      } catch (_) {}
    }
    window.addEventListener('message', onMensaje)
    return () => window.removeEventListener('message', onMensaje)
  }, [])

  return (
    <div className={`rounded-2xl overflow-hidden bg-white ${className}`}>
      <iframe ref={marco} src={urlEmbedInstagram(url)} title={titulo}
        loading="lazy" scrolling="no" allowTransparency allow="encrypted-media; clipboard-write"
        className="block w-full border-0" style={{ height: alto }} />
    </div>
  )
}
