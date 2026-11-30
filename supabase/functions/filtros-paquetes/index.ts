import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { verificarSesion } from '../_shared/sesionPanel.ts'

// Filtros de clientes para Paquetes: listar, contar pendientes, cargar, marcar y borrar.
// Solo con sesión del panel de un usuario activo; la tabla no tiene acceso desde el navegador.
const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
)

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-panel-token',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
}

const recorte = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max)

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    const email = await verificarSesion(Deno.env.get('PANEL_SESSION_SECRET'), req.headers.get('x-panel-token'))
    if (!email) return json({ ok: false, error: 'Sesión del panel no válida. Volvé a entrar.' }, 401)
    // El rol se lee de la base (no del token): un cambio de rol vale al instante
    const { data: yo } = await supabase.from('usuarios_admin').select('nombre, rol, activo').eq('email', email).maybeSingle()
    if (!yo?.activo) return json({ ok: false, error: 'Tu usuario no está activo.' }, 403)
    // Admin y superadmin entran siempre; otro tipo, solo si el superadmin le dio la sección
    if (yo.rol !== 'superadmin' && yo.rol !== 'admin') {
      const { data: permiso } = await supabase.from('permisos_tipos').select('secciones').eq('tipo', yo.rol).maybeSingle()
      if (!(permiso?.secciones || []).includes('paquetes_filtros')) return json({ ok: false, error: 'Tu usuario no tiene acceso a los filtros.' }, 403)
    }

    const { accion, id, estado, filtros } = await req.json().catch(() => ({}))

    if (accion === 'contar') {
      const { count, error } = await supabase.from('filtros_paquetes').select('id', { count: 'exact', head: true }).eq('estado', 'pendiente')
      if (error) return json({ ok: false, error: error.message }, 500)
      return json({ ok: true, pendientes: count || 0 })
    }

    if (accion === 'listar') {
      const pendientes = await supabase.from('filtros_paquetes').select('*').eq('estado', 'pendiente').order('created_at', { ascending: true }).limit(500)
      const enviadas = await supabase.from('filtros_paquetes').select('*').eq('estado', 'enviada').order('enviada_at', { ascending: false }).limit(200)
      const error = pendientes.error || enviadas.error
      if (error) return json({ ok: false, error: error.message }, 500)
      return json({ ok: true, pendientes: pendientes.data || [], enviadas: enviadas.data || [] })
    }

    if (accion === 'crear') {
      if (!Array.isArray(filtros) || !filtros.length || filtros.length > 50) return json({ ok: false, error: 'No hay filtros para cargar.' }, 400)
      const filas = filtros.map((f) => ({
        nombre: recorte(f?.nombre, 120),
        telefono: recorte(f?.telefono, 40) || null,
        whatsapp: recorte(f?.whatsapp, 20).replace(/\D/g, '') || null,
        texto: recorte(f?.texto, 4000),
        prioridad: !!f?.prioridad,
        creado_por: yo.nombre || email,
      }))
      if (filas.some((f) => !f.nombre || !f.texto)) return json({ ok: false, error: 'A un filtro le falta el nombre o el detalle.' }, 400)
      const { error } = await supabase.from('filtros_paquetes').insert(filas)
      if (error) return json({ ok: false, error: error.message }, 500)
      return json({ ok: true, cargados: filas.length })
    }

    if (accion === 'marcar') {
      if (!id || !['pendiente', 'enviada'].includes(estado)) return json({ ok: false, error: 'Pedido incompleto.' }, 400)
      const enviada = estado === 'enviada'
      const { data, error } = await supabase.from('filtros_paquetes')
        .update({ estado, enviada_por: enviada ? yo.nombre || email : null, enviada_at: enviada ? new Date().toISOString() : null })
        .eq('id', id).select().maybeSingle()
      if (error) return json({ ok: false, error: error.message }, 500)
      if (!data) return json({ ok: false, error: 'Ese filtro ya no existe.' }, 404)
      return json({ ok: true, filtro: data })
    }

    if (accion === 'borrar') {
      if (!id) return json({ ok: false, error: 'Pedido incompleto.' }, 400)
      const { error } = await supabase.from('filtros_paquetes').delete().eq('id', id)
      if (error) return json({ ok: false, error: error.message }, 500)
      return json({ ok: true })
    }

    return json({ ok: false, error: 'Acción desconocida.' }, 400)
  } catch (e) {
    return json({ ok: false, error: (e as Error).message }, 500)
  }
})
