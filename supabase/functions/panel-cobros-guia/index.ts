import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Cobros del saldo que el guía declara desde su link personal (/guia/:token), sin sesión del panel.
// El control es el token del link (igual que el resto de esa paginita) más tres límites duros:
//  - el guía solo ve y toca reservas de operaciones CERRADAS que tiene asignadas a él;
//  - solo de los últimos días (hoy y los 2 anteriores): después ya no se declara desde acá;
//  - no puede declarar más que el saldo que falta, descontando lo que ya declaró y espera confirmación.
// Lo que declara NO toca Finanzas ni el saldo: queda como "declarado" hasta que el equipo (Francisco)
// lo confirma en Reservas. Ver migración 20261215100000_cobros_guia.sql.
const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DIAS_VENTANA = 2

const redondear = (n: number) => Math.round(n * 100) / 100

// Igual que saldoDe de src/lib/reservasPlanilla.js
function saldoDe(r: { saldo_cliente: number | null; total: number | null; sena: number | null }): number | null {
  if (r.saldo_cliente != null) return Number(r.saldo_cliente)
  if (r.total == null) return null
  return Math.max(Number(r.total) - Number(r.sena || 0), 0)
}

function fechaRecife(desplazarDias = 0): string {
  const d = new Date(Date.now() + desplazarDias * 86400000)
  return d.toLocaleDateString('en-CA', { timeZone: 'America/Recife' })
}

// deno-lint-ignore no-explicit-any
type Fila = Record<string, any>

// Operaciones cerradas del guía en la ventana de días, con sus reservas vigentes y los cobros que él declaró.
async function cargarDelGuia(guiaId: string) {
  const { data: ops } = await supabase
    .from('operaciones')
    .select('id, fecha, excursion_id, excursiones(nombre)')
    .eq('guia_id', guiaId)
    .not('cerrada_at', 'is', null)
    .gte('fecha', fechaRecife(-DIAS_VENTANA))
    .lte('fecha', fechaRecife(0))
    .order('fecha', { ascending: false })
  const operaciones: Fila[] = ops || []
  if (!operaciones.length) return { operaciones: [] as Fila[], reservasPermitidas: new Map<string, Fila>() }

  const reservasPermitidas = new Map<string, Fila>()
  const salida: Fila[] = []
  for (const op of operaciones) {
    const { data: res } = await supabase
      .from('reservas')
      .select('id, cliente_nombre, personas, moneda, total, sena, saldo_cliente, estado')
      .eq('excursion_id', op.excursion_id).eq('fecha', op.fecha)
      .neq('estado', 'cancelada')
      .order('cliente_nombre')
    const reservas: Fila[] = res || []
    const ids = reservas.map((r) => r.id)
    const { data: cob } = ids.length
      ? await supabase.from('cobros_guia')
          .select('id, reserva_id, monto, moneda, metodo, estado, created_at')
          .eq('guia_id', guiaId).in('reserva_id', ids).neq('estado', 'anulado').order('created_at')
      : { data: [] }
    const cobros: Fila[] = cob || []

    const filas = reservas.map((r) => {
      const propios = cobros.filter((c) => c.reserva_id === r.id)
      const saldo = saldoDe(r)
      const enEspera = propios.filter((c) => c.estado === 'declarado').reduce((a, c) => a + Number(c.monto), 0)
      const fila = {
        id: r.id, cliente: r.cliente_nombre, personas: r.personas, moneda: r.moneda || 'BRL',
        saldo, por_declarar: saldo == null ? null : Math.max(redondear(saldo - enEspera), 0),
        cobros: propios,
      }
      reservasPermitidas.set(r.id, { ...fila, operacion_id: op.id })
      return fila
    })
    // Solo las que tienen algo que mostrar: saldo pendiente, o un cobro declarado/resuelto
    const visibles = filas.filter((f) => (f.saldo != null && f.saldo > 0) || f.cobros.length)
    salida.push({ id: op.id, fecha: op.fecha, paseo: op.excursiones?.nombre || 'Paseo', reservas: visibles })
  }
  return { operaciones: salida, reservasPermitidas }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    const body = await req.json()
    const { accion, token } = body
    if (typeof token !== 'string' || !UUID.test(token)) return json({ ok: false, error: 'Link inválido' }, 401)
    const { data: guia } = await supabase.from('guias').select('id').eq('token', token).maybeSingle()
    if (!guia) return json({ ok: false, error: 'Link inválido' }, 401)

    if (accion === 'listar') {
      const { operaciones } = await cargarDelGuia(guia.id)
      return json({ ok: true, operaciones })
    }

    if (accion === 'declarar') {
      const { reserva_id, metodo } = body
      const monto = redondear(Number(body.monto))
      if (typeof reserva_id !== 'string' || !UUID.test(reserva_id)) return json({ ok: false, error: 'Reserva inválida' }, 400)
      if (metodo !== 'pix' && metodo !== 'efectivo') return json({ ok: false, error: 'Forma de pago inválida' }, 400)
      if (!Number.isFinite(monto) || monto <= 0) return json({ ok: false, error: 'Valor inválido' }, 400)

      const { reservasPermitidas } = await cargarDelGuia(guia.id)
      const r = reservasPermitidas.get(reserva_id)
      if (!r) return json({ ok: false, error: 'Esta reserva não está nas suas operações de hoje.' }, 403)
      if (r.por_declarar == null || monto > r.por_declarar + 0.005) {
        return json({ ok: false, error: 'O valor é maior do que o saldo que falta cobrar.' }, 400)
      }
      const { data, error } = await supabase.from('cobros_guia').insert({
        reserva_id, operacion_id: r.operacion_id, guia_id: guia.id, monto, moneda: r.moneda, metodo,
      }).select('id').single()
      if (error) return json({ ok: false, error: 'Não foi possível registrar. Tente de novo.' }, 500)
      return json({ ok: true, id: data.id })
    }

    if (accion === 'anular') {
      const { cobro_id } = body
      if (typeof cobro_id !== 'string' || !UUID.test(cobro_id)) return json({ ok: false, error: 'Cobro inválido' }, 400)
      // Solo uno suyo y mientras nadie lo resolvió
      const { data, error } = await supabase.from('cobros_guia')
        .update({ estado: 'anulado', resuelto_at: new Date().toISOString(), resuelto_por: 'guia' })
        .eq('id', cobro_id).eq('guia_id', guia.id).eq('estado', 'declarado').select('id')
      if (error) return json({ ok: false, error: 'Não foi possível desfazer.' }, 500)
      if (!data?.length) return json({ ok: false, error: 'Este registro já foi confirmado ou desfeito.' }, 409)
      return json({ ok: true })
    }

    return json({ ok: false, error: 'Acción desconocida' }, 400)
  } catch (err) {
    console.error('panel-cobros-guia error:', err)
    return json({ ok: false, error: 'Erro inesperado' }, 500)
  }
})
