import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { verificarSesion } from '../_shared/sesionPanel.ts'

// Memoria de nombres del chat de propuestas: "en la hoja dice X" -> hospedaje del catálogo.
// Listar, guardar y olvidar. Solo con sesión del panel de un usuario activo; la tabla no tiene
// acceso desde el navegador.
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

// Tiene que ser igual que claveAlias() de ChatPropuesta.jsx
const claveDe = (v: unknown) => String(v ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    const email = await verificarSesion(Deno.env.get('PANEL_SESSION_SECRET'), req.headers.get('x-panel-token'))
    if (!email) return json({ ok: false, error: 'Sesión del panel no válida. Volvé a entrar.' }, 401)
    const { data: yo } = await supabase.from('usuarios_admin').select('nombre, activo').eq('email', email).maybeSingle()
    if (!yo?.activo) return json({ ok: false, error: 'Tu usuario no está activo.' }, 403)

    const { accion, leido, hospedajeId } = await req.json().catch(() => ({}))

    if (accion === 'listar') {
      const { data, error } = await supabase.from('alias_hospedajes').select('clave, leido, hospedaje_id').order('updated_at', { ascending: false }).limit(1000)
      if (error) return json({ ok: false, error: error.message }, 500)
      return json({ ok: true, alias: data || [] })
    }

    const clave = claveDe(leido)
    if (clave.length < 3 || clave.length > 120) return json({ ok: false, error: 'Ese nombre no se puede guardar.' }, 400)

    if (accion === 'guardar') {
      if (!/^[0-9a-f-]{36}$/i.test(String(hospedajeId || ''))) return json({ ok: false, error: 'Falta el hospedaje.' }, 400)
      const { error } = await supabase.from('alias_hospedajes').upsert({
        clave, leido: String(leido).trim().slice(0, 120), hospedaje_id: hospedajeId,
        creado_por: yo.nombre || email, updated_at: new Date().toISOString(),
      }, { onConflict: 'clave' })
      if (error) return json({ ok: false, error: error.message }, 500)
      return json({ ok: true, clave })
    }

    if (accion === 'olvidar') {
      const { error } = await supabase.from('alias_hospedajes').delete().eq('clave', clave)
      if (error) return json({ ok: false, error: error.message }, 500)
      return json({ ok: true, clave })
    }

    return json({ ok: false, error: 'Acción inválida' }, 400)
  } catch (err) {
    console.error('alias-hospedajes error:', err)
    return json({ ok: false, error: (err as Error).message }, 500)
  }
})
