import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { filtrosApi, separarFiltros, textoParaCopiar, urlPropuestaDeFiltro, FILTROS_CAMBIO } from '../../../lib/filtros.js'
import { tieneAcceso } from '../../../lib/roles.js'
import { avisar, confirmar } from '../../../components/ui/Avisos.jsx'

// Un pendiente que lleva más que esto se marca en rojo
const HORAS_DEMORA = 24

function hace(fecha, ahora) {
  const min = Math.max(0, Math.round((ahora - new Date(fecha)) / 60000))
  if (min < 1) return 'recién'
  if (min < 60) return `hace ${min} minuto${min === 1 ? '' : 's'}`
  const h = Math.floor(min / 60)
  if (h < 48) return `hace ${h} hora${h === 1 ? '' : 's'}`
  return `hace ${Math.floor(h / 24)} días`
}
const fechaHora = f => new Date(f).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

const TARJETA = 'bg-white dark:bg-zinc-900 rounded-2xl shadow-sm'
const BOTON = 'w-full rounded-xl px-3 py-2 text-sm font-semibold transition-colors disabled:opacity-50'
const BOTON_BORDE = `${BOTON} border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800`
const ETIQUETA_PRIORIDAD = 'rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white'

export default function Filtros() {
  const navigate = useNavigate()
  const [texto, setTexto] = useState('')
  const [urgentes, setUrgentes] = useState({}) // marcas de prioridad cambiadas a mano antes de enviar
  const [enviando, setEnviando] = useState(false)
  const [pendientes, setPendientes] = useState([])
  const [enviadas, setEnviadas] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [pestana, setPestana] = useState('pendientes')
  const [busqueda, setBusqueda] = useState('')
  const [ocupado, setOcupado] = useState(null)
  const [copiado, setCopiado] = useState(null)
  const [ahora, setAhora] = useState(() => new Date())

  const rol = JSON.parse(localStorage.getItem('admin_session') || '{}').role
  const puedeGenerar = tieneAcceso(rol, '/admin/paquetes/generador')

  const { filtros: leidos, sobrante } = useMemo(() => separarFiltros(texto), [texto])
  const aEnviar = leidos.map(f => ({ ...f, prioridad: urgentes[f.whatsapp] ?? f.prioridad }))
  const sinDetalle = aEnviar.filter(f => !f.texto)

  async function cargar() {
    const r = await filtrosApi.listar()
    setCargando(false)
    setAhora(new Date())
    if (!r?.ok) { setError('No se pudieron cargar los filtros: ' + (r?.error || 'sin respuesta')); return }
    setError('')
    setPendientes(r.pendientes)
    setEnviadas(r.enviadas)
  }
  useEffect(() => {
    cargar()
    const cada = setInterval(cargar, 30000)
    return () => clearInterval(cada)
  }, [])

  const avisarCambio = () => window.dispatchEvent(new Event(FILTROS_CAMBIO))

  async function enviar() {
    const repetidos = aEnviar.filter(f => pendientes.some(p => p.whatsapp === f.whatsapp))
    if (repetidos.length && !await confirmar(`Ya hay un filtro pendiente de: ${repetidos.map(f => f.nombre).join(', ')}.\n\n¿Enviar igual?`)) return
    setEnviando(true)
    const r = await filtrosApi.crear(aEnviar)
    setEnviando(false)
    if (!r?.ok) { avisar('No se pudieron enviar: ' + (r?.error || 'sin respuesta')); return }
    setTexto('')
    setUrgentes({})
    setPestana('pendientes')
    await cargar()
    avisarCambio()
  }

  async function marcar(f, estado) {
    setOcupado(f.id)
    const r = await filtrosApi.marcar(f.id, estado)
    setOcupado(null)
    if (!r?.ok) { avisar('No se pudo actualizar: ' + (r?.error || 'sin respuesta')); return }
    await cargar()
    avisarCambio()
  }

  async function borrar(f) {
    if (!await confirmar(`¿Borrar el filtro de ${f.nombre}? No se puede deshacer.`)) return
    setOcupado(f.id)
    const r = await filtrosApi.borrar(f.id)
    setOcupado(null)
    if (!r?.ok) { avisar('No se pudo borrar: ' + (r?.error || 'sin respuesta')); return }
    await cargar()
    avisarCambio()
  }

  async function copiar(f) {
    try {
      await navigator.clipboard.writeText(textoParaCopiar(f))
      setCopiado(f.id)
      setTimeout(() => setCopiado(c => (c === f.id ? null : c)), 2000)
    } catch {
      avisar('El navegador no dejó copiar. Seleccioná el texto y copialo a mano.')
    }
  }

  const q = busqueda.trim().toLowerCase()
  const coincide = f => !q || `${f.nombre} ${f.telefono} ${f.whatsapp} ${f.texto}`.toLowerCase().includes(q)
  // Pendientes: primero los urgentes y, dentro de cada grupo, el que espera hace más tiempo
  const lista = pestana === 'pendientes'
    ? pendientes.filter(coincide).sort((a, b) => b.prioridad - a.prioridad || new Date(a.created_at) - new Date(b.created_at))
    : enviadas.filter(coincide)

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-gray-900 dark:text-zinc-100">Filtros</h2>
        <p className="text-sm text-gray-500 dark:text-zinc-400 mt-1">Los clientes filtrados que esperan su propuesta</p>
      </div>

      <div className={`${TARJETA} p-5 space-y-3`}>
        <label htmlFor="pegar-filtros" className="block text-sm font-semibold text-gray-900 dark:text-zinc-100">Cargar filtros</label>
        <textarea id="pegar-filtros" value={texto} onChange={e => setTexto(e.target.value)} rows={texto ? 9 : 3}
          placeholder={'Pegá acá uno o varios filtros, como los escribís en WhatsApp.\nCada cliente empieza con su nombre y teléfono en el mismo renglón.'}
          className="w-full rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-sm text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-brand-400" />

        {texto.trim() && !leidos.length && (
          <p className="text-sm text-amber-700 dark:text-amber-400">No encontré ningún cliente. Revisá que cada uno tenga el nombre y el teléfono en el mismo renglón.</p>
        )}

        {leidos.length > 0 && (
          <>
            <p className="text-sm font-semibold text-gray-900 dark:text-zinc-100">Así quedaron separados: {leidos.length} cliente{leidos.length === 1 ? '' : 's'}. Revisalos antes de enviar.</p>
            {sobrante.length > 0 && (
              <p className="text-xs text-amber-700 dark:text-amber-400">No se carga lo que está antes del primer cliente: {sobrante.join(' / ').slice(0, 160)}</p>
            )}
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {aEnviar.map((f, i) => (
                <div key={i} className={`rounded-xl border-2 p-3 text-sm ${f.prioridad ? 'border-red-500' : 'border-gray-200 dark:border-zinc-700'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 break-words font-bold text-gray-900 dark:text-zinc-100">{f.nombre}</p>
                    <label className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-gray-600 dark:text-zinc-300">
                      <input type="checkbox" checked={f.prioridad} onChange={e => setUrgentes(u => ({ ...u, [f.whatsapp]: e.target.checked }))} />
                      Prioridad
                    </label>
                  </div>
                  <p className="text-gray-500 dark:text-zinc-400">{f.telefono}</p>
                  {f.texto
                    ? <p className="mt-2 whitespace-pre-wrap break-words text-gray-700 dark:text-zinc-300">{f.texto}</p>
                    : <p className="mt-2 text-amber-700 dark:text-amber-400">Falta el detalle de este cliente.</p>}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap justify-end gap-3">
              <button type="button" onClick={() => { setTexto(''); setUrgentes({}) }} className="text-sm text-gray-500 dark:text-zinc-400 hover:text-gray-700 dark:hover:text-zinc-200">Cancelar</button>
              <button type="button" onClick={enviar} disabled={enviando || sinDetalle.length > 0}
                className="rounded-xl bg-brand-600 hover:bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40">
                {enviando ? 'Enviando...' : `Enviar a Paquetes (${leidos.length})`}
              </button>
            </div>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {[['pendientes', 'Pendientes', pendientes.length], ['enviadas', 'Propuesta enviada', enviadas.length]].map(([k, nombre, n]) => (
          <button key={k} type="button" onClick={() => setPestana(k)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${pestana === k ? 'bg-gray-900 dark:bg-zinc-100 text-white dark:text-zinc-900' : 'bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-gray-600 dark:text-zinc-400'}`}>
            {nombre} {n}
          </button>
        ))}
        <input value={busqueda} onChange={e => setBusqueda(e.target.value)} placeholder="Buscar cliente, teléfono o destino..."
          className="min-w-[220px] max-w-xs flex-1 rounded-full border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 py-1.5 pl-4 pr-3 text-sm text-gray-700 dark:text-zinc-300 focus:outline-none focus:ring-2 focus:ring-brand-400" />
      </div>

      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      {cargando ? (
        <p className="text-sm text-gray-400 dark:text-zinc-500">Cargando...</p>
      ) : !lista.length ? (
        <p className="py-12 text-center text-sm text-gray-400 dark:text-zinc-500">
          {q ? 'Ningún resultado.' : pestana === 'pendientes' ? 'No hay filtros pendientes.' : 'Todavía no se marcó ninguno como enviado.'}
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {lista.map(f => {
            const pendiente = f.estado === 'pendiente'
            const demorado = pendiente && ahora - new Date(f.created_at) > HORAS_DEMORA * 3600000
            return (
              <article key={f.id} className={`${TARJETA} flex flex-col border-2 p-4 ${pendiente && (f.prioridad || demorado) ? 'border-red-500' : 'border-transparent'}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="min-w-0 break-words text-base font-bold text-gray-900 dark:text-zinc-100">{f.nombre}</p>
                  {f.prioridad && <span className={ETIQUETA_PRIORIDAD}>PRIORIDAD</span>}
                </div>
                <p className={`text-xs ${demorado ? 'font-bold text-red-600 dark:text-red-400' : 'text-gray-500 dark:text-zinc-400'}`}>
                  {pendiente
                    ? `Esperando ${hace(f.created_at, ahora)}${f.creado_por ? ` · lo cargó ${f.creado_por}` : ''}`
                    : `Enviada ${f.enviada_at ? fechaHora(f.enviada_at) : ''}${f.enviada_por ? ` · ${f.enviada_por}` : ''}`}
                </p>
                <p className="mt-3 text-sm text-gray-700 dark:text-zinc-300">{f.telefono}</p>
                <p className="mt-2 flex-1 whitespace-pre-wrap break-words text-sm text-gray-700 dark:text-zinc-300">{f.texto}</p>
                <div className="mt-4 flex flex-col gap-2">
                  {pendiente && puedeGenerar && f.whatsapp && (
                    <button type="button" onClick={() => navigate(urlPropuestaDeFiltro(f))} className={`${BOTON} bg-sky-500 text-white hover:bg-sky-600`}>Crear propuesta</button>
                  )}
                  <button type="button" onClick={() => copiar(f)} className={BOTON_BORDE}>{copiado === f.id ? 'Copiado' : 'Copiar'}</button>
                  {pendiente ? (
                    <button type="button" disabled={ocupado === f.id} onClick={() => marcar(f, 'enviada')} className={`${BOTON} bg-emerald-700 text-white hover:bg-emerald-800`}>Marcar propuesta enviada</button>
                  ) : (
                    <button type="button" disabled={ocupado === f.id} onClick={() => marcar(f, 'pendiente')} className={BOTON_BORDE}>Volver a pendiente</button>
                  )}
                  <button type="button" disabled={ocupado === f.id} onClick={() => borrar(f)} className="self-end text-xs text-gray-400 hover:text-red-600 dark:text-zinc-500 dark:hover:text-red-400">Borrar</button>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
