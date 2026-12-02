// Texto de un aviso de la app de choferes y guías: cada teléfono escrito con "+" y código de país
// (+5581999999999 o +55 81 99999-9999) se convierte en un link que abre el chat de WhatsApp con esa
// persona. El resto del texto queda igual, con sus saltos de línea.
const TELEFONO = /\+\d[\d\s().-]{8,18}\d/g

export function partirConTelefonos(texto) {
  const partes = []
  let desde = 0
  for (const m of String(texto ?? '').matchAll(TELEFONO)) {
    const digitos = m[0].replace(/\D/g, '')
    if (digitos.length < 10 || digitos.length > 15) continue
    if (m.index > desde) partes.push({ texto: texto.slice(desde, m.index) })
    partes.push({ texto: m[0], digitos })
    desde = m.index + m[0].length
  }
  if (desde < texto.length) partes.push({ texto: texto.slice(desde) })
  return partes
}

export default function TextoConTelefonos({ texto, className = '' }) {
  return (
    <p className={className}>
      {partirConTelefonos(texto).map((p, i) => (p.digitos
        ? (
          <a key={i} href={`https://wa.me/${p.digitos}`} target="_blank" rel="noopener noreferrer"
            className="font-medium text-emerald-400 underline underline-offset-2">{p.texto}</a>
        )
        : <span key={i}>{p.texto}</span>))}
    </p>
  )
}
