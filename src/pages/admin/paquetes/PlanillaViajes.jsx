import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { viajesPaquetesApi, leadsApi, clientesApi } from '../../../lib/supabase.js'
import FichaPersona from '../../../components/ficha/FichaPersona.jsx'
import ModalViaje from '../../../components/admin/ModalViaje.jsx'
import { rutaChatCrm } from '../../../lib/chatCrm.js'
import { confirmar } from '../../../components/ui/Avisos.jsx'
import { IcGrande } from '../../../components/admin/dashboard/Ic.jsx'
import { formatMonto, fechaCorta, claveTexto } from '../../../lib/reservasPlanilla.js'

// Viajes de paquetes con las mismas columnas que la planilla de Excel del equipo de
// paquetes ("PLANILLA VIAJES"), para que carguen acá en vez de en el Excel. Las dos
// pestañas del Excel (VIAJES y YA SE FUERON) son acá dos vistas de la misma lista: un
// viaje "ya se fue" cuando pasó su fecha de regreso. Columnas: migración
// 20261015100000_viajes_paquetes_planilla.sql. Cada viaje se une solo a su lead y cliente
// por el teléfono, y su saldo, hospedaje y vuelos quedan en la ficha (ver
// 20261015120000_viajes_paquetes_vinculos.sql): el nombre abre esa ficha.

const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Recife' })
const yaSeFue = (v) => (v.fecha_regreso || v.fecha_llegada || '9999') < hoy()

// Número de un contacto escrito a mano ("+54 9 11 6978-5885"); con más de un número
// ("Carolina: +54… | Julieta: +34…") o sin número, null
function numeroContacto(t) {
  const partes = String(t || '').split(/[|/]/)
  if (partes.length !== 1) return null
  const n = String(t).replace(/\D/g, '')
  return n.length >= 10 && n.length <= 15 ? n : null
}

export default function PlanillaViajes() {
  const [viajes, setViajes] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorCarga, setErrorCarga] = useState(null)
  const [vista, setVista] = useState('proximos') // 'proximos' | 'pasados'
  const [busqueda, setBusqueda] = useState('')
  const [soloSaldo, setSoloSaldo] = useState(false)
  const [editando, setEditando] = useState(null) // null | 'nuevo' | viaje
  const [ficha, setFicha] = useState(null) // { lead } | { cliente }
  const navigate = useNavigate()

  // El contacto abre el chat del cliente en el CRM (no WhatsApp)
  async function abrirChat(v) {
    const ruta = await rutaChatCrm({ leadId: v.lead_id, clienteId: v.cliente_id, telefono: numeroContacto(v.cliente_contacto) })
    if (ruta) navigate(ruta)
  }

  function cargar() {
    return viajesPaquetesApi.getAll().then(({ data, error }) => {
      if (error) setErrorCarga(error.message)
      setViajes(data || [])
      setLoading(false)
    })
  }
  useEffect(() => { cargar() }, [])

  async function abrirFicha(v) {
    if (v.lead_id) {
      const { data } = await leadsApi.getById(v.lead_id)
      if (data) return setFicha({ lead: data })
    }
    if (v.cliente_id) {
      const { data } = await clientesApi.getById(v.cliente_id)
      if (data) setFicha({ cliente: data })
    }
  }

  const filtrados = useMemo(() => {
    const q = claveTexto(busqueda)
    const lista = viajes.filter(v => (vista === 'pasados') === yaSeFue(v))
      .filter(v => !soloSaldo || Number(v.saldo) > 0)
      .filter(v => !q || [v.cliente_nombre, v.hospedaje, v.cliente_contacto, v.observaciones, v.llave_pix]
        .some(x => claveTexto(x).includes(q)))
    // Próximos: el que llega antes, primero. Ya se fueron: el más reciente, primero.
    return vista === 'pasados' ? lista.reverse() : lista
  }, [viajes, vista, busqueda, soloSaldo])

  const cantidades = useMemo(() => ({
    proximos: viajes.filter(v => !yaSeFue(v)).length,
    pasados: viajes.filter(yaSeFue).length,
  }), [viajes])

  const enCurso = filtrados.filter(v => v.fecha_llegada && v.fecha_llegada <= hoy() && !yaSeFue(v)).length
  const saldoPendiente = filtrados.reduce((a, v) => a + (Number(v.saldo) > 0 ? Number(v.saldo) : 0), 0)

  async function guardar(datos) {
    const { error } = editando === 'nuevo'
      ? await viajesPaquetesApi.create(datos)
      : await viajesPaquetesApi.update(editando.id, datos)
    if (error) return error.message
    // Se relee todo: al guardar, la base lo une a su ficha por el teléfono
    await cargar()
    setEditando(null)
    return null
  }

  async function marcarCobrado(v) {
    const { error } = await viajesPaquetesApi.update(v.id, { saldo: 0 })
    if (!error) setViajes(prev => prev.map(x => x.id === v.id ? { ...x, saldo: 0 } : x))
  }

  async function eliminar(v) {
    if (!await confirmar(`¿Eliminar el viaje de ${v.cliente_nombre}?`)) return
    const { error } = await viajesPaquetesApi.delete(v.id)
    if (!error) setViajes(prev => prev.filter(x => x.id !== v.id))
  }

  if (loading) return <div className="p-8 text-gray-400 dark:text-zinc-500">Cargando viajes...</div>

  const th = 'px-3 py-2.5 text-left font-semibold whitespace-nowrap'
  const td = 'px-3 py-2 align-top'

  return (
    <div className="p-4 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-zinc-100">Planilla de viajes</h1>
          <p className="text-gray-400 dark:text-zinc-500 text-sm">Paquetes · {viajes.length} viajes en total</p>
        </div>
        <button onClick={() => setEditando('nuevo')}
          className="flex items-center gap-2 text-sm font-semibold text-white dark:text-zinc-900 bg-brand-600 dark:bg-zinc-100 rounded-xl px-4 py-2 hover:bg-brand-700 dark:hover:bg-zinc-200 transition-colors shadow-sm">
          <span className="text-base leading-none">+</span> Nuevo viaje
        </button>
      </div>

      {errorCarga && <p className="mb-4 text-sm text-red-600 bg-red-50 dark:bg-red-950/40 dark:text-red-400 rounded-xl px-4 py-3">No se pudieron cargar los viajes: {errorCarga}</p>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        {[
          { label: 'Viajes', value: filtrados.length },
          { label: 'Pasajeros', value: filtrados.reduce((a, v) => a + (v.personas || 0), 0) },
          ...(vista === 'proximos' ? [{ label: 'De viaje ahora', value: enCurso }] : []),
          { label: 'Saldo a cobrar', value: formatMonto(saldoPendiente) },
        ].map(({ label, value }) => (
          <div key={label} className="bg-white dark:bg-zinc-900 rounded-2xl p-3.5 border border-gray-100 dark:border-zinc-800 shadow-sm">
            <p className="text-[11px] text-gray-400 dark:text-zinc-500 mb-1">{label}</p>
            <p className="text-base font-bold text-gray-900 dark:text-zinc-100 leading-tight">{value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-4">
        {[['proximos', 'Viajes'], ['pasados', 'Ya se fueron']].map(([k, label]) => (
          <button key={k} onClick={() => setVista(k)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${vista === k ? 'bg-gray-900 dark:bg-zinc-100 text-white dark:text-zinc-900' : 'bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-gray-600 dark:text-zinc-400'}`}>
            {label} <span className="opacity-60">{cantidades[k]}</span>
          </button>
        ))}
        <input value={busqueda} onChange={e => setBusqueda(e.target.value)} placeholder="Buscar cliente, hospedaje, teléfono…"
          className="ml-auto border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 dark:text-zinc-100 rounded-lg px-3 py-1.5 text-sm w-full sm:w-64 focus:outline-none focus:ring-2 focus:ring-brand-400" />
        <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-zinc-300">
          <input type="checkbox" checked={soloSaldo} onChange={e => setSoloSaldo(e.target.checked)}
            className="rounded border-gray-300 dark:border-zinc-600 text-brand-600 focus:ring-brand-400" />
          Con saldo
        </label>
      </div>

      {filtrados.length === 0 ? (
        <div className="text-center py-20 text-gray-400 dark:text-zinc-500">
          <IcGrande n="file" />
          <p>No hay viajes{(busqueda || soloSaldo) ? ' con estos filtros' : ''}.</p>
        </div>
      ) : (
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-sm overflow-auto max-h-[70vh]">
          <table className="w-full text-xs">
            <thead className="bg-gray-50 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 uppercase tracking-wider text-[10px] sticky top-0 z-10">
              <tr>
                <th className={th}>Hora llegada</th>
                <th className={th}>Fecha de viaje</th>
                <th className={th}>Cliente</th>
                <th className={th}>Cant.</th>
                <th className={th}>Hospedaje</th>
                <th className={th}>Fecha regreso</th>
                <th className={th}>Hora regreso</th>
                <th className={th}>Saldo</th>
                <th className={th}>Llave PIX</th>
                <th className={th}>Observaciones</th>
                <th className={th}>Contacto hospedaje</th>
                <th className={th}>Detalles y servicios</th>
                <th className={th}>Contacto cliente</th>
                <th className={th}>Info extra</th>
                <th className={th}></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-zinc-800 text-gray-700 dark:text-zinc-300">
              {filtrados.map(v => {
                const saldo = Number(v.saldo)
                const conChat = !!(v.lead_id || v.cliente_id || numeroContacto(v.cliente_contacto))
                const enViaje = v.fecha_llegada && v.fecha_llegada <= hoy() && !yaSeFue(v)
                return (
                  <tr key={v.id} onDoubleClick={() => setEditando(v)} className="hover:bg-gray-50 dark:hover:bg-zinc-800/50">
                    <td className={td + ' whitespace-nowrap'}>{v.hora_llegada || '—'}</td>
                    <td className={td + ' whitespace-nowrap font-medium'}>
                      {fechaCorta(v.fecha_llegada)}
                      {enViaje && <span className="ml-1.5 inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-400">De viaje</span>}
                    </td>
                    <td className={td + ' font-medium text-gray-900 dark:text-zinc-100 min-w-[140px]'}>
                      {v.lead_id || v.cliente_id
                        ? <button onClick={() => abrirFicha(v)} title="Abrir la ficha del cliente" className="text-left font-medium hover:underline">{v.cliente_nombre}</button>
                        : <>{v.cliente_nombre} <span title="No hay ningún lead ni cliente con este teléfono" className="ml-1 inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-500 dark:bg-zinc-800 dark:text-zinc-400 whitespace-nowrap">Sin ficha</span></>}
                    </td>
                    <td className={td + ' text-center'}>{v.personas ?? '—'}</td>
                    <td className={td + ' min-w-[180px] max-w-[280px]'}>{v.hospedaje || '—'}</td>
                    <td className={td + ' whitespace-nowrap'}>{fechaCorta(v.fecha_regreso)}</td>
                    <td className={td + ' whitespace-nowrap'}>{v.hora_regreso || '—'}</td>
                    <td className={td + ' whitespace-nowrap'}>
                      {v.saldo == null ? '—' : (
                        <div className="flex items-center gap-1.5">
                          <span className={`font-medium ${saldo > 0 ? 'text-red-500 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>{formatMonto(saldo, v.moneda)}</span>
                          {saldo > 0 && (
                            <button onClick={() => marcarCobrado(v)} title="El cliente pagó el saldo"
                              className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full border border-green-300 text-green-700 hover:bg-green-50 dark:border-green-800 dark:text-green-400 dark:hover:bg-green-950/40">
                              Cobrado
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                    <td className={td + ' min-w-[160px] max-w-[240px] text-gray-500 dark:text-zinc-400'}>{v.llave_pix || '—'}</td>
                    <td className={td + ' min-w-[200px] max-w-[320px] text-gray-500 dark:text-zinc-400'}><p className="line-clamp-3" title={v.observaciones || ''}>{v.observaciones || '—'}</p></td>
                    <td className={td + ' min-w-[120px]'}>{v.contacto_hospedaje || '—'}</td>
                    <td className={td + ' min-w-[160px] max-w-[240px]'}>
                      {v.detalles_url
                        ? <a href={v.detalles_url} target="_blank" rel="noopener noreferrer" className="text-brand-600 dark:text-brand-400 hover:underline">{/^https?:/.test(v.detalles_texto || '') || !v.detalles_texto ? 'Ver detalles' : v.detalles_texto}</a>
                        : (v.detalles_texto || '—')}
                    </td>
                    <td className={td + ' whitespace-nowrap'}>
                      {conChat && v.cliente_contacto
                        ? <button onClick={() => abrirChat(v)} title="Abrir el chat en el CRM" className="text-left text-green-600 dark:text-green-400 hover:underline">{v.cliente_contacto}</button>
                        : (v.cliente_contacto || '—')}
                    </td>
                    <td className={td + ' min-w-[100px]'}>{v.info_extra || '—'}</td>
                    <td className={td + ' whitespace-nowrap'}>
                      <button onClick={() => setEditando(v)} className="text-brand-600 dark:text-brand-400 hover:underline font-medium mr-3">Editar</button>
                      <button onClick={() => eliminar(v)} title="Eliminar" className="text-gray-300 dark:text-zinc-600 hover:text-red-500">✕</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {ficha && (
        <FichaPersona {...ficha} onCerrar={() => { setFicha(null); cargar() }} />
      )}

      {editando && (
        <ModalViaje viaje={editando === 'nuevo' ? null : editando} onGuardar={guardar} onCerrar={() => setEditando(null)} />
      )}
    </div>
  )
}
