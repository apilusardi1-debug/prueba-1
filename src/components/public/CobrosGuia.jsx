// "Cobranças" del link personal del guía (/guia/:token): por cada pasajero con saldo de las operaciones
// cerradas de hoy y los 2 días anteriores, el guía marca "Cobrei" (Pix o dinheiro) y el valor. Eso queda
// como cobro DECLARADO: no toca Finanzas ni el saldo hasta que la agencia lo confirma contra el comprobante.
// Todo en portugués, como el resto de esa paginita. Va por la función panel-cobros-guia (la valida el token).
import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabase.js'
import { formatMonto } from '../../lib/reservasPlanilla.js'

const METODO = { pix: 'Pix', efectivo: 'Dinheiro' }
const ESTADO = {
  declarado: { texto: 'Aguardando confirmação', clase: 'bg-amber-950/40 text-amber-400' },
  confirmado: { texto: 'Confirmado', clase: 'bg-emerald-950/50 text-emerald-400' },
  rechazado: { texto: 'Recusado, fale com a DreamTours', clase: 'bg-red-950/40 text-red-400' },
}

function formatoFecha(iso) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
}

async function llamar(body) {
  const { data, error } = await supabase.functions.invoke('panel-cobros-guia', { body })
  if (error) {
    // Los errores 4xx traen el mensaje en el cuerpo de la respuesta
    try { const j = await error.context?.json?.(); if (j?.error) return { ok: false, error: j.error } } catch { /* sin cuerpo */ }
    return { ok: false, error: 'Sem conexão. Tente de novo.' }
  }
  return data
}

function FilaCobro({ reserva, token, onCambio }) {
  const [abierto, setAbierto] = useState(false)
  const [metodo, setMetodo] = useState('pix')
  const [monto, setMonto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const puedeDeclarar = reserva.por_declarar != null && reserva.por_declarar > 0

  function abrir() {
    setMonto(String(reserva.por_declarar ?? ''))
    setError('')
    setAbierto(true)
  }

  async function confirmar() {
    const valor = Number(String(monto).replace(',', '.'))
    if (!Number.isFinite(valor) || valor <= 0) { setError('Digite um valor válido.'); return }
    if (valor > reserva.por_declarar + 0.005) { setError(`O valor não pode passar de ${formatMonto(reserva.por_declarar, reserva.moneda)}.`); return }
    setEnviando(true)
    const r = await llamar({ accion: 'declarar', token, reserva_id: reserva.id, monto: valor, metodo })
    setEnviando(false)
    if (!r.ok) { setError(r.error || 'Não foi possível registrar.'); return }
    setAbierto(false)
    onCambio()
  }

  async function deshacer(cobroId) {
    setEnviando(true)
    const r = await llamar({ accion: 'anular', token, cobro_id: cobroId })
    setEnviando(false)
    if (!r.ok) setError(r.error || 'Não foi possível desfazer.')
    onCambio()
  }

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-zinc-100">{reserva.cliente}</p>
          <p className="text-xs text-zinc-500">
            {reserva.personas} {reserva.personas === 1 ? 'pessoa' : 'pessoas'} · saldo {reserva.saldo == null ? 'a confirmar' : formatMonto(reserva.saldo, reserva.moneda)}
          </p>
        </div>
        {puedeDeclarar && !abierto && (
          <button onClick={abrir} className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500">
            Cobrei
          </button>
        )}
      </div>

      {reserva.cobros.map((c) => {
        const e = ESTADO[c.estado] || ESTADO.declarado
        return (
          <div key={c.id} className="mt-2 flex items-center justify-between gap-2 text-xs">
            <span className="text-zinc-400">{formatMonto(c.monto, c.moneda)} · {METODO[c.metodo]}</span>
            <span className="flex items-center gap-2">
              <span className={`rounded-full px-2 py-0.5 font-semibold ${e.clase}`}>{e.texto}</span>
              {c.estado === 'declarado' && (
                <button onClick={() => deshacer(c.id)} disabled={enviando} className="text-zinc-500 underline disabled:opacity-50">desfazer</button>
              )}
            </span>
          </div>
        )
      })}

      {abierto && (
        <div className="mt-3 space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(METODO).map(([k, v]) => (
              <button key={k} onClick={() => setMetodo(k)}
                className={`rounded-lg border py-2 text-sm font-semibold ${metodo === k ? 'border-emerald-500 bg-emerald-950/40 text-emerald-300' : 'border-zinc-700 text-zinc-400'}`}>
                {v}
              </button>
            ))}
          </div>
          <label className="block">
            <span className="mb-1 block text-xs text-zinc-500">Valor cobrado ({reserva.moneda === 'USD' ? 'US$' : 'R$'})</span>
            <input value={monto} onChange={(e) => { setMonto(e.target.value); setError('') }} inputMode="decimal"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-600" />
          </label>
          {error && <p className="text-xs text-red-400">{error}</p>}
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setAbierto(false)} className="rounded-lg border border-zinc-700 py-2 text-sm text-zinc-400">Cancelar</button>
            <button onClick={confirmar} disabled={enviando} className="rounded-lg bg-emerald-600 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50">
              {enviando ? 'Registrando...' : 'Confirmar'}
            </button>
          </div>
        </div>
      )}
      {!abierto && error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </div>
  )
}

export default function CobrosGuia({ token }) {
  const [operaciones, setOperaciones] = useState(null) // null = cargando

  const cargar = useCallback(async () => {
    const r = await llamar({ accion: 'listar', token })
    setOperaciones(r.ok ? r.operaciones : [])
  }, [token])

  useEffect(() => { cargar() }, [cargar])

  const conAlgo = (operaciones || []).filter((o) => o.reservas.length)
  if (!conAlgo.length) return null // sin saldos que cobrar no se muestra nada

  return (
    <div className="space-y-3">
      <p className="px-1 text-xs font-semibold uppercase tracking-wide text-zinc-500">Cobranças</p>
      {conAlgo.map((op) => (
        <div key={op.id} className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
          <p className="font-semibold text-zinc-100">{op.paseo}</p>
          <p className="mb-3 text-xs capitalize text-zinc-500">{formatoFecha(op.fecha)}</p>
          <div className="space-y-2">
            {op.reservas.map((r) => <FilaCobro key={r.id} reserva={r} token={token} onCambio={cargar} />)}
          </div>
        </div>
      ))}
      <p className="px-1 text-[11px] text-zinc-600">Depois de receber, toque em "Cobrei". A DreamTours confere o comprovante e confirma.</p>
    </div>
  )
}
