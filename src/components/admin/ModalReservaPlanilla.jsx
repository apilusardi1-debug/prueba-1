import { useState, useEffect, useRef } from 'react'
import { supabase } from '../../lib/supabase.js'
import { claveTexto } from '../../lib/reservasPlanilla.js'
import { hora24, necesitaHoraPropia, tipoHorario, horaDeReserva } from '../../lib/horarios.js'
import { cargarHorariosCatamaran } from '../../lib/horariosCatamaran.js'
import { ESTADO_INICIAL, opcionesEstado } from '../../lib/estadosReserva.js'

// Alta y edición de una reserva con los mismos campos que la planilla de Excel del
// equipo de paseos. Paseo, chofer y vendedor se escriben libre, pero el campo sugiere
// los nombres ya usados para que no aparezcan "Fran" y "francisco" como dos personas.

const hoy = () => new Date().toISOString().slice(0, 10)

const VACIA = {
  fecha_venta: '', cliente_nombre: '', cliente_whatsapp: '', personas: 1,
  adultos: '', menores: '', bebes: '', edades_menores: '',
  paseo: '', fecha: '', hora_recogida: '', sin_traslado: false,
  total: '', sena: '', saldo_cliente: '', moneda: 'BRL',
  chofer_texto: '', comision_chofer: '', hospedaje: '', vendedor_texto: '',
  notas: '', estado: ESTADO_INICIAL,
}

// Valores por defecto de una reserva nueva: hora de recogida, valor por persona y seña por persona (R$)
const DEFECTOS = {
  [claveTexto('Isla de Santo Aleixo')]: { hora: '08:00', valor: 170, sena: 20 },
  [claveTexto('Praia dos Carneiros')]: { hora: '07:30', valor: 180, sena: 20 },
}

const ESTADOS = { pendiente: 'Pendiente', confirmada: 'Confirmada', completada: 'Completada', cancelada: 'Cancelada' }

const INPUT = 'w-full border border-gray-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400'
const LABEL = 'block text-xs font-medium text-gray-600 dark:text-zinc-400 mb-1'

const aTexto = (v) => (v == null ? '' : String(v))
const aNumero = (v) => (String(v).trim() === '' ? null : Number(String(v).replace(',', '.')))

export default function ModalReservaPlanilla({ reserva, excursiones, sugerencias, onGuardar, onCerrar }) {
  const [form, setForm] = useState(() => reserva ? {
    ...VACIA,
    ...Object.fromEntries(Object.keys(VACIA).map(k => [k, typeof VACIA[k] === 'boolean' ? !!reserva[k] : aTexto(reserva[k])])),
    paseo: reserva.paseo || reserva.excursiones?.nombre || '',
    moneda: reserva.moneda || 'BRL',
    estado: reserva.estado || ESTADO_INICIAL,
  } : { ...VACIA, fecha_venta: hoy() })
  // El saldo se calcula solo (venta − seña) hasta que alguien lo escribe a mano
  const [saldoManual, setSaldoManual] = useState(!!reserva && reserva.saldo_cliente != null)
  // La cantidad se completa sola con adultos + menores hasta que alguien la escribe a mano
  const [cantidadManual, setCantidadManual] = useState(() => {
    if (!reserva) return false
    const suma = (Number(reserva.adultos) || 0) + (Number(reserva.menores) || 0)
    return suma === 0 || Number(reserva.personas) !== suma
  })
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  // Hospedajes del catálogo para autocompletar; si el hotel no está, se escribe a mano igual
  const [hospedajes, setHospedajes] = useState([])
  // La hora de Maragogi sale de la tabla del catamarán: se vuelve a dibujar cuando llega
  const [, setTablaCatamaran] = useState(0)
  useEffect(() => { cargarHorariosCatamaran().then(() => setTablaCatamaran(n => n + 1)) }, [])
  useEffect(() => {
    let vivo = true
    ;(async () => {
      try {
        const { data } = await supabase?.from('hospedajes').select('nombre').eq('activa', true).order('nombre') || {}
        if (vivo && data) setHospedajes([...new Set(data.map(h => (h.nombre || '').trim()).filter(Boolean))])
      } catch { /* sin catálogo: el campo sigue siendo texto libre */ }
    })()
    return () => { vivo = false }
  }, [])

  // Lo que se completa solo en una reserva nueva de los paseos principales (2026-12-02). Valor y seña
  // son por persona y se multiplican por la cantidad. Lo que la persona escribe o cambia a mano no se pisa.
  const tocados = useRef(new Set())
  const conDefecto = useRef(false)

  function set(k, v) {
    if (['total', 'sena', 'hora_recogida'].includes(k)) tocados.current.add(k)
    setForm(p => {
      const n = { ...p, [k]: v }
      if (!cantidadManual && (k === 'adultos' || k === 'menores')) {
        const suma = (parseInt(n.adultos, 10) || 0) + (parseInt(n.menores, 10) || 0)
        if (suma > 0) n.personas = String(suma)
      }
      if (!reserva && (k === 'paseo' || k === 'personas' || k === 'adultos' || k === 'menores')) {
        const d = DEFECTOS[claveTexto(n.paseo)]
        const cant = Math.max(parseInt(n.personas, 10) || 1, 1)
        if (d) {
          if (!tocados.current.has('hora_recogida')) n.hora_recogida = d.hora
          if (!tocados.current.has('total')) n.total = String(d.valor * cant)
          if (!tocados.current.has('sena')) n.sena = String(d.sena * cant)
          conDefecto.current = true
        } else if (conDefecto.current && k === 'paseo') {
          // Cambió a un paseo sin valores predefinidos: se limpia lo que se había completado solo
          if (!tocados.current.has('hora_recogida')) n.hora_recogida = ''
          if (!tocados.current.has('total')) n.total = ''
          if (!tocados.current.has('sena')) n.sena = ''
          conDefecto.current = false
        }
      }
      if (!saldoManual && ['total', 'sena', 'paseo', 'personas', 'adultos', 'menores'].includes(k)) {
        const t = aNumero(n.total), s = aNumero(n.sena)
        n.saldo_cliente = t == null ? '' : String(Math.max(t - (s || 0), 0))
      }
      return n
    })
    setError('')
  }

  async function guardar(e) {
    e.preventDefault()
    const falta = !form.cliente_nombre.trim() ? 'Falta el nombre del cliente.'
      : !form.paseo.trim() ? 'Falta el paseo.'
      : !form.fecha ? 'Falta la fecha del paseo.'
      : !(Number(form.personas) > 0) ? 'La cantidad tiene que ser al menos 1.'
      : [form.total, form.sena, form.saldo_cliente, form.comision_chofer].some(v => String(v).trim() && Number.isNaN(aNumero(v))) ? 'Revisá los montos: solo números.'
      : null
    if (falta) { setError(falta); return }

    // Si el paseo es uno del catálogo, queda vinculado (Agenda, costos operativos)
    const exc = excursiones.find(x => claveTexto(x.nombre) === claveTexto(form.paseo))
    // Composición del grupo: solo se manda lo que tiene valor (o lo que la reserva ya tenía), así guardar
    // no falla en una base que todavía no tiene las columnas (migración 20261209100000)
    const entero = (v) => (String(v).trim() === '' ? null : parseInt(v, 10))
    const grupo = {}
    for (const k of ['adultos', 'menores', 'bebes']) {
      if (String(form[k]).trim() !== '' || reserva?.[k] != null) grupo[k] = entero(form[k])
    }
    if (form.edades_menores.trim() || reserva?.edades_menores) grupo.edades_menores = form.edades_menores.trim() || null
    const datos = {
      ...grupo,
      fecha_venta: form.fecha_venta || null,
      cliente_nombre: form.cliente_nombre.trim(),
      cliente_whatsapp: form.cliente_whatsapp.replace(/\D/g, '') || null,
      personas: parseInt(form.personas, 10),
      paseo: exc ? exc.nombre : form.paseo.trim(),
      excursion_id: exc?.id || null,
      fecha: form.fecha,
      // Solo se manda si hay hora (o si la reserva ya tenía una y se la sacó): así guardar no falla
      // en una base que todavía no tiene la columna (migración 20261102100000)
      ...((form.hora_recogida || reserva?.hora_recogida) ? { hora_recogida: form.hora_recogida || null } : {}),
      sin_traslado: form.sin_traslado,
      total: aNumero(form.total) ?? 0,
      sena: aNumero(form.sena),
      saldo_cliente: aNumero(form.saldo_cliente),
      moneda: form.moneda,
      chofer_texto: form.chofer_texto.trim() || null,
      comision_chofer: aNumero(form.comision_chofer),
      hospedaje: form.hospedaje.trim() || null,
      vendedor_texto: form.vendedor_texto.trim() || null,
      notas: form.notas.trim() || null,
      estado: form.estado,
    }
    setGuardando(true)
    try {
      await onGuardar(datos)
    } catch (err) {
      setError('No se pudo guardar: ' + (err?.message || 'intentá de nuevo'))
      setGuardando(false)
    }
  }

  // Traslados y paseos de horario variable: la hora de recogida se carga acá. Si el paseo es fijo, ya
  // sale a su hora y este campo solo sirve para una reserva que sale distinto.
  const paseoElegido = excursiones.find(x => claveTexto(x.nombre) === claveTexto(form.paseo))
  const horaPropia = necesitaHoraPropia(paseoElegido, form.fecha)
  const horaCatamaran = tipoHorario(paseoElegido) === 'catamaran' ? horaDeReserva({ fecha: form.fecha }, paseoElegido) : ''
  const ayudaHora = !form.paseo.trim() ? ''
    : horaCatamaran ? `Según la tabla del catamarán, este día se busca a las ${horaCatamaran}. Completala solo si esta reserva sale a otra hora.`
    : tipoHorario(paseoElegido) === 'catamaran' ? 'Este día no figura en la tabla del catamarán: cargá la hora acá para que salga en la Agenda y en los avisos.'
    : horaPropia ? 'Este paseo no tiene hora fija: cargala acá para que salga en la Agenda y en los avisos.'
    : `Este paseo sale siempre a las ${hora24(paseoElegido?.hora_salida) || '—'}. Completala solo si esta reserva sale a otra hora.`

  const Campo = ({ label, k, type = 'text', lista, ...rest }) => (
    <label className="block">
      <span className={LABEL}>{label}</span>
      <input type={type} value={form[k]} list={lista} onChange={e => set(k, e.target.value)} className={INPUT} {...rest} />
    </label>
  )

  return (
    <div className="fixed inset-0 bg-black/50 z-[70] flex items-center justify-center px-4" onClick={onCerrar}>
      <form onSubmit={guardar} noValidate onClick={e => e.stopPropagation()}
        className="bg-white dark:bg-zinc-900 rounded-2xl shadow-xl dark:shadow-black/40 w-full max-w-2xl max-h-[92vh] flex flex-col">
        <div className="px-6 pt-5 pb-3 flex items-center justify-between">
          <h2 className="font-bold text-lg text-gray-900 dark:text-zinc-100">{reserva ? 'Editar reserva' : 'Nueva reserva'}</h2>
          <button type="button" onClick={onCerrar} className="text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 text-xl leading-none">✕</button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 pb-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {Campo({ label: 'Fecha de venta', k: 'fecha_venta', type: 'date' })}
          {Campo({ label: 'Fecha del paseo *', k: 'fecha', type: 'date' })}
          {Campo({ label: 'Cliente *', k: 'cliente_nombre' })}
          {Campo({ label: 'Contacto (WhatsApp)', k: 'cliente_whatsapp', inputMode: 'tel', placeholder: 'Ej: 5491155555555' })}
          <div className="sm:col-span-2 grid grid-cols-[1fr_96px] gap-3">
            {Campo({ label: 'Paseo *', k: 'paseo', lista: 'sug-paseos', placeholder: 'Ej: Maragogi, Traslado Porto → Aeropuerto Recife' })}
            <label className="block">
              <span className={LABEL}>Cantidad *</span>
              <input type="number" min={1} value={form.personas}
                onChange={e => { setCantidadManual(true); set('personas', e.target.value) }} className={INPUT} />
            </label>
          </div>
          <div className="sm:col-span-2 grid grid-cols-3 gap-3">
            {Campo({ label: 'Adultos', k: 'adultos', type: 'number', min: 0 })}
            {Campo({ label: 'Menores', k: 'menores', type: 'number', min: 0 })}
            {Campo({ label: 'Bebés', k: 'bebes', type: 'number', min: 0 })}
          </div>
          <div className="sm:col-span-2">
            {Campo({ label: 'Edad de cada menor', k: 'edades_menores', placeholder: 'Ej: 5, 9 (los bebés se cuentan aparte)' })}
          </div>
          <label className="sm:col-span-2 block">
            <span className={LABEL}>Hora de recogida</span>
            <input type="time" value={form.hora_recogida} onChange={e => set('hora_recogida', e.target.value)} className={`${INPUT} sm:w-40`} />
            {ayudaHora && <span className="block text-xs text-gray-400 dark:text-zinc-500 mt-1">{ayudaHora}</span>}
          </label>
          <label className="sm:col-span-2 flex items-center gap-2 text-sm text-gray-700 dark:text-zinc-300">
            <input type="checkbox" checked={form.sin_traslado} onChange={e => set('sin_traslado', e.target.checked)}
              className="rounded border-gray-300 dark:border-zinc-600 text-brand-600 focus:ring-brand-400" />
            Sin traslado <span className="text-xs text-gray-400 dark:text-zinc-500">(el cliente va por su cuenta)</span>
          </label>

          <div className="sm:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            {Campo({ label: 'Valor venta', k: 'total', inputMode: 'decimal' })}
            {Campo({ label: 'Seña / com. vendedor', k: 'sena', inputMode: 'decimal' })}
            <label className="block">
              <span className={LABEL}>Saldo cliente</span>
              <input value={form.saldo_cliente} inputMode="decimal"
                onChange={e => { setSaldoManual(true); set('saldo_cliente', e.target.value) }} className={INPUT} />
            </label>
            <label className="block">
              <span className={LABEL}>Moneda</span>
              <select value={form.moneda} onChange={e => set('moneda', e.target.value)} className={INPUT}>
                <option value="BRL">R$</option>
                <option value="USD">US$</option>
              </select>
            </label>
          </div>

          {Campo({ label: 'Chofer del día', k: 'chofer_texto', lista: 'sug-choferes' })}
          {Campo({ label: 'Comisión chofer', k: 'comision_chofer', inputMode: 'decimal' })}
          {Campo({ label: 'Hospedaje', k: 'hospedaje', lista: 'sug-hospedajes', placeholder: 'Elegí uno del catálogo o escribilo' })}
          {Campo({ label: 'Vendedor', k: 'vendedor_texto', lista: 'sug-vendedores' })}
          <label className="block sm:col-span-2">
            <span className={LABEL}>Observaciones</span>
            <textarea rows={2} value={form.notas} onChange={e => set('notas', e.target.value)} className={INPUT} />
          </label>
          <label className="block">
            <span className={LABEL}>Estado</span>
            <select value={form.estado} onChange={e => set('estado', e.target.value)} className={INPUT}>
              {opcionesEstado(reserva?.estado).map(k => <option key={k} value={k}>{ESTADOS[k]}</option>)}
            </select>
          </label>
        </div>

        <datalist id="sug-paseos">{sugerencias.paseos.map(p => <option key={p} value={p} />)}</datalist>
        <datalist id="sug-choferes">{sugerencias.choferes.map(p => <option key={p} value={p} />)}</datalist>
        <datalist id="sug-hospedajes">{hospedajes.map(n => <option key={n} value={n} />)}</datalist>
        <datalist id="sug-vendedores">{sugerencias.vendedores.map(p => <option key={p} value={p} />)}</datalist>

        <div className="px-6 py-4 border-t border-gray-100 dark:border-zinc-800">
          {error && <p className="text-xs text-red-500 dark:text-red-400 bg-red-50 dark:bg-red-950/40 px-3 py-2 rounded-lg mb-3">{error}</p>}
          <div className="flex gap-3">
            <button type="button" onClick={onCerrar} className="flex-1 border border-gray-200 dark:border-zinc-700 text-gray-600 dark:text-zinc-400 py-2.5 rounded-xl text-sm font-medium hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors">
              Cancelar
            </button>
            <button type="submit" disabled={guardando} className="flex-1 bg-brand-600 dark:bg-brand-500 hover:bg-brand-700 dark:hover:bg-brand-600 disabled:opacity-50 text-white py-2.5 rounded-xl text-sm font-semibold transition-colors">
              {guardando ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
