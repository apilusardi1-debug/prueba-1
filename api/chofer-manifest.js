// Manifest de instalación del link personal de cada chofer o guía, generado por persona (no se
// puede usar un solo manifest.json fijo porque cada uno tiene que "abrir" su propio link
// /chofer/:token o /guia/:token al tocar el ícono instalado, no una página genérica). Vive en
// /api porque tiene que servirse del mismo origen que el sitio (prueba-1-rose.vercel.app) — un
// manifest de otro origen (por ejemplo de una Edge Function de Supabase) no es confiable para
// instalar la app. El nombre del archivo quedó de cuando era solo para choferes.
const APPS = {
  chofer: { name: 'DreamTours Motorista', short_name: 'DT Motorista', para: 'motoristas' },
  guia: { name: 'DreamTours Guia', short_name: 'DT Guia', para: 'guias' },
}

export default function handler(req, res) {
  const token = String(req.query.token || '').trim()
  if (!token) {
    res.status(400).json({ error: 'Falta el token' })
    return
  }

  const tipo = req.query.tipo === 'guia' ? 'guia' : 'chofer' // sin tipo es un chofer
  const app = APPS[tipo]
  const ruta = `/${tipo}/${token}`
  const manifest = {
    name: app.name,
    short_name: app.short_name,
    description: `Avisos de operação e confirmação de recebido, para ${app.para} da DreamTours.`,
    start_url: ruta,
    scope: ruta,
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#000000',
    theme_color: '#000000',
    icons: [
      { src: '/icon-chofer-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-chofer-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icon-chofer-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-chofer-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }

  res.setHeader('Content-Type', 'application/manifest+json')
  res.setHeader('Cache-Control', 'no-store')
  res.status(200).json(manifest)
}
