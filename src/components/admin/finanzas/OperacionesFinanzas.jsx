import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { operacionesApi, guiasApi, cobrosGuiaApi } from '../../../lib/supabase.js'
import { nombrePaseo, formatMonto, fechaCorta } from '../../../lib/reservasPlanilla.js'
import { operacionesDelPeriodo, totalPorMoneda, textoPorMoneda } from '../../../lib/finanzasPlanillas.js'

// Operaciones del período (cada paseo de cada día) con lo que se vendió, lo ya cobrado, lo que falta cobrar,
// lo que declararon los guías y está esperando confirmación, y lo que cuesta operarla. Cada moneda va por separado.

const CARD = 'bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-sm'
const ESTADO = {
  cobrado: { texto: 'Todo cobrado', clase: 'bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-400' },
  por_confirmar: { texto: 'Cobro por confirmar', clase: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400' },
  falta_cobrar: { texto: 'Falta cobrar', clase: 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400' },
}
const texto = (mapa) => textoPorMoneda(mapa, formatMonto)

function Dato({ etiqueta, valor, clase = 'text-gray-900 dark:text-zinc-100' }) {
  return (
    <div>
      <p className="text-[11px] text-gray-400 dark:text-zinc-500">{etiqueta}</p>
      <p className={`text-sm font-bold leading-tight ${clase}`}>{valor}</p>
    </div>
  )
}

export default function OperacionesFinanzas({ reservas, movimientos, costos = [], desde, hasta }) {
  const [operaciones, setOperaciones] = useState([])
  const [guias, setGuias] = useState([])
  const [cobrosGuia, setCobrosGuia] = useState([])
  const [cargando, setCargando] = useState(true)
  const [soloPendientes, setSoloPendientes] = useState(false)

  useEffect(() => {
    let vivo = true
    async function cargar() {
      const [ops, gui, cob] = await Promise.all([operacionesApi.getDesde(desde), guiasApi.getAll(), cobrosGuiaApi.todos()])
      if (!vivo) return
      setOperaciones(ops?.data || [])
      setGuias(gui?.data || [])
      setCobrosGuia(cob?.data || [])
      setCargando(false)
    }
    cargar()
    const t = setInterval(cargar, 60000)
    return () => { vivo = false; clearInterval(t) }
  }, [desde])

  const filas = useMemo(
    () => operacionesDelPeriodo({ reservas, movimientos, cobrosGuia, operaciones, guias, costos, desde, hasta, nombrePaseo }),
    [reservas, movimientos, cobrosGuia, operaciones, guias, costos, desde, hasta],
  )
  const visibles = soloPendientes ? filas.filter((f) => f.estado !== 'cobrado') : filas

  if (cargando) return <div className="text-center py-12 text-gray-400 dark:text-zinc-600">Cargando...</div>

  return (
    <div className="space-y-4">
      <div className={`${CARD} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <p className="text-sm font-semibold text-gray-700 dark:text-zinc-300">Operaciones del período</p>
            <p className="text-xs text-gray-400 dark:text-zinc-500">{filas.length} operaciones · reservas confirmadas o completadas, sin las canceladas</p>
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-zinc-400 cursor-pointer">
            <input type="checkbox" checked={soloPendientes} onChange={(e) => setSoloPendientes(e.target.checked)} />
            Solo con saldo sin cobrar
          </label>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Dato etiqueta="Cobrado" valor={texto(totalPorMoneda(filas, 'cobrado'))} clase="text-green-700 dark:text-green-400" />
          <Dato etiqueta="Por confirmar (declarado por guías)" valor={texto(totalPorMoneda(filas, 'declarado'))} clase="text-amber-700 dark:text-amber-400" />
          <Dato etiqueta="Falta cobrar" valor={texto(totalPorMoneda(filas, 'porCobrar'))} clase="text-red-700 dark:text-red-400" />
          <Dato etiqueta="Costo de operar" valor={texto(totalPorMoneda(filas, 'costo'))} />
        </div>
      </div>

      {visibles.length === 0 && (
        <div className={`${CARD} p-8 text-center text-sm text-gray-400 dark:text-zinc-500`}>No hay operaciones para mostrar en este período.</div>
      )}

      {visibles.map((f) => {
        const e = ESTADO[f.estado]
        return (
          <details key={f.clave} className={CARD}>
            <summary className="cursor-pointer list-none p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-gray-900 dark:text-zinc-100 truncate">{f.paseo}</p>
                  <p className="text-xs text-gray-400 dark:text-zinc-500">
                    {fechaCorta(f.fecha)} · {f.pax} {f.pax === 1 ? 'persona' : 'personas'} · {f.reservas.length} {f.reservas.length === 1 ? 'reserva' : 'reservas'}
                    {f.guia ? ` · Guía ${f.guia}` : ''}{f.cerrada ? ' · operación cerrada' : ''}
                  </p>
                </div>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${e.clase}`}>{e.texto}</span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <Dato etiqueta="Vendido" valor={texto(f.vendido)} />
                <Dato etiqueta="Cobrado" valor={texto(f.cobrado)} clase="text-green-700 dark:text-green-400" />
                <Dato etiqueta="Por confirmar" valor={texto(f.declarado)} clase="text-amber-700 dark:text-amber-400" />
                <Dato etiqueta="Falta cobrar" valor={texto(f.porCobrar)} clase="text-red-700 dark:text-red-400" />
                <Dato etiqueta="A pagar (costo / comisión chofer)" valor={`${texto(f.costo)} / ${texto(f.comisionPendiente)}`} />
              </div>
            </summary>
            <div className="border-t border-gray-100 dark:border-zinc-800 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-gray-400 dark:text-zinc-500 uppercase tracking-wide">
                    <th className="px-4 py-2">Cliente</th><th className="px-3 py-2">Pers.</th><th className="px-3 py-2">Saldo</th><th className="px-3 py-2">Cobrado</th><th className="px-3 py-2">Declarado por guía</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-zinc-800">
                  {f.reservas.map(({ r, saldo, cobrado, declarados }) => (
                    <tr key={r.id}>
                      <td className="px-4 py-2 text-gray-800 dark:text-zinc-200">{r.cliente_nombre}</td>
                      <td className="px-3 py-2 text-gray-500 dark:text-zinc-400">{r.personas}</td>
                      <td className="px-3 py-2">{saldo > 0 ? formatMonto(saldo, r.moneda) : '—'}</td>
                      <td className="px-3 py-2 text-green-700 dark:text-green-400">{Object.keys(cobrado).length ? texto(cobrado) : '—'}</td>
                      <td className="px-3 py-2 text-amber-700 dark:text-amber-400">
                        {declarados.length ? declarados.map((c) => `${formatMonto(c.monto, c.moneda)} (${c.metodo === 'pix' ? 'Pix' : 'efectivo'})`).join(', ') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="px-4 py-3 text-xs text-gray-400 dark:text-zinc-500">
                Para confirmar un cobro del guía o registrar uno a mano, entrá a <Link to="/admin/reservas" className="underline">Reservas</Link>.
              </div>
            </div>
          </details>
        )
      })}
    </div>
  )
}
