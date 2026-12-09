import { useState } from 'react'

// Alta y edición de un viaje de paquete (los mismos campos que la planilla de Excel del equipo de
// paquetes). Lo usan Paquetes > Planilla y la ficha única. Composición del grupo (adultos, menores,
// bebés y edad de cada menor) y "Sin vuelos": migración 20261209100000_pasajeros_y_sin_vuelos.sql.

const VACIO = {
  hora_llegada: '', fecha_llegada: '', cliente_nombre: '', personas: '', hospedaje: '',
  adultos: '', menores: '', bebes: '', edades_menores: '',
  fecha_regreso: '', hora_regreso: '', saldo: '', moneda: 'BRL', llave_pix: '',
  observaciones: '', contacto_hospedaje: '', detalles_texto: '', detalles_url: '',
  cliente_contacto: '', info_extra: '',
}

const INPUT = 'w-full border border-gray-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400'
const LABEL = 'block text-xs font-medium text-gray-600 dark:text-zinc-400 mb-1'
const aNumero = (v) => (String(v ?? '').trim() === '' ? null : Number(String(v).replace(',', '.')))
const aEntero = (v) => (String(v ?? '').trim() === '' ? null : parseInt(v, 10))

export default function ModalViaje({ viaje, onGuardar, onCerrar }) {
  const [form, setForm] = useState(() => viaje
    ? Object.fromEntries(Object.keys(VACIO).map(k => [k, viaje[k] == null ? VACIO[k] : String(viaje[k])]))
    : { ...VACIO })
  const [sinVuelos, setSinVuelos] = useState(!!viaje?.sin_vuelos)
  // La cantidad se completa sola con adultos + menores hasta que alguien la escribe a mano
  const [cantidadManual, setCantidadManual] = useState(() => {
    if (!viaje?.personas) return false
    return viaje.personas !== (Number(viaje.adultos) || 0) + (Number(viaje.menores) || 0)
  })
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  const set = (k, v) => {
    setForm(p => {
      const n = { ...p, [k]: v }
      if (!cantidadManual && (k === 'adultos' || k === 'menores')) {
        const suma = (aEntero(n.adultos) || 0) + (aEntero(n.menores) || 0)
        n.personas = suma > 0 ? String(suma) : ''
      }
      return n
    })
    setError('')
  }

  async function guardar(e) {
    e.preventDefault()
    const falta = !form.cliente_nombre.trim() ? 'Falta el nombre del cliente.'
      : !form.fecha_llegada ? 'Falta la fecha de viaje.'
      : form.fecha_regreso && form.fecha_regreso < form.fecha_llegada ? 'La fecha de regreso es anterior a la de viaje.'
      : [form.saldo, form.personas, form.adultos, form.menores, form.bebes].some(v => String(v).trim() && Number.isNaN(aNumero(v))) ? 'Revisá la cantidad, los pasajeros y el saldo: solo números.'
      : null
    if (falta) { setError(falta); return }
    const datos = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, String(v).trim() === '' ? null : String(v).trim()]))
    datos.saldo = aNumero(form.saldo)
    datos.personas = aEntero(form.personas)
    datos.adultos = aEntero(form.adultos)
    datos.menores = aEntero(form.menores)
    datos.bebes = aEntero(form.bebes)
    datos.moneda = form.moneda || 'BRL'
    datos.sin_vuelos = sinVuelos
    setGuardando(true)
    const err = await onGuardar(datos)
    setGuardando(false)
    if (err) setError(err)
  }

  const campo = (k, label, props = {}) => (
    <div className={props.ancho ? 'sm:col-span-2' : ''}>
      <label className={LABEL}>{label}</label>
      {props.area
        ? <textarea rows={3} value={form[k]} onChange={e => set(k, e.target.value)} className={INPUT} />
        : <input type={props.type || 'text'} value={form[k]} onChange={e => set(k, e.target.value)} placeholder={props.placeholder} inputMode={props.inputMode} className={INPUT} />}
    </div>
  )

  return (
    <div className="fixed inset-0 bg-black/40 z-[70] flex items-center justify-center p-4" onClick={onCerrar}>
      <form onSubmit={guardar} onClick={e => e.stopPropagation()}
        className="bg-white dark:bg-zinc-900 rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6">
        <h2 className="text-lg font-bold text-gray-900 dark:text-zinc-100 mb-4">{viaje ? 'Editar viaje' : 'Nuevo viaje'}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {campo('cliente_nombre', 'Nombre del cliente', { ancho: true })}
          {campo('fecha_llegada', 'Fecha de viaje', { type: 'date' })}
          {campo('hora_llegada', 'Hora de llegada', { placeholder: '09:55' })}
          {campo('fecha_regreso', 'Fecha de regreso', { type: 'date' })}
          {campo('hora_regreso', 'Hora de regreso', { placeholder: '11:00' })}

          <div className="sm:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {campo('adultos', 'Adultos', { inputMode: 'numeric' })}
            {campo('menores', 'Menores', { inputMode: 'numeric' })}
            {campo('bebes', 'Bebés', { inputMode: 'numeric' })}
            <div>
              <label className={LABEL}>Cantidad total</label>
              <input value={form.personas} inputMode="numeric"
                onChange={e => { setCantidadManual(true); set('personas', e.target.value) }} className={INPUT} />
            </div>
          </div>
          {campo('edades_menores', 'Edad de cada menor', { ancho: true, placeholder: 'Ej: 5, 9 (los bebés se cuentan aparte)' })}

          <div>
            <label className={LABEL}>Saldo</label>
            <div className="flex gap-2">
              <select value={form.moneda} onChange={e => set('moneda', e.target.value)} className={INPUT + ' w-24'}>
                <option value="BRL">R$</option>
                <option value="USD">US$</option>
              </select>
              <input value={form.saldo} onChange={e => set('saldo', e.target.value)} inputMode="decimal" className={INPUT} />
            </div>
          </div>
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-gray-700 dark:text-zinc-300">
            <input type="checkbox" checked={sinVuelos} onChange={e => setSinVuelos(e.target.checked)}
              className="rounded border-gray-300 dark:border-zinc-600 text-brand-600 focus:ring-brand-400" />
            Solo hospedaje, sin vuelos
          </label>
          {sinVuelos && (
            <p className="sm:col-span-2 -mt-1 text-xs text-gray-500 dark:text-zinc-400">
              No se crean las tareas de check in de vuelos. Queda un aviso 48 hs antes de la llegada para confirmar que el saldo esté pago.
            </p>
          )}
          {campo('hospedaje', 'Hospedaje', { ancho: true })}
          {campo('llave_pix', 'Llave PIX', { ancho: true, placeholder: 'A quién se le paga el hospedaje' })}
          {campo('contacto_hospedaje', 'Contacto del hospedaje')}
          {campo('cliente_contacto', 'Contacto del cliente')}
          {campo('detalles_texto', 'Detalles y servicios (nombre)')}
          {campo('detalles_url', 'Detalles y servicios (link)', { placeholder: 'https://canva.link/…' })}
          {campo('observaciones', 'Observaciones', { ancho: true, area: true })}
          {campo('info_extra', 'Información extra', { ancho: true })}
        </div>
        {error && <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
        <div className="flex justify-end gap-2 mt-5">
          <button type="button" onClick={onCerrar} className="text-sm px-4 py-2 rounded-xl text-gray-600 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-800">Cancelar</button>
          <button type="submit" disabled={guardando}
            className="text-sm font-semibold px-4 py-2 rounded-xl text-white dark:text-zinc-900 bg-brand-600 dark:bg-zinc-100 hover:bg-brand-700 dark:hover:bg-zinc-200 disabled:opacity-50">
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </div>
  )
}
