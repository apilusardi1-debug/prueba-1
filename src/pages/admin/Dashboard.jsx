import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { leadsApi, reservasApi, propuestasApi, operacionesApi, recordatoriosApi } from '../../lib/supabase.js'
import { filtrosApi } from '../../lib/filtros.js'
import Ic from '../../components/admin/dashboard/Ic.jsx'
import { useEtapas, etapaDe, etapasDelEmbudo, embudoDeEtapa, claveVisible } from '../../lib/embudo.js'
import { useSincronizado } from '../../lib/useSincronizado.js'
import {
  useMetricasCRM, Encabezado,
  TarjetaSinResponder, TarjetaTiempoRespuesta, TarjetaActividad, TarjetaGasto,
} from '../../components/admin/dashboard/CRMCards.jsx'
import AlertasOperaciones from '../../components/admin/dashboard/AlertasOperaciones.jsx'

// Las tablas que alimentan los números del Dashboard: si cambia cualquiera de estas (una
// reserva nueva, un lead que entró por WhatsApp, una operación cerrada...) se vuelve a cargar solo.
const TABLAS_DASHBOARD = ['leads', 'reservas', 'propuestas', 'operaciones', 'recordatorios']

// Dashboard rehecho el 2/12/2026 (pedido de Cristian): sin Finanzas (va en su propia sección) y con
// lo que sirve para decidir el día. Las reglas de lo que se mide:
//  - Los 3 paseos principales (Maragogi, Carneiros, Aleixo) tienen horario y precio fijos: no cuentan
//    como "sin horario" ni "sin valor". Traslados y el resto de los paseos se cargan a mano.
//  - El chofer se carga recién al gestionar (cerrar) la operación, así que no es un faltante de la reserva.
const PRINCIPALES = /maragogi|carneiros|aleixo/i
const DIAS_FRENADO = 7
const DIAS_GRAFICO = 14
const DIAS_CARGA = 30

const hoyISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` } // fecha local, no UTC
const sumarDias = (iso, n) => {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const nombreDe = r => r.paseo || r.excursiones?.nombre || ''
const esPrincipal = r => PRINCIPALES.test(nombreDe(r))
const fmt = n => Number(n || 0).toLocaleString('es-AR')
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : null)

/* ─── Piezas de la pantalla ─────────────────────────────────────── */
function StatCard({ icon, label, value, hint, to, tono }) {
  const color = tono === 'rojo' ? 'text-red-500 dark:text-red-400' : tono === 'ambar' ? 'text-amber-500 dark:text-amber-400' : tono === 'verde' ? 'text-green-600 dark:text-green-400' : 'text-gray-900 dark:text-white'
  return (
    <Link to={to} className="dash-card relative block px-[18px] py-4 transition-all hover:shadow-md dark:hover:border-white/20">
      <p className="pr-11 text-[11.5px] font-semibold text-gray-500 dark:text-zinc-400">{label}</p>
      <p className={`mt-1 whitespace-nowrap text-[26px] font-extrabold tracking-tight ${color}`}>{value}</p>
      <p className="mt-0.5 text-[11px] text-gray-400 dark:text-zinc-500">{hint}</p>
      <span className="absolute right-3.5 top-3.5 grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-gray-100 to-gray-200 text-gray-700 dark:border dark:border-white/10 dark:from-zinc-700 dark:to-zinc-800 dark:text-zinc-100">
        <Ic n={icon} />
      </span>
    </Link>
  )
}

function Barra({ etiqueta, valor, total, color, nota }) {
  const p = pct(valor, total)
  return (
    <div className="py-2">
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <p className="min-w-0 flex-1 text-[12.5px] font-semibold text-gray-800 dark:text-zinc-100">{etiqueta}</p>
        <p className="shrink-0 text-[13px] font-extrabold text-gray-900 dark:text-white">{p == null ? '—' : `${p}%`}</p>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-white/10">
        <div className="h-2 rounded-full" style={{ width: `${p || 0}%`, backgroundColor: color }} />
      </div>
      {nota && <p className="mt-1 text-[11px] text-gray-400 dark:text-zinc-500">{nota}</p>}
    </div>
  )
}

function Numerito({ valor, etiqueta, tono }) {
  const color = tono === 'rojo' ? 'text-red-500 dark:text-red-400' : tono === 'verde' ? 'text-green-600 dark:text-green-400' : tono === 'ambar' ? 'text-amber-500 dark:text-amber-400' : 'text-gray-900 dark:text-white'
  return (
    <div className="rounded-xl bg-gray-50 px-2 py-3 text-center dark:bg-white/[0.04]">
      <b className={`block text-[22px] font-extrabold leading-none ${color}`}>{valor}</b>
      <span className="mt-1 block text-[11px] text-gray-500 dark:text-zinc-400">{etiqueta}</span>
    </div>
  )
}

function TooltipPasajeros({ active, payload }) {
  if (!active || !payload?.length) return null
  const f = payload[0].payload
  return (
    <div className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-white/15 dark:bg-zinc-900">
      <p className="font-semibold text-gray-700 dark:text-zinc-200">{f.etiqueta}</p>
      <p className="text-gray-500 dark:text-zinc-400">{f.pasajeros} pasajeros · {f.reservas} {f.reservas === 1 ? 'reserva' : 'reservas'}</p>
    </div>
  )
}

export default function Dashboard() {
  const session = JSON.parse(localStorage.getItem('admin_session') || '{}')
  const [leads, setLeads] = useState([])
  const [reservas, setReservas] = useState([])
  const [propuestas, setPropuestas] = useState([])
  const [operaciones, setOperaciones] = useState([])
  const [recordatorios, setRecordatorios] = useState([])
  const [filtrosPendientes, setFiltrosPendientes] = useState(null)
  const [loading, setLoading] = useState(true)
  const [periodo, setPeriodo] = useState('semana')
  const metricas = useMetricasCRM(periodo)
  const { etapas } = useEtapas()

  const cargar = useCallback(async () => {
    const hoy = hoyISO()
    const [{ data: le }, { data: re }, { data: pr }, ops, rec, fil] = await Promise.all([
      leadsApi.getAll(),
      reservasApi.getAll(),
      propuestasApi.getAll(),
      operacionesApi.getDesde(hoy),
      recordatoriosApi.getPendientes(),
      filtrosApi.contar().catch(() => null),
    ])
    setLeads(le || [])
    setReservas(re || [])
    setPropuestas(pr || [])
    setOperaciones(ops?.data || [])
    setRecordatorios(rec?.data || [])
    // Solo lo ven admin y superadmin; para el resto la función no responde y el cuadro se oculta
    setFiltrosPendientes(fil?.ok ? fil.pendientes : null)
    setLoading(false)
  }, [])

  useEffect(() => { cargar() }, [cargar])
  // Se mantiene al día solo mientras la pantalla está abierta: escucha estas tablas y, como red
  // de seguridad, igual vuelve a cargar cada 1 minuto.
  useSincronizado(cargar, TABLAS_DASHBOARD)

  if (loading) return <div className="p-8 text-gray-400 dark:text-zinc-500">Cargando...</div>

  const hoy = hoyISO()
  const manana = sumarDias(hoy, 1)
  const vigentes = reservas.filter(r => r.estado !== 'cancelada')

  // ── Operaciones de hoy y mañana: un paseo en una fecha es una operación; está gestionada si ya se cerró
  const cerradas = new Set(operaciones.map(o => `${o.excursion_id}|${o.fecha}`))
  const opsProximas = new Map()
  for (const r of vigentes) {
    if (r.fecha !== hoy && r.fecha !== manana) continue
    const clave = `${r.excursion_id || `paseo:${nombreDe(r)}`}|${r.fecha}`
    opsProximas.set(clave, (opsProximas.get(clave) || 0) + 1)
  }
  const opsTotal = opsProximas.size
  const opsSinGestionar = [...opsProximas.keys()].filter(k => !cerradas.has(k)).length

  // ── Próximos 7 días: traslados y paseos que no son los 3 principales
  const hasta7 = sumarDias(hoy, 6)
  const proximos7Otros = vigentes.filter(r => r.fecha >= hoy && r.fecha <= hasta7 && !esPrincipal(r))
  const sinHorario = proximos7Otros.filter(r => !String(r.hora_recogida || '').trim()).length
  const sinValor = proximos7Otros.filter(r => !(Number(r.total) > 0)).length
  const sinSaldo = proximos7Otros.filter(r => r.saldo_cliente == null).length

  // ── Embudo de paquetes
  const limiteFrenado = Date.now() - DIAS_FRENADO * 86400000
  const etapasPaquetes = etapasDelEmbudo(etapas, 'paquetes').filter(e => e.tipo !== 'perdida')
  const filasEmbudo = etapasPaquetes.map(e => {
    const delasEtapa = leads.filter(l => claveVisible(etapas, l.estado) === e.clave)
    const frenados = e.tipo === 'ganada' ? null : delasEtapa.filter(l => Date.parse(l.estado_at || l.created_at || '') < limiteFrenado).length
    return { clave: e.clave, nombre: e.nombre, color: e.color, cantidad: delasEtapa.length, frenados }
  })
  const maxEmbudo = Math.max(1, ...filasEmbudo.map(f => f.cantidad))

  // ── Propuestas
  const cuentaPropuestas = estado => propuestas.filter(p => p.estado === estado).length

  // ── Pasajeros de los próximos 14 días
  const dias = Array.from({ length: DIAS_GRAFICO }, (_, i) => sumarDias(hoy, i))
  const serie = dias.map(f => {
    const del = vigentes.filter(r => r.fecha === f)
    const [, m, d] = f.split('-')
    return { fecha: f, etiqueta: `${Number(d)}/${Number(m)}`, reservas: del.length, pasajeros: del.reduce((s, r) => s + (Number(r.personas) || 1), 0) }
  })
  const totalPasajeros = serie.reduce((s, f) => s + f.pasajeros, 0)

  // ── Carga de datos: reservas de los últimos 30 días
  const desdeCarga = sumarDias(hoy, -DIAS_CARGA)
  const recientes = vigentes.filter(r => r.fecha >= desdeCarga && r.fecha < hoy)
  const recientesOtros = recientes.filter(r => !esPrincipal(r))
  const conValor = recientesOtros.filter(r => Number(r.total) > 0).length
  const conSaldo = recientes.filter(r => r.saldo_cliente != null).length

  // ── Anfitriona
  const esAnfitriona = l => embudoDeEtapa(etapaDe(etapas, claveVisible(etapas, l.estado))) === 'anfitriona'
  const idsAnfitriona = new Set(leads.filter(esAnfitriona).map(l => l.id))
  const tareasVencidas = recordatorios.filter(t => idsAnfitriona.has(t.lead_id) && t.fecha && String(t.fecha).slice(0, 10) < hoy).length
  const enDestino = leads.filter(l => l.estado === 'anfitriona_cliente_destino').length
  const enRetorno = leads.filter(l => l.estado === 'anfitriona_retorno').length

  const nombre = String(session.nombre || session.email || '').split(' ')[0]
  const esperando = metricas.datos?.respuesta?.pendientes
  const pl = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

  return (
    <div className="space-y-4 md:space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
        <p className="mt-1.5 max-w-3xl text-sm text-gray-500 dark:text-zinc-400">
          Bienvenido de nuevo, <b className="text-gray-800 dark:text-white">{nombre}</b>.{' '}
          Hoy hay{' '}
          {esperando?.cantidad != null && (<><b className="text-gray-800 dark:text-white">{pl(esperando.cantidad, 'consulta esperando', 'consultas esperando')}</b> respuesta y </>)}
          <b className="text-gray-800 dark:text-white">{pl(opsSinGestionar, 'operación', 'operaciones')}</b> de hoy y mañana sin gestionar.{' '}
          <Link to="/admin/crm/whatsapp" className="font-semibold text-brand-600 hover:underline dark:text-zinc-100">Abrir el CRM</Link>
        </p>
      </div>

      {metricas.error && !metricas.cargando && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30">
          <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">No se pudieron cargar las métricas del CRM</p>
          <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">Hay un problema de conexión o falta correr la migración de métricas en Supabase.</p>
        </div>
      )}

      {/* Alertas de operaciones (se configuran en Configuración > Alertas) */}
      <AlertasOperaciones />

      {/* Lo urgente */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard icon="chat" label="Esperando respuesta" value={esperando ? esperando.cantidad : '—'} tono={!esperando ? undefined : esperando.cantidad > 0 ? 'rojo' : 'verde'}
          hint={!esperando ? 'Cargando...' : esperando.cantidad > 0 ? 'Conversaciones sin contestar' : 'Todo respondido'} to="/admin/crm/whatsapp" />
        <StatCard icon="cal" label="Operaciones de hoy y mañana" value={opsTotal ? `${opsSinGestionar} de ${opsTotal}` : '—'} tono={opsSinGestionar > 0 ? 'ambar' : 'verde'}
          hint={opsTotal ? 'sin gestionar (chofer y cierre)' : 'No hay operaciones'} to="/admin/agenda" />
        <StatCard icon="alert" label="Traslados y otros: sin horario" value={`${sinHorario} de ${proximos7Otros.length}`} tono={sinHorario > 0 ? 'ambar' : 'verde'}
          hint="Próximos 7 días. Los 3 principales tienen horario fijo" to="/admin/reservas" />
        <StatCard icon="wallet" label="Traslados y otros: sin valor" value={`${sinValor} de ${proximos7Otros.length}`} tono={sinValor > 0 ? 'ambar' : 'verde'}
          hint={`Próximos 7 días · ${sinSaldo} sin saldo`} to="/admin/reservas" />
      </div>

      {/* Embudo y propuestas */}
      <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr] md:gap-5">
        <div className="dash-card">
          <Encabezado titulo="Embudo de paquetes" sub={`Clientes por etapa y cuántos están frenados hace más de ${DIAS_FRENADO} días`}
            derecha={<Link to="/admin/leads" className="rounded-xl border border-gray-200 px-3 py-1.5 text-xs font-bold text-gray-700 transition-colors hover:bg-gray-50 dark:border-white/15 dark:text-zinc-200 dark:hover:bg-white/[0.08]">Ver embudo</Link>} />
          <div className="mt-3 space-y-2.5">
            {filasEmbudo.map(f => (
              <div key={f.clave} className="grid grid-cols-[140px_1fr_auto] items-center gap-3 sm:grid-cols-[170px_1fr_auto]">
                <span className="truncate text-[12.5px] font-semibold text-gray-800 dark:text-zinc-100" title={f.nombre}>{f.nombre}</span>
                <div className="h-3.5 overflow-hidden rounded-md bg-gray-100 dark:bg-white/10">
                  <div className="h-full rounded-md" style={{ width: `${Math.max((f.cantidad / maxEmbudo) * 100, f.cantidad ? 1.5 : 0)}%`, backgroundColor: f.color }} />
                </div>
                <span className="min-w-[110px] text-right text-[12px] font-bold text-gray-900 dark:text-white">
                  {fmt(f.cantidad)}
                  {f.frenados > 0 && <span className="ml-1.5 font-bold text-amber-500 dark:text-amber-400">· {fmt(f.frenados)} frenados</span>}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="dash-card">
          <Encabezado titulo="Propuestas" sub="Desde el filtro hasta que el cliente confirma"
            derecha={<Link to="/admin/paquetes/enviadas" className="text-xs font-semibold text-brand-600 hover:underline dark:text-zinc-200">Ver enviadas</Link>} />
          <div className={`mt-4 grid gap-2.5 ${filtrosPendientes != null ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'}`}>
            {filtrosPendientes != null && <Numerito valor={fmt(filtrosPendientes)} etiqueta="Filtros pendientes" tono={filtrosPendientes > 0 ? 'ambar' : undefined} />}
            <Numerito valor={fmt(cuentaPropuestas('enviada'))} etiqueta="Enviadas" />
            <Numerito valor={fmt(cuentaPropuestas('archivada'))} etiqueta="Elegidas, esperando" tono="ambar" />
            <Numerito valor={fmt(cuentaPropuestas('cerrada'))} etiqueta="Confirmadas" tono="verde" />
            <Numerito valor={fmt(cuentaPropuestas('rechazada'))} etiqueta="Rechazadas" tono={cuentaPropuestas('rechazada') > 0 ? 'rojo' : undefined} />
          </div>
          <p className="mt-3 text-[11px] text-gray-400 dark:text-zinc-500">«Elegidas» son las propuestas donde el cliente ya eligió opciones y falta que confirme.</p>
        </div>
      </div>

      {/* Próximos días, carga de datos y anfitriona */}
      <div className="grid gap-4 xl:grid-cols-[1.3fr_1fr_1fr] md:gap-5">
        <div className="dash-card flex flex-col">
          <Encabezado titulo="Pasajeros de los próximos 14 días" sub={`${fmt(totalPasajeros)} en total · para preparar choferes y guías`} />
          <div className="mt-3 h-[130px] flex-1 text-gray-300 dark:text-zinc-700">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={serie} margin={{ top: 16, right: 4, left: 4, bottom: 0 }}>
                <XAxis dataKey="etiqueta" tick={{ fill: '#9ca3af', fontSize: 10 }} axisLine={false} tickLine={false} interval={0} />
                <YAxis hide domain={[0, 'dataMax + 2']} />
                <Tooltip content={<TooltipPasajeros />} cursor={{ fill: 'rgba(148,163,184,0.12)' }} />
                <Bar dataKey="pasajeros" isAnimationActive={false} radius={[4, 4, 0, 0]} label={{ position: 'top', fill: '#9ca3af', fontSize: 10, formatter: v => (v > 0 ? v : '') }}>
                  {serie.map(f => <Cell key={f.fecha} fill={f.fecha === hoy ? '#f59e0b' : '#3b82f6'} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="dash-card">
          <Encabezado titulo="Carga de datos" sub={`Reservas de los últimos ${DIAS_CARGA} días`} />
          <div className="mt-2">
            <Barra etiqueta="Con valor de venta" valor={conValor} total={recientesOtros.length} color={pct(conValor, recientesOtros.length) >= 80 ? '#10b981' : '#f59e0b'}
              nota="Traslados y otros paseos (los 3 principales traen precio fijo)" />
            <Barra etiqueta="Con saldo anotado" valor={conSaldo} total={recientes.length} color={pct(conSaldo, recientes.length) >= 80 ? '#10b981' : '#ef4444'}
              nota="Todas las reservas" />
          </div>
        </div>

        <div className="dash-card">
          <Encabezado titulo="Anfitriona" sub="Seguimiento de clientes con vuelo"
            derecha={<Link to="/admin/leads/anfitriona" className="text-xs font-semibold text-brand-600 hover:underline dark:text-zinc-200">Ver tablero</Link>} />
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            <Numerito valor={fmt(tareasVencidas)} etiqueta="Tareas vencidas" tono={tareasVencidas > 0 ? 'rojo' : 'verde'} />
            <Numerito valor={fmt(enDestino)} etiqueta="En destino" />
            <Numerito valor={fmt(enRetorno)} etiqueta="En retorno" />
          </div>
        </div>
      </div>

      {/* Atención al cliente */}
      <div className="grid items-start gap-4 lg:grid-cols-2 md:gap-5">
        <TarjetaSinResponder datos={metricas.datos} cargando={metricas.cargando} />
        <TarjetaTiempoRespuesta datos={metricas.datos} cargando={metricas.cargando} periodo={periodo} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr] md:gap-5">
        <TarjetaActividad metricas={metricas} periodo={periodo} setPeriodo={setPeriodo} />
        <TarjetaGasto
          datos={metricas.datos}
          cargando={metricas.cargando}
          periodo={periodo}
          esAdmin={session.role === 'admin'}
          alCambiarTarifa={metricas.recargar}
        />
      </div>
    </div>
  )
}
