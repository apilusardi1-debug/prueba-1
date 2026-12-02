// Carga la tabla del catamarán de Maragogi (tabla horarios_catamaran: fecha y hora de embarque) y la deja
// lista para horaDeReserva (src/lib/horarios.js). Se pide una vez y se vuelve a leer cada 5 minutos como
// mucho. Si no se puede leer, la tabla queda vacía y la hora de Maragogi se carga a mano en cada reserva,
// como antes.
import { supabase } from './supabase.js'
import { setHorariosCatamaran } from './horarios.js'

const VIGENCIA_MS = 5 * 60 * 1000
let pedido = null
let pedidoEn = 0

export function cargarHorariosCatamaran() {
  if (!supabase) return Promise.resolve()
  if (pedido && Date.now() - pedidoEn < VIGENCIA_MS) return pedido
  pedidoEn = Date.now()
  pedido = supabase.from('horarios_catamaran').select('fecha, embarque').limit(1000)
    .then(({ data, error }) => { if (!error && Array.isArray(data)) setHorariosCatamaran(data) })
    .catch(() => { pedido = null })
  return pedido
}
