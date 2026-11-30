import { useEffect, useRef, useState } from 'react'

// Mapa interactivo de las zonas de Porto de Galinhas (página /hoteles). Usa Leaflet cargado
// desde cdnjs solo cuando se abre esta página: node_modules está versionado en el repo y
// sumar la dependencia con npm movería miles de archivos. Mapa base de OpenStreetMap, sin clave
// ni cuenta (CARTO dejó de servir sus mapas sin clave paga).
const LEAFLET_VERSION = '1.9.4'
const LEAFLET_JS = `https://cdnjs.cloudflare.com/ajax/libs/leaflet/${LEAFLET_VERSION}/leaflet.min.js`
const LEAFLET_CSS = `https://cdnjs.cloudflare.com/ajax/libs/leaflet/${LEAFLET_VERSION}/leaflet.min.css`

let cargando = null
function cargarLeaflet() {
  if (window.L) return Promise.resolve(window.L)
  if (cargando) return cargando
  cargando = new Promise((resolve, reject) => {
    if (!document.querySelector(`link[href="${LEAFLET_CSS}"]`)) {
      const css = document.createElement('link')
      css.rel = 'stylesheet'
      css.href = LEAFLET_CSS
      document.head.appendChild(css)
    }
    const js = document.createElement('script')
    js.src = LEAFLET_JS
    js.async = true
    js.onload = () => resolve(window.L)
    js.onerror = () => { cargando = null; reject(new Error('No se pudo cargar el mapa')) }
    document.head.appendChild(js)
  })
  return cargando
}

// zonas: [{ id, nombre, lat, lng, color }]; elegida: id; onElegir(id)
export default function MapaZonas({ zonas, elegida, onElegir, etiquetaError }) {
  const contenedor = useRef(null)
  const mapa = useRef(null)
  const marcadores = useRef({})
  const [error, setError] = useState(false)

  useEffect(() => {
    let cancelado = false
    cargarLeaflet().then((L) => {
      if (cancelado || !contenedor.current || mapa.current) return
      const m = L.map(contenedor.current, { scrollWheelZoom: false, zoomControl: true, attributionControl: true })
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m)
      zonas.forEach((z) => {
        const mk = L.circleMarker([z.lat, z.lng], {
          radius: 11, color: '#ffffff', weight: 3, fillColor: z.color, fillOpacity: 1,
        }).addTo(m)
        mk.bindTooltip(z.nombre, { permanent: true, direction: 'right', offset: [12, 0], className: 'zona-tooltip' })
        mk.on('click', () => onElegir?.(z.id))
        marcadores.current[z.id] = mk
      })
      // Más margen arriba que abajo: así el nombre "Serrambi", que viene dibujado en el mapa de
      // OpenStreetMap, queda fuera del encuadre inicial (pedido de Abril: no mencionarlo).
      m.fitBounds(L.latLngBounds(zonas.map(z => [z.lat, z.lng])), { paddingTopLeft: [40, 70], paddingBottomRight: [40, 10] })
      mapa.current = m
    }).catch(() => { if (!cancelado) setError(true) })
    return () => {
      cancelado = true
      if (mapa.current) { mapa.current.remove(); mapa.current = null; marcadores.current = {} }
    }
    // Las zonas son fijas: el mapa se arma una sola vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Resalta la zona elegida (desde el mapa o desde las tarjetas).
  useEffect(() => {
    Object.entries(marcadores.current).forEach(([id, mk]) => {
      const activa = id === elegida
      mk.setStyle({ radius: activa ? 15 : 11, weight: activa ? 4 : 3 })
      if (activa) mk.bringToFront()
    })
  }, [elegida])

  if (error) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-surface-variant text-on-surface-variant font-body-md text-body-md p-6 text-center">
        {etiquetaError}
      </div>
    )
  }
  return <div ref={contenedor} className="w-full h-full" />
}
