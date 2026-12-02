// Horario de recogida de una reserva (2026-11-02). Cada paseo tiene un tipo de horario
// (excursiones.horario_tipo, ver migración 20261102100000_horarios_por_reserva.sql):
//   fijo       siempre sale a la hora del paseo (excursiones.hora_salida)
//   variable   la hora se carga en cada reserva (reservas.hora_recogida): traslados y la mayoría de los paseos
//   catamaran  Maragogi: la hora sale de la tabla del catamarán (ver más abajo); si la reserva tiene hora propia, manda esa
// Si la hora de la reserva está cargada, manda siempre sobre la del paseo.

export const TIPOS_HORARIO = {
  fijo: 'Fijo: siempre sale a la misma hora',
  variable: 'Variable: la hora se pone en cada reserva',
  catamaran: 'Según la tabla del catamarán: 2 horas antes del embarque (entre las 5:00 y las 7:30)',
}

// '8:00 AM' -> '08:00', '2:30 PM' -> '14:30'; ya en 24 hs queda igual; si no se entiende, ''
export function hora24(txt) {
  const m = String(txt || '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i)
  if (!m) return ''
  let h = parseInt(m[1], 10)
  const ap = (m[3] || '').toUpperCase()
  if (ap === 'PM' && h < 12) h += 12
  if (ap === 'AM' && h === 12) h = 0
  return `${String(h).padStart(2, '0')}:${m[2]}`
}

// Un traslado o paseo fuera del catálogo (sin `paseo`) es siempre variable. Un paseo sin el campo
// horario_tipo (la migración todavía no corrió) se comporta como antes: fijo.
export function tipoHorario(paseo) {
  if (!paseo) return 'variable'
  return paseo.horario_tipo || 'fijo'
}

// Maragogi (2026-12-01): se busca a los clientes 2 horas antes de que embarque el catamarán, pero nunca
// antes de las 5:00 ni después de las 7:30. La hora de embarque de cada día sale de la tabla del restaurante
// (tabla horarios_catamaran, cargada por mes); un día que no figura es un día sin catamarán.
export const ANTICIPO_CATAMARAN_MIN = 120
export const BUSQUEDA_CATAMARAN_MIN = '05:00'
export const BUSQUEDA_CATAMARAN_MAX = '07:30'

const aMinutos = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m }
const deMinutos = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

// Hora de búsqueda según la hora de embarque ('HH:MM'); '' si el embarque no se entiende
export function horaBusquedaCatamaran(embarque) {
  const e = hora24(embarque)
  if (!e) return ''
  const buscada = aMinutos(e) - ANTICIPO_CATAMARAN_MIN
  return deMinutos(Math.min(Math.max(buscada, aMinutos(BUSQUEDA_CATAMARAN_MIN)), aMinutos(BUSQUEDA_CATAMARAN_MAX)))
}

let tablaCatamaran = new Map() // 'YYYY-MM-DD' -> 'HH:MM' de embarque
export function setHorariosCatamaran(filas) {
  tablaCatamaran = new Map((filas || []).map((f) => [String(f.fecha).slice(0, 10), hora24(f.embarque)]).filter(([, e]) => e))
}
export const embarqueCatamaran = (fecha) => tablaCatamaran.get(String(fecha || '').slice(0, 10)) || ''

// `reserva`: algo con hora_recogida y fecha · `paseo`: algo con horario_tipo y hora_salida, o null
// Devuelve 'HH:MM', o '' si todavía no hay hora.
export function horaDeReserva(reserva, paseo) {
  const propia = hora24(reserva?.hora_recogida)
  if (propia) return propia
  const tipo = tipoHorario(paseo)
  if (tipo === 'catamaran') return horaBusquedaCatamaran(embarqueCatamaran(reserva?.fecha))
  return tipo === 'fijo' ? hora24(paseo?.hora_salida) : ''
}

// ¿Esta reserva necesita que le carguen la hora a mano? (Maragogi solo si su fecha no está en la tabla)
export const necesitaHoraPropia = (paseo, fecha) => {
  const tipo = tipoHorario(paseo)
  if (tipo === 'catamaran') return !embarqueCatamaran(fecha)
  return tipo !== 'fijo'
}
