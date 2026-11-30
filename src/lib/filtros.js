// Filtros de clientes para Paquetes. Abril pega el texto como lo escribe en WhatsApp y acá se
// separa en un filtro por cliente: cada uno empieza en la línea que tiene el nombre y el teléfono.
// Sin IA: son reglas, y antes de enviar se muestra cómo quedó separado.
import { supabase } from './supabase.js'
import { cabeceraPanel } from './sesionPanel.js'

// "[19:28, 30/11/2026] Apilove: " que agrega WhatsApp al copiar varios mensajes
const MARCA_WHATSAPP = /^\s*\[\d{1,2}:\d{2}[^\]]*\]\s*[^:]{1,40}:\s*/
// Un teléfono: de 10 a 15 dígitos, con espacios, guiones, puntos o paréntesis en el medio
const TELEFONO = /\+?\d[\d\s().\-‐-―]{7,}\d/
// Líneas con números largos que no son teléfonos
const NO_ES_ENCABEZADO = /\$|\busd\b|\bars\b|presupuesto|fecha|noche|adult|menor/i
const NUMERACION = /^\s*\d{1,3}\s*[).\-º°]\s+/
const PRIORIDAD = /\b(prioridad|urgente)\b/i

function limpiarNombre(texto) {
  return texto
    .replace(NUMERACION, '')
    .replace(new RegExp(PRIORIDAD.source, 'gi'), '')
    .replace(/[*_~]/g, '')
    .replace(/\(\s*\)|\[\s*\]/g, '')
    .replace(/^[\s\-‐-―:·,|]+|[\s\-‐-―:·,|(+]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

function leerEncabezado(linea) {
  if (NO_ES_ENCABEZADO.test(linea)) return null
  const sinNumero = linea.replace(NUMERACION, '')
  const m = sinNumero.match(TELEFONO)
  if (!m) return null
  const whatsapp = m[0].replace(/\D/g, '')
  if (whatsapp.length < 10 || whatsapp.length > 15) return null
  const antes = sinNumero.slice(0, m.index)
  const despues = sinNumero.slice(m.index + m[0].length)
  return {
    nombre: limpiarNombre(antes),
    telefono: m[0].trim(),
    whatsapp,
    prioridad: PRIORIDAD.test(linea),
    resto: limpiarNombre(despues),
  }
}

// -> { filtros: [{ nombre, telefono, whatsapp, prioridad, texto }], sobrante: [líneas que no se cargan] }
export function separarFiltros(textoPegado) {
  const lineas = String(textoPegado || '').replace(/\r/g, '').split('\n').map(l => l.replace(MARCA_WHATSAPP, ''))
  const filtros = []
  const sobrante = []
  let actual = null
  for (let i = 0; i < lineas.length; i++) {
    const linea = lineas[i]
    const e = leerEncabezado(linea)
    if (e) {
      if (!e.nombre) {
        // El teléfono solo en su renglón: el nombre es el renglón de arriba
        const previas = actual ? actual.lineas : sobrante
        let j = previas.length - 1
        while (j >= 0 && !previas[j].trim()) j--
        const arriba = j >= 0 ? previas[j] : ''
        if (/\p{L}/u.test(arriba) && arriba.length <= 70 && !NO_ES_ENCABEZADO.test(arriba)) {
          e.nombre = limpiarNombre(arriba)
          e.prioridad = e.prioridad || PRIORIDAD.test(arriba)
          previas.splice(j)
        }
      }
      if (e.nombre) {
        actual = { nombre: e.nombre, telefono: e.telefono, whatsapp: e.whatsapp, prioridad: e.prioridad, lineas: e.resto ? [e.resto] : [] }
        filtros.push(actual)
        continue
      }
    }
    if (actual) actual.lineas.push(linea)
    else if (linea.trim()) sobrante.push(linea.trim())
  }
  return {
    filtros: filtros.map(({ lineas: cuerpo, ...f }) => ({ ...f, texto: cuerpo.join('\n').replace(/\n{3,}/g, '\n\n').trim() })),
    sobrante,
  }
}

// El mismo formato que usa Abril en WhatsApp, con el nombre en negrita
export function textoParaCopiar(f) {
  return `*${f.nombre}*${f.prioridad ? ' - PRIORIDAD' : ''} – ${f.telefono || f.whatsapp || ''}\n\n${f.texto}`
}

// Link al generador con el cliente ya vinculado y la cantidad de pasajeros que dice el filtro
export function urlPropuestaDeFiltro(f) {
  const q = new URLSearchParams({ nombre: f.nombre, whatsapp: f.whatsapp })
  const adultos = f.texto.match(/(\d+)\s*adult/i)
  const menores = f.texto.match(/(\d+)\s*(menor|ni[nñ]|chic)/i)
  if (adultos) q.set('adultos', adultos[1])
  if (menores) q.set('menores', menores[1])
  return `/admin/paquetes/generador?${q.toString()}`
}

async function invocar(accion, extra = {}) {
  if (!supabase) return { ok: false, error: 'Sin conexión' }
  const { data, error } = await supabase.functions.invoke('filtros-paquetes', { body: { accion, ...extra }, headers: cabeceraPanel() })
  if (error) return { ok: false, error: error.message }
  return data
}

export const filtrosApi = {
  listar: () => invocar('listar'),
  contar: () => invocar('contar'),
  crear: (filtros) => invocar('crear', { filtros }),
  marcar: (id, estado) => invocar('marcar', { id, estado }),
  borrar: (id) => invocar('borrar', { id }),
}

// El menú escucha este aviso para actualizar el número de pendientes sin esperar
export const FILTROS_CAMBIO = 'filtros-paquetes-cambio'
