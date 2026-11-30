import { useState, useEffect, useMemo } from 'react'
import { supabase, propuestasApi, subirDocumentoPropuesta } from '../../../lib/supabase.js'
import { generarPDFCierre, generarPDFDetallesYServicios } from '../../../lib/pdfPlantillaCierre.js'
import { EQUIPAJE_LABELS } from '../../../lib/pdfPlantillaAereos.js'
import { IcTxt } from '../../../components/admin/dashboard/Ic.jsx'
import { avisar } from '../../../components/ui/Avisos.jsx'

function formatPrecio(n, moneda = 'BRL') {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: moneda }).format(n || 0)
}
function formatearNumero(n) {
  return Number(n || 0).toLocaleString('es-AR')
}
// El campo de seña guarda solo dígitos en el estado (compatible con parseFloat
// para el saldo); lo que se ve en el input tiene los puntos de miles puestos
// en el momento de mostrar — mismo patrón que el Generador de propuesta.
function soloDigitos(valor) {
  return String(valor ?? '').replace(/\D/g, '')
}
function formatearMiles(valor) {
  const digitos = soloDigitos(valor)
  return digitos ? Number(digitos).toLocaleString('es-AR') : ''
}
// Los links cargados a mano a veces no incluyen protocolo (Ej: "www.hotel.com");
// sin esto el navegador los interpreta como ruta relativa del propio admin.
function normalizarUrl(url) {
  const limpio = String(url || '').trim()
  return /^https?:\/\//i.test(limpio) ? limpio : `https://${limpio}`
}
const TITULOS = {
  enviada: { titulo: 'Propuestas enviadas', vacio: 'No hay propuestas enviadas todavía.' },
  cerrada: { titulo: 'Propuestas cerradas', vacio: 'Todavía no se cerró ninguna propuesta.' },
  rechazada: { titulo: 'Propuestas rechazadas', vacio: 'No hay propuestas rechazadas.' },
  archivada: { titulo: 'Propuestas archivadas (esperando respuesta)', vacio: 'No hay propuestas esperando respuesta.' },
}

const ESTADO_COLOR = {
  enviada: 'bg-yellow-400',
  cerrada: 'bg-green-500',
  rechazada: 'bg-red-400',
  archivada: 'bg-blue-400',
}

const TIPO_LABEL = {
  simple: { label: 'Simple', color: 'bg-gray-100 text-gray-600 dark:bg-zinc-800 dark:text-zinc-400' },
  combinada: { label: 'Combinada', color: 'bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-400' },
  combinada_uni: { label: 'Combinada uni', color: 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400' },
  grupo: { label: 'Grupo', color: 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400' },
}
// Un tipo que todavía no esté en la lista no puede tirar abajo la pantalla entera
function etiquetaTipo(tipo) {
  return TIPO_LABEL[tipo || 'simple'] || { label: tipo, color: TIPO_LABEL.simple.color }
}
// Grupo: cada hospedaje trae el valor de cada familia (ya incluye vuelo y traslado)
function totalFamilias(h) {
  return (h?.valores_familia || []).reduce((sum, v) => sum + (parseFloat(v) || 0), 0)
}

// Una combinada no tiene un total mientras haya hospedajes (o vuelos) para elegir:
// recién queda uno cuando se marca lo que eligió el cliente
function textoTotal(p) {
  if (p.tipo_propuesta === 'combinada' || p.tipo_propuesta === 'combinada_uni') {
    const destinos = (p.hospedajes_detalle || []).map(h => h.destino || '')
    if ((p.vuelos || []).length > 1 || new Set(destinos).size < destinos.length) return 'Según elección'
  }
  return formatPrecio(p.total, p.moneda)
}

const ORDENES = {
  fecha_desc: { label: 'Más recientes primero', fn: (a, b) => new Date(b.created_at) - new Date(a.created_at) },
  fecha_asc: { label: 'Más antiguas primero', fn: (a, b) => new Date(a.created_at) - new Date(b.created_at) },
  monto_desc: { label: 'Monto: mayor a menor', fn: (a, b) => (b.total || 0) - (a.total || 0) },
  monto_asc: { label: 'Monto: menor a mayor', fn: (a, b) => (a.total || 0) - (b.total || 0) },
}

function descargarPdf(bytes, nombreArchivo) {
  const blob = new Blob([bytes], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombreArchivo
  document.body.appendChild(enlace)
  enlace.click()
  document.body.removeChild(enlace)
  URL.revokeObjectURL(url)
}

// Resumen de una pata del vuelo (ej: "10 dic — Buenos Aires (EZE) 08:15 → Recife (REC) 14:40").
function resumenTramo(fecha, origenCiudad, origenCodigo, sale, destinoCiudad, destinoCodigo, llega, escalaCiudad, escalaCodigo, escalaLlega, escalaSale) {
  if (!fecha && !origenCiudad && !destinoCiudad) return null
  const fechaTxt = fecha ? new Date(fecha + 'T00:00:00').toLocaleDateString('es-AR', { day: '2-digit', month: 'short' }) : ''
  const hayEscala = escalaCiudad || escalaCodigo
  const horaEscala = (escalaLlega || escalaSale) ? ` ${escalaLlega || '--:--'}-${escalaSale || '--:--'}` : ''
  const tramoEscala = hayEscala ? ` → escala ${escalaCiudad || '—'} (${escalaCodigo || '—'})${horaEscala}` : ''
  return `${fechaTxt ? `${fechaTxt} — ` : ''}${origenCiudad || '—'} (${origenCodigo || '—'}) ${sale || ''}${tramoEscala} → ${destinoCiudad || '—'} (${destinoCodigo || '—'}) ${llega || ''}`
}

// Destino real de la propuesta: si es combinada, la secuencia de lugares que
// arman los transfers cargados (salida -> destino de cada tramo, sin repetir
// consecutivos); si es simple, la ciudad de destino del vuelo.
function destinoPropuesta(p) {
  if (p.tipo_propuesta === 'combinada' && (p.destinos_detalle || []).length) {
    const lugares = []
    p.destinos_detalle.forEach(d => {
      if (d.salida && lugares[lugares.length - 1] !== d.salida) lugares.push(d.salida)
      if (d.destino && lugares[lugares.length - 1] !== d.destino) lugares.push(d.destino)
    })
    return lugares.join(' + ')
  }
  return p.vuelo?.destino_ciudad || ''
}

function fechasViaje(p) {
  const ida = p.vuelo?.ida_fecha
  const vuelta = p.vuelo?.vuelta_fecha
  if (!ida) return null
  const opts = { day: '2-digit', month: 'short' }
  const idaTxt = new Date(ida + 'T00:00:00').toLocaleDateString('es-AR', opts)
  if (!vuelta) return idaTxt
  const vueltaTxt = new Date(vuelta + 'T00:00:00').toLocaleDateString('es-AR', opts)
  return `${idaTxt} – ${vueltaTxt}`
}

export default function PropuestasLista({ estado }) {
  const [propuestas, setPropuestas] = useState([])
  // Solo se usa en la pagina de "enviadas": las propuestas a las que ya se les
  // eligió vuelo/hospedaje (se generó el PDF de cierre) pero todavia no se
  // confirmaron ni rechazaron — quedan en una segunda seccion debajo, esperando
  // la respuesta final del cliente.
  const [archivadas, setArchivadas] = useState([])
  const [loading, setLoading] = useState(true)
  const [procesandoId, setProcesandoId] = useState(null)
  const { titulo, vacio } = TITULOS[estado] || TITULOS.enviada

  // Filtros: busqueda libre (cliente/whatsapp/destino), tipo de propuesta,
  // destino puntual, rango de fechas de creacion y orden.
  const [busqueda, setBusqueda] = useState('')
  const [filtroTipo, setFiltroTipo] = useState('')
  const [filtroDestino, setFiltroDestino] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [orden, setOrden] = useState('fecha_desc')

  // Modal de detalle/cierre: el cliente se muestra confirmado (no hay nada que
  // elegir ahi), pero el vuelo y el hospedaje elegidos por el cliente (cuando
  // se cargó mas de una opción) y si quiere o no los traslados si son
  // decisiones que hay que tomar al cerrar.
  const [cerrandoPropuesta, setCerrandoPropuesta] = useState(null)
  const [vueloIdx, setVueloIdx] = useState(0)
  // Un hospedaje elegido POR DESTINO, no uno solo para toda la propuesta — si
  // el viaje visita varios destinos (Maragogi, Porto de Galinhas, etc, cada
  // hospedaje trae su propio h.destino desde el Generador) puede haber una
  // elección independiente en cada uno. Objeto { [destino]: índice dentro de
  // ese grupo }, ver gruposHospedajesPorDestino más abajo.
  const [hospedajeIdxPorDestino, setHospedajeIdxPorDestino] = useState({})
  const [trasladosIncluidos, setTrasladosIncluidos] = useState(true)
  // Equipaje opcional: en el Generador se pueden cargar varios tipos a la vez
  // (ej. carry on + valija 23), como opciones ofrecidas al cliente. Acá se
  // marca cuál de esas opciones confirmó efectivamente por mensaje — solo esa
  // se suma al total y queda en el PDF de cierre y en los siguientes. Guarda
  // índices sobre `vuelo.equipaje.extras`.
  const [equipajeOpcionalElegido, setEquipajeOpcionalElegido] = useState([])
  const [seguroViaje, setSeguroViaje] = useState(false)
  const [seguroViajeValor, setSeguroViajeValor] = useState('')
  const [vencimiento, setVencimiento] = useState('')
  const [sena, setSena] = useState('')
  // Valor equivalente en reales (BRL) "congelado" a un tipo de cambio fijado ese
  // dia — dato manual (no hay conversion automatica), opcional: si se deja
  // vacio, esa linea no aparece en el PDF de cierre.
  const [valorCongeladoBrl, setValorCongeladoBrl] = useState('')
  const [generandoCierre, setGenerandoCierre] = useState(false)
  const [errorCierre, setErrorCierre] = useState('')
  // Documentos operativos de una propuesta ya cerrada (e-ticket del aereo,
  // voucher del hospedaje) — se cargan aparte, despues de cerrada, no forman
  // parte del flujo de confirmarCierre.
  const [aereoLink, setAereoLink] = useState('')
  const [aereoPdfUrl, setAereoPdfUrl] = useState('')
  const [hospedajeLink, setHospedajeLink] = useState('')
  const [hospedajeVoucherUrl, setHospedajeVoucherUrl] = useState('')
  const [subiendoDocumento, setSubiendoDocumento] = useState('')
  // Otros datos internos: notas de paseos/excursiones y un telefono operativo
  // (chofer, guia, hotel) distinto del whatsapp del cliente.
  const [paseosNotas, setPaseosNotas] = useState('')
  const [telefonoInterno, setTelefonoInterno] = useState('')
  // WhatsApp del cliente cuando la propuesta se generó sin él: se carga recién al
  // elegir, con sugerencias de los contactos del CRM para que quede igual que ahí
  const [whatsappCliente, setWhatsappCliente] = useState('')
  const [contactos, setContactos] = useState([])

  useEffect(() => { cargar() }, [estado])

  useEffect(() => {
    setContactos([])
    if (estado !== 'enviada' || !cerrandoPropuesta || cerrandoPropuesta.cliente_whatsapp) return
    const texto = (whatsappCliente || cerrandoPropuesta.cliente_nombre || '').trim()
    if (texto.length < 3) return
    const esNumero = /^[\d\s+()-]+$/.test(texto)
    let vigente = true
    const espera = setTimeout(async () => {
      const consulta = supabase.from('leads').select('nombre, whatsapp').not('whatsapp', 'is', null)
      const { data } = await (esNumero
        ? consulta.ilike('whatsapp', `%${soloDigitos(texto)}%`)
        : consulta.ilike('nombre', `%${texto}%`)
      ).order('created_at', { ascending: false }).limit(5)
      if (vigente) setContactos(data || [])
    }, 300)
    return () => { vigente = false; clearTimeout(espera) }
  }, [whatsappCliente, cerrandoPropuesta, estado])

  async function cargar() {
    setLoading(true)
    const { data } = await propuestasApi.getByEstado(estado)
    setPropuestas(data || [])
    if (estado === 'enviada') {
      const { data: dataArchivadas } = await propuestasApi.getByEstado('archivada')
      setArchivadas(dataArchivadas || [])
    }
    setLoading(false)
  }

  // Lista de destinos unicos presentes en las propuestas cargadas, para el
  // select de filtro — no hay un catalogo fijo de destinos como con las
  // excursiones, se arma dinamicamente con lo que hay.
  const destinosDisponibles = useMemo(() => {
    const set = new Set()
    for (const p of [...propuestas, ...archivadas]) {
      const d = destinoPropuesta(p)
      if (d) set.add(d)
    }
    return [...set].sort()
  }, [propuestas, archivadas])

  // Mismo criterio de busqueda/filtro/orden para la lista principal y la de
  // archivadas (comparten la misma barra de filtros arriba de la pagina).
  function aplicarFiltros(lista) {
    const texto = busqueda.trim().toLowerCase()
    return lista
      .filter(p => {
        if (texto) {
          const enDestino = destinoPropuesta(p).toLowerCase().includes(texto)
          const enCliente = p.cliente_nombre?.toLowerCase().includes(texto)
          const enWhatsapp = p.cliente_whatsapp?.includes(texto)
          if (!enCliente && !enWhatsapp && !enDestino) return false
        }
        if (filtroTipo && (p.tipo_propuesta || 'simple') !== filtroTipo) return false
        if (filtroDestino && destinoPropuesta(p) !== filtroDestino) return false
        if (desde && new Date(p.created_at) < new Date(desde)) return false
        if (hasta && new Date(p.created_at) > new Date(hasta + 'T23:59:59')) return false
        return true
      })
      .sort(ORDENES[orden].fn)
  }

  const propuestasFiltradas = useMemo(() => aplicarFiltros(propuestas), [propuestas, busqueda, filtroTipo, filtroDestino, desde, hasta, orden])
  const archivadasFiltradas = useMemo(() => aplicarFiltros(archivadas), [archivadas, busqueda, filtroTipo, filtroDestino, desde, hasta, orden])

  async function cambiarEstado(id, nuevoEstado) {
    setProcesandoId(id)
    const { data, error } = await propuestasApi.actualizarEstado(id, nuevoEstado)
    setProcesandoId(null)
    if (error) { avisar('No se pudo actualizar la propuesta: ' + error.message); return }
    // Si el nuevo estado es el que esta lista muestra (ej: archivada -> enviada
    // en la misma pagina de "enviadas"), la agregamos de vuelta en vez de solo
    // sacarla, para que aparezca al toque sin recargar la pagina.
    setPropuestas(prev => nuevoEstado === estado ? [data, ...prev.filter(p => p.id !== id)] : prev.filter(p => p.id !== id))
    setArchivadas(prev => prev.filter(p => p.id !== id))
    setCerrandoPropuesta(null)
  }

  function abrirDetalle(p) {
    setCerrandoPropuesta(p)
    setVueloIdx(0)
    setHospedajeIdxPorDestino({})
    setTrasladosIncluidos(p.traslados_incluidos ?? true)
    setEquipajeOpcionalElegido([])
    setSeguroViaje(p.seguro_viaje ?? false)
    setSeguroViajeValor(p.seguro_viaje_valor != null ? String(p.seguro_viaje_valor) : '')
    setVencimiento(p.vencimiento_saldo || '')
    setSena(p.sena != null ? String(p.sena) : '')
    setValorCongeladoBrl(p.valor_congelado_brl != null ? String(p.valor_congelado_brl) : '')
    setAereoLink(p.aereo_link || '')
    setAereoPdfUrl(p.aereo_pdf_url || '')
    setHospedajeLink(p.hospedaje_link || '')
    setHospedajeVoucherUrl(p.hospedaje_voucher_url || '')
    setPaseosNotas(p.paseos_notas || '')
    setTelefonoInterno(p.telefono_interno || '')
    setWhatsappCliente('')
    setErrorCierre('')
  }

  // Datos internos de una propuesta cerrada (documentos, paseos, telefono
  // operativo): se guardan aparte del flujo de cierre, al toque de subir un
  // archivo o de sacar el foco del campo — no hay un boton "Guardar" general.
  async function guardarCampoDocumento(campo, valor) {
    if (!cerrandoPropuesta) return
    const { error } = await propuestasApi.update(cerrandoPropuesta.id, { [campo]: valor })
    if (error) avisar('No se pudo guardar: ' + error.message)
  }
  async function subirDocumento(tipo, archivo) {
    if (!archivo) return
    setSubiendoDocumento(tipo)
    const { url, error } = await subirDocumentoPropuesta(archivo, tipo)
    setSubiendoDocumento('')
    if (error) { avisar('No se pudo subir el archivo: ' + error); return }
    if (tipo === 'aereo') setAereoPdfUrl(url)
    else setHospedajeVoucherUrl(url)
    await guardarCampoDocumento(tipo === 'aereo' ? 'aereo_pdf_url' : 'hospedaje_voucher_url', url)
  }

  async function confirmarCierre() {
    const numero = soloDigitos(whatsappCliente)
    if (!cerrandoPropuesta.cliente_whatsapp && (!/^[\d\s+()-]+$/.test(whatsappCliente.trim()) || numero.length < 8)) {
      setErrorCierre('Cargá el WhatsApp del cliente: elegí un contacto de la lista o escribí el número completo, con código de país.')
      return
    }
    setGenerandoCierre(true)
    setErrorCierre('')
    try {
      const vuelosDisponibles = cerrandoPropuesta.vuelos?.length ? cerrandoPropuesta.vuelos : (cerrandoPropuesta.vuelo ? [cerrandoPropuesta.vuelo] : [])
      const vueloDisponible = vuelosDisponibles[vueloIdx]
      // El equipaje opcional puede tener varias opciones cargadas (ej. carry
      // on + valija 23) — solo queda la que el cliente confirmó, igual que ya
      // pasa con el vuelo/hospedaje elegidos entre varias opciones ofrecidas.
      const vueloElegido = vueloDisponible ? {
        ...vueloDisponible,
        equipaje: {
          ...vueloDisponible.equipaje,
          extras: (vueloDisponible.equipaje?.extras || []).filter((_, i) => equipajeOpcionalElegido.includes(i)),
        },
      } : vueloDisponible
      const datosActualizados = {
        vencimiento_saldo: vencimiento || null,
        traslados_incluidos: trasladosIncluidos,
        seguro_viaje: seguroViaje,
        seguro_viaje_valor: seguroViaje && seguroViajeValor ? parseFloat(seguroViajeValor) : null,
        sena: parseFloat(sena) || 0,
        valor_congelado_brl: valorCongeladoBrl ? parseFloat(valorCongeladoBrl) : null,
        // Guardamos solo el vuelo y el/los hospedaje/s que el cliente eligio (si
        // habia mas de una opcion ofrecida) — asi el PDF de cierre y la
        // propuesta ya cerrada quedan con el dato correcto, sin ambiguedad. Si
        // el viaje visita varios destinos, queda uno por destino (ver
        // hospedajesElegidos / gruposHospedajesPorDestino).
        vuelo: vueloElegido || cerrandoPropuesta.vuelo,
        vuelos: vueloElegido ? [vueloElegido] : cerrandoPropuesta.vuelos,
        hospedajes_detalle: hospedajesElegidos.length ? hospedajesElegidos : cerrandoPropuesta.hospedajes_detalle,
        // El PDF de cierre (generarPDFCierre) lee "total" tal cual de la base,
        // no lo recalcula — sin esto quedaba el total guardado al CREAR la
        // propuesta (con el primer hospedaje/opción), no el de la opción que
        // el cliente terminó eligiendo. totalPago ya suma vuelo + traslado +
        // el hospedaje elegido (o todos, en combinada).
        total: totalPago,
        // Se guarda antes del cambio de estado, así la propuesta ya queda unida
        // al contacto cuando pasa a archivada
        ...(numero ? { cliente_whatsapp: numero } : {}),
      }
      const { data: propuestaActualizada, error: errorUpdate } = await propuestasApi.update(cerrandoPropuesta.id, datosActualizados)
      if (errorUpdate) throw errorUpdate
      const doc = await generarPDFCierre(propuestaActualizada || { ...cerrandoPropuesta, ...datosActualizados })
      const bytes = await doc.save()
      descargarPdf(bytes, `Detalle_Final_${(cerrandoPropuesta.cliente_nombre || 'propuesta').replace(/\s+/g, '_')}.pdf`)
      // No queda cerrada todavia — pasa a "archivada" (esperando respuesta) hasta
      // que el cliente confirme o rechace desde esa segunda seccion.
      const { data: propuestaArchivada, error: errorEstado } = await propuestasApi.actualizarEstado(cerrandoPropuesta.id, 'archivada')
      if (errorEstado) throw errorEstado
      setPropuestas(prev => prev.filter(p => p.id !== cerrandoPropuesta.id))
      setArchivadas(prev => [propuestaArchivada || { ...cerrandoPropuesta, ...datosActualizados, estado: 'archivada' }, ...prev])
      setCerrandoPropuesta(null)
    } catch (e) {
      setErrorCierre('No se pudo generar el cierre: ' + e.message)
    } finally {
      setGenerandoCierre(false)
    }
  }

  // "Detalles y Servicios": resumen corto para mandar despues de cerrar la
  // propuesta — que ya compro (con los links reales cargados en Datos
  // internos, no el itinerario del Generador) + saldo pendiente +
  // Observaciones importantes. Plantilla propia, PDF aparte del de cierre.
  async function descargarDetallesYServicios() {
    setGenerandoCierre(true)
    setErrorCierre('')
    try {
      const doc = await generarPDFDetallesYServicios(cerrandoPropuesta)
      const bytes = await doc.save()
      descargarPdf(bytes, `Detalles_y_Servicios_${(cerrandoPropuesta.cliente_nombre || 'propuesta').replace(/\s+/g, '_')}.pdf`)
    } catch (e) {
      setErrorCierre('No se pudo generar el PDF: ' + e.message)
    } finally {
      setGenerandoCierre(false)
    }
  }

  function fechaTexto(p) {
    if (estado === 'cerrada' && p.cerrada_at) return new Date(p.cerrada_at).toLocaleDateString('es-AR')
    if (estado === 'rechazada' && p.cerrada_at) return new Date(p.cerrada_at).toLocaleDateString('es-AR')
    return new Date(p.created_at).toLocaleDateString('es-AR')
  }

  function limpiarFiltros() {
    setBusqueda('')
    setFiltroTipo('')
    setFiltroDestino('')
    setDesde('')
    setHasta('')
    setOrden('fecha_desc')
  }

  const hayFiltrosActivos = busqueda || filtroTipo || filtroDestino || desde || hasta || orden !== 'fecha_desc'

  if (loading) return <div className="p-8 text-gray-400 dark:text-zinc-500">Cargando...</div>

  // "vuelos" es el array completo cargado en el Generador; si la propuesta es
  // vieja y no lo tiene, cae al "vuelo" singular de siempre.
  const vuelosOpciones = cerrandoPropuesta?.vuelos?.length ? cerrandoPropuesta.vuelos : (cerrandoPropuesta?.vuelo ? [cerrandoPropuesta.vuelo] : [])
  const vuelo = vuelosOpciones[vueloIdx] || cerrandoPropuesta?.vuelo || {}
  const hospedajesOpciones = cerrandoPropuesta?.hospedajes_detalle || []
  // Agrupados por destino (h.destino, cargado desde el Generador) — un viaje
  // que visita varios destinos puede tener un hospedaje elegido en CADA uno,
  // no uno solo para toda la propuesta. Si todos comparten destino (o no
  // tienen cargado ninguno) queda un solo grupo, mismo comportamiento de
  // siempre.
  const gruposHospedajesPorDestino = (() => {
    const grupos = []
    const indices = new Map()
    hospedajesOpciones.forEach((h, i) => {
      const clave = h.destino || ''
      if (!indices.has(clave)) {
        indices.set(clave, grupos.length)
        grupos.push({ destino: clave, opciones: [] })
      }
      grupos[indices.get(clave)].opciones.push({ h, i })
    })
    return grupos
  })()
  // Uno por destino — el que esté tildado en ese grupo (el primero, por
  // default, hasta que se destilde). -1 ("sin hospedaje confirmado en este
  // destino") cae en un índice inexistente del array, .filter(Boolean) lo
  // saca solo. Reemplaza al viejo hospedajeElegidoPago (uno solo para toda la
  // propuesta).
  const hospedajesElegidos = gruposHospedajesPorDestino
    .map(grupo => grupo.opciones[hospedajeIdxPorDestino[grupo.destino] ?? 0]?.h)
    .filter(Boolean)
  const tramoIda = resumenTramo(vuelo.ida_fecha, vuelo.origen_ciudad, vuelo.origen_codigo, vuelo.ida_sale, vuelo.destino_ciudad, vuelo.destino_codigo, vuelo.ida_llega, vuelo.ida_escala_ciudad, vuelo.ida_escala_codigo, vuelo.ida_escala_llega, vuelo.ida_escala_sale)
  const tramoVuelta = resumenTramo(vuelo.vuelta_fecha, vuelo.destino_ciudad, vuelo.destino_codigo, vuelo.vuelta_sale, vuelo.origen_ciudad, vuelo.origen_codigo, vuelo.vuelta_llega, vuelo.vuelta_escala_ciudad, vuelo.vuelta_escala_codigo, vuelo.vuelta_escala_llega, vuelo.vuelta_escala_sale)
  // Ruta fija de los traslados en propuesta simple (aeropuerto-hotel) — se
  // muestra junto al Sí/No para que quede claro que trayecto se esta
  // confirmando, no solo si hay o no traslados.
  const trasladoRuta = [vuelo.traslado_ida && 'Aeropuerto → Hotel', vuelo.traslado_vuelta && 'Hotel → Aeropuerto'].filter(Boolean).join(' · ')
  const esCombinada = cerrandoPropuesta?.tipo_propuesta === 'combinada'
  const trayectosTransfer = esCombinada ? (cerrandoPropuesta?.destinos_detalle || []).filter(d => d.salida?.trim() || d.destino?.trim()) : []
  const puedeAbrir = estado === 'enviada' || estado === 'cerrada'

  // Pago: mismo criterio que el Generador — en simple los hospedajes cargados
  // son opciones alternativas (se toma el elegido); si hay varios destinos,
  // se suma el elegido de CADA destino (hospedajesElegidos, más arriba).
  // Suma de los mismos items que se listan en el desglose "Costos (neto / venta)"
  // de Datos internos — da el gasto real total vs. lo que se le cobra al cliente.
  const gastoNetoTotal = (parseFloat(vuelo.costo_neto) || 0)
    + (parseFloat(vuelo.traslado_costo_neto) || 0)
    + hospedajesElegidos.reduce((sum, h) => sum + (parseFloat(h?.costo_interno) || 0), 0)
    + trayectosTransfer.reduce((sum, d) => sum + (parseFloat(d.valor_agencia_traslado) || 0), 0)
  // En grupo la venta es la suma de las familias de la opción elegida
  const esGrupo = cerrandoPropuesta?.tipo_propuesta === 'grupo'
  const precioVenta = h => esGrupo ? totalFamilias(h) : (parseFloat(h?.precio) || 0)
  const valorVentaTotalInterno = esGrupo
    ? hospedajesElegidos.reduce((sum, h) => sum + totalFamilias(h), 0)
    : (parseFloat(vuelo.venta) || 0)
      + (parseFloat(vuelo.traslado_venta) || 0)
      + hospedajesElegidos.reduce((sum, h) => sum + precioVenta(h), 0)
      + trayectosTransfer.reduce((sum, d) => sum + (parseFloat(d.valor_cliente_traslado) || 0), 0)
  // Equipaje opcional confirmado por el cliente (puede ser más de un tipo a
  // la vez, ej. carry on + valija 23) — se suma aparte porque no forma parte
  // de la propuesta original, es un adicional que el cliente pidió después.
  // En "enviada" todavía se está eligiendo (solo cuenta lo tildado); en
  // "cerrada" el vuelo guardado ya quedó recortado a lo confirmado, así que
  // se suma todo lo que haya ahí.
  const extrasVuelo = vuelo.equipaje?.extras || []
  const totalEquipajeOpcionalElegido = estado === 'enviada'
    ? equipajeOpcionalElegido.reduce((sum, i) => sum + (parseFloat(extrasVuelo[i]?.precio) || 0), 0)
    : extrasVuelo.reduce((sum, ex) => sum + (parseFloat(ex.precio) || 0), 0)
  // El total a pagar es vuelo + traslado + el hospedaje elegido (mismo criterio
  // que la hoja "Valor de cada opción" del Generador, tanto en simple como en
  // combinada) — antes en combinada se sumaban TODOS los hospedajes cargados
  // (que son opciones alternativas, no todos incluidos), en vez de solo el
  // que el cliente eligió. valorVentaTotalInterno ya arma esa cuenta arriba.
  const totalPago = valorVentaTotalInterno + totalEquipajeOpcionalElegido
  const saldoPago = Math.max(totalPago - (parseFloat(sena) || 0), 0)
  const monedaPago = cerrandoPropuesta?.moneda || 'BRL'

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-gray-900 dark:text-zinc-100">{titulo}</h2>
        <p className="text-sm text-gray-500 dark:text-zinc-400 mt-1">
          {propuestasFiltradas.length} de {propuestas.length} propuesta{propuestas.length !== 1 ? 's' : ''}
        </p>
      </div>

      {propuestas.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            placeholder="Buscar cliente, WhatsApp o destino..."
            className="border border-gray-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 rounded-full pl-4 pr-3 py-1.5 text-sm text-gray-600 dark:text-zinc-400 placeholder-gray-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-brand-400 min-w-[220px] flex-1 max-w-xs"
          />

          <span className="w-px h-5 bg-gray-200 dark:bg-zinc-700 mx-1" />

          <button onClick={() => setFiltroTipo('')}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${!filtroTipo ? 'bg-gray-900 dark:bg-zinc-100 text-white dark:text-zinc-900' : 'bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-gray-600 dark:text-zinc-400'}`}>
            Todas
          </button>
          {Object.entries(TIPO_LABEL).map(([k, v]) => (
            <button key={k} onClick={() => setFiltroTipo(k)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${filtroTipo === k ? 'bg-gray-900 dark:bg-zinc-100 text-white dark:text-zinc-900' : 'bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-gray-600 dark:text-zinc-400'}`}>
              {v.label}
            </button>
          ))}

          <span className="w-px h-5 bg-gray-200 dark:bg-zinc-700 mx-1" />

          <select
            value={filtroDestino}
            onChange={e => setFiltroDestino(e.target.value)}
            className="border border-gray-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 rounded-full pl-4 pr-3 py-1.5 text-sm text-gray-600 dark:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-brand-400"
          >
            <option value="">Todos los destinos</option>
            {destinosDisponibles.map(d => <option key={d} value={d}>{d}</option>)}
          </select>

          <input
            type="date"
            value={desde}
            onChange={e => setDesde(e.target.value)}
            className="border border-gray-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 rounded-full pl-4 pr-3 py-1.5 text-sm text-gray-600 dark:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-brand-400"
          />
          <span className="text-gray-300 dark:text-zinc-600 text-sm">–</span>
          <input
            type="date"
            value={hasta}
            onChange={e => setHasta(e.target.value)}
            className="border border-gray-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 rounded-full pl-4 pr-3 py-1.5 text-sm text-gray-600 dark:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-brand-400"
          />

          <select value={orden} onChange={e => setOrden(e.target.value)}
            className="border border-gray-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 rounded-full pl-4 pr-3 py-1.5 text-sm text-gray-600 dark:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-brand-400">
            {Object.entries(ORDENES).map(([key, o]) => <option key={key} value={key}>{o.label}</option>)}
          </select>

          {hayFiltrosActivos && (
            <button onClick={limpiarFiltros} className="text-xs text-gray-400 dark:text-zinc-500 hover:text-gray-600 dark:hover:text-zinc-300 underline">
              Limpiar
            </button>
          )}
        </div>
      )}

      {propuestas.length === 0 ? (
        <div className="text-center py-16 text-gray-400 dark:text-zinc-500 text-sm">{vacio}</div>
      ) : propuestasFiltradas.length === 0 ? (
        <div className="text-center py-16 text-gray-400 dark:text-zinc-500 text-sm">Ningún resultado con esos filtros.</div>
      ) : (
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-sm overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-zinc-800/60 text-gray-500 dark:text-zinc-400 text-xs uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3 text-left">Cliente</th>
                <th className="px-5 py-3 text-left">Destino</th>
                <th className="px-5 py-3 text-left">Fechas</th>
                <th className="px-5 py-3 text-left">Pasajeros</th>
                <th className="px-5 py-3 text-left">Tipo</th>
                <th className="px-5 py-3 text-left">Hospedaje</th>
                <th className="px-5 py-3 text-left">Total</th>
                <th className="px-5 py-3 text-left">{estado === 'cerrada' ? 'Cerrada' : 'Enviada'}</th>
                <th className="px-5 py-3 text-left"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-zinc-800">
              {propuestasFiltradas.map(p => {
                const hospedajes = p.hospedajes_detalle || []
                const tipo = etiquetaTipo(p.tipo_propuesta)
                const adultos = p.cantidad_adultos ?? (p.tipo_propuesta ? null : p.cantidad_pasajeros)
                const menores = p.cantidad_menores || 0
                return (
                  <tr key={p.id}
                    onClick={() => puedeAbrir && abrirDetalle(p)}
                    className={`hover:bg-gray-50 dark:hover:bg-zinc-800/50 ${puedeAbrir ? 'cursor-pointer' : ''}`}>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${ESTADO_COLOR[estado] || 'bg-gray-300'}`} />
                        <div className="min-w-0">
                          <p className="font-medium text-gray-900 dark:text-zinc-100 text-sm truncate">{p.cliente_nombre || '–'}</p>
                          {p.cliente_whatsapp && (
                            <a href={`https://wa.me/${p.cliente_whatsapp}`} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}
                              className="text-green-600 dark:text-green-400 hover:underline text-xs"><IcTxt n="chat" />{p.cliente_whatsapp}</a>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-gray-700 dark:text-zinc-300 max-w-[200px]">
                      <p className="truncate">{destinoPropuesta(p) || '–'}</p>
                    </td>
                    <td className="px-5 py-3 text-gray-500 dark:text-zinc-400 text-xs whitespace-nowrap">
                      {fechasViaje(p) || '–'}
                    </td>
                    <td className="px-5 py-3 text-gray-600 dark:text-zinc-400 text-xs whitespace-nowrap">
                      {adultos > 0 && <span><IcTxt n="user" />{adultos} ad.</span>}
                      {menores > 0 && <span className="ml-1"><IcTxt n="user" />{menores} men.</span>}
                      {!adultos && !menores && '–'}
                    </td>
                    <td className="px-5 py-3">
                      <span className={`text-xs font-medium px-2 py-1 rounded-full whitespace-nowrap ${tipo.color}`}>{tipo.label}</span>
                    </td>
                    <td className="px-5 py-3 text-gray-700 dark:text-zinc-300 text-xs max-w-[160px]">
                      {hospedajes.length === 0 && '–'}
                      {hospedajes.length === 1 && <span className="truncate block">{hospedajes[0].nombre}</span>}
                      {hospedajes.length > 1 && <span>{hospedajes.length} opciones</span>}
                    </td>
                    <td className="px-5 py-3 text-gray-700 dark:text-zinc-300 text-xs font-medium whitespace-nowrap">
                      {textoTotal(p)}
                    </td>
                    <td className="px-5 py-3 text-gray-500 dark:text-zinc-400 text-xs whitespace-nowrap">
                      {fechaTexto(p)}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-3">
                        {estado === 'enviada' && (
                          <>
                            <button
                              onClick={e => { e.stopPropagation(); cambiarEstado(p.id, 'rechazada') }}
                              disabled={procesandoId === p.id}
                              className="text-xs font-semibold text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 disabled:opacity-50 whitespace-nowrap"
                            >
                              Rechazar
                            </button>
                            <button
                              onClick={e => { e.stopPropagation(); abrirDetalle(p) }}
                              disabled={procesandoId === p.id}
                              className="text-xs font-semibold text-green-600 dark:text-green-400 hover:text-green-700 dark:hover:text-green-300 disabled:opacity-50 whitespace-nowrap"
                            >
                              Elegir
                            </button>
                          </>
                        )}
                        {estado === 'cerrada' && (
                          <>
                            <button
                              onClick={e => { e.stopPropagation(); cambiarEstado(p.id, 'enviada') }}
                              disabled={procesandoId === p.id}
                              className="text-xs font-semibold text-yellow-600 dark:text-yellow-400 hover:text-yellow-700 dark:hover:text-yellow-300 disabled:opacity-50 whitespace-nowrap"
                            >
                              Volver a enviada
                            </button>
                            <button
                              onClick={e => { e.stopPropagation(); abrirDetalle(p) }}
                              className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 whitespace-nowrap"
                            >
                              Ver detalle
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Segunda seccion, solo en la pagina de "enviadas": propuestas a las que
          ya se les eligió vuelo/hospedaje y se generó el PDF de cierre, pero
          todavia esperan que el cliente confirme o rechace. */}
      {estado === 'enviada' && (
        <div className="pt-6 border-t border-gray-100 dark:border-zinc-800 space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-zinc-100">Propuestas archivadas (esperando respuesta)</h2>
            <p className="text-sm text-gray-500 dark:text-zinc-400 mt-1">
              {archivadasFiltradas.length} de {archivadas.length} propuesta{archivadas.length !== 1 ? 's' : ''}
            </p>
          </div>

          {archivadas.length === 0 ? (
            <div className="text-center py-16 text-gray-400 dark:text-zinc-500 text-sm">No hay propuestas esperando respuesta.</div>
          ) : archivadasFiltradas.length === 0 ? (
            <div className="text-center py-16 text-gray-400 dark:text-zinc-500 text-sm">Ningún resultado con esos filtros.</div>
          ) : (
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-sm overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-zinc-800/60 text-gray-500 dark:text-zinc-400 text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3 text-left">Cliente</th>
                    <th className="px-5 py-3 text-left">Destino</th>
                    <th className="px-5 py-3 text-left">Fechas</th>
                    <th className="px-5 py-3 text-left">Tipo</th>
                    <th className="px-5 py-3 text-left">Hospedaje</th>
                    <th className="px-5 py-3 text-left">Total</th>
                    <th className="px-5 py-3 text-left"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-zinc-800">
                  {archivadasFiltradas.map(p => {
                    const hospedajes = p.hospedajes_detalle || []
                    const tipo = etiquetaTipo(p.tipo_propuesta)
                    return (
                      <tr key={p.id} className="hover:bg-gray-50 dark:hover:bg-zinc-800/50">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${ESTADO_COLOR.archivada}`} />
                            <div className="min-w-0">
                              <p className="font-medium text-gray-900 dark:text-zinc-100 text-sm truncate">{p.cliente_nombre || '–'}</p>
                              {p.cliente_whatsapp && (
                                <a href={`https://wa.me/${p.cliente_whatsapp}`} target="_blank" rel="noopener noreferrer"
                                  className="text-green-600 dark:text-green-400 hover:underline text-xs"><IcTxt n="chat" />{p.cliente_whatsapp}</a>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-gray-700 dark:text-zinc-300 max-w-[200px]">
                          <p className="truncate">{destinoPropuesta(p) || '–'}</p>
                        </td>
                        <td className="px-5 py-3 text-gray-500 dark:text-zinc-400 text-xs whitespace-nowrap">
                          {fechasViaje(p) || '–'}
                        </td>
                        <td className="px-5 py-3">
                          <span className={`text-xs font-medium px-2 py-1 rounded-full whitespace-nowrap ${tipo.color}`}>{tipo.label}</span>
                        </td>
                        <td className="px-5 py-3 text-gray-700 dark:text-zinc-300 text-xs max-w-[160px]">
                          {hospedajes.length === 0 && '–'}
                          {hospedajes.length >= 1 && <span className="truncate block">{hospedajes[0].nombre}</span>}
                        </td>
                        <td className="px-5 py-3 text-gray-700 dark:text-zinc-300 text-xs font-medium whitespace-nowrap">
                          {textoTotal(p)}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-3">
                            <button
                              onClick={() => cambiarEstado(p.id, 'enviada')}
                              disabled={procesandoId === p.id}
                              className="text-xs font-semibold text-yellow-600 dark:text-yellow-400 hover:text-yellow-700 dark:hover:text-yellow-300 disabled:opacity-50 whitespace-nowrap"
                            >
                              Volver a enviada
                            </button>
                            <button
                              onClick={() => cambiarEstado(p.id, 'rechazada')}
                              disabled={procesandoId === p.id}
                              className="text-xs font-semibold text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 disabled:opacity-50 whitespace-nowrap"
                            >
                              Rechazada
                            </button>
                            <button
                              onClick={() => cambiarEstado(p.id, 'cerrada')}
                              disabled={procesandoId === p.id}
                              className="text-xs font-semibold text-green-600 dark:text-green-400 hover:text-green-700 dark:hover:text-green-300 disabled:opacity-50 whitespace-nowrap"
                            >
                              Confirmada
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {cerrandoPropuesta && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => !generandoCierre && setCerrandoPropuesta(null)}>
          <div className={`bg-white dark:bg-zinc-900 rounded-2xl p-6 w-full ${estado === 'cerrada' ? 'max-w-[1600px]' : 'max-w-lg'} max-h-[95vh] overflow-y-auto`} onClick={e => e.stopPropagation()}>
           <div className="space-y-4">
            <div>
              <h3 className="font-bold text-gray-900 dark:text-zinc-100">
                {estado === 'enviada' ? `Confirmar selección de ${cerrandoPropuesta.cliente_nombre}` : `Propuesta de ${cerrandoPropuesta.cliente_nombre}`}
              </h3>
              <p className="text-xs text-gray-500 dark:text-zinc-400 mt-1">
                {estado === 'enviada' ? 'Confirmá lo que eligió el cliente para generar el PDF de cierre y pasarla a archivadas, esperando su respuesta final.' : 'Datos con los que quedó cerrada esta propuesta.'}
              </p>
            </div>

            <div className={estado === 'cerrada' ? 'grid grid-cols-3 gap-6' : 'space-y-4'}>
            <div className={`space-y-4 ${estado === 'cerrada' ? 'min-w-0' : ''}`}>

            {/* Cliente: no hay nada que elegir, se muestra ya confirmado */}
            <div className="bg-gray-50 dark:bg-zinc-800/50 rounded-xl p-3">
              <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-zinc-300">
                <span className="text-green-600 dark:text-green-400">✓</span>
                <span className="font-medium">{cerrandoPropuesta.cliente_nombre}</span>
                {cerrandoPropuesta.cliente_whatsapp && <span className="text-xs text-gray-400 dark:text-zinc-500">· {cerrandoPropuesta.cliente_whatsapp}</span>}
              </div>
              {estado === 'enviada' && !cerrandoPropuesta.cliente_whatsapp && (() => {
                const elegido = contactos.find(c => c.whatsapp === soloDigitos(whatsappCliente))
                return (
                  <div className="mt-3">
                    <label className="text-xs text-gray-500 dark:text-zinc-400 mb-1 block">WhatsApp del cliente</label>
                    <input value={whatsappCliente} onChange={e => { setWhatsappCliente(e.target.value); setErrorCierre('') }}
                      placeholder="Buscar por nombre o número"
                      className="w-full border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400" />
                    {!elegido && contactos.length > 0 && (
                      <div className="mt-1 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 rounded-xl divide-y divide-gray-100 dark:divide-zinc-800 overflow-hidden">
                        {contactos.map(c => (
                          <button key={c.whatsapp} type="button" onClick={() => { setWhatsappCliente(c.whatsapp); setErrorCierre('') }}
                            className="w-full flex items-center justify-between gap-3 px-3 py-2 text-left hover:bg-gray-50 dark:hover:bg-zinc-800">
                            <span className="text-sm text-gray-800 dark:text-zinc-200 truncate">{c.nombre || 'Sin nombre'}</span>
                            <span className="text-xs text-gray-400 dark:text-zinc-500 font-mono">{c.whatsapp}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    <p className="text-[11px] text-gray-400 dark:text-zinc-500 mt-1">
                      {elegido
                        ? `Contacto del CRM: ${elegido.nombre || 'Sin nombre'}`
                        : 'Obligatorio. Con el número, la propuesta queda en la ficha del cliente.'}
                    </p>
                  </div>
                )
              })()}
            </div>

            {/* Vuelo elegido por el cliente — seleccionable si se cargó mas de una
                opción (igual que el hospedaje), de lo contrario solo se muestra. */}
            {vuelosOpciones.length > 0 && (
              <div>
                <p className="text-xs text-gray-500 dark:text-zinc-400 mb-2">
                  {estado === 'enviada' && vuelosOpciones.length > 1 ? 'Vuelo que eligió el cliente' : 'Vuelo'}
                </p>
                <div className="space-y-2">
                  {vuelosOpciones.map((v, i) => {
                    const seleccionado = vueloIdx === i
                    const Elemento = estado === 'enviada' ? 'button' : 'div'
                    const ida = resumenTramo(v.ida_fecha, v.origen_ciudad, v.origen_codigo, v.ida_sale, v.destino_ciudad, v.destino_codigo, v.ida_llega, v.ida_escala_ciudad, v.ida_escala_codigo, v.ida_escala_llega, v.ida_escala_sale)
                    const vuelta = resumenTramo(v.vuelta_fecha, v.destino_ciudad, v.destino_codigo, v.vuelta_sale, v.origen_ciudad, v.origen_codigo, v.vuelta_llega, v.vuelta_escala_ciudad, v.vuelta_escala_codigo, v.vuelta_escala_llega, v.vuelta_escala_sale)
                    return (
                      <Elemento key={i} type={estado === 'enviada' ? 'button' : undefined}
                        onClick={estado === 'enviada' ? () => setVueloIdx(i) : undefined}
                        className={`w-full border rounded-xl p-2.5 text-left transition-colors space-y-1 ${
                          seleccionado ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10' : 'border-gray-200 dark:border-zinc-700'
                        } ${estado === 'enviada' ? 'hover:border-brand-300' : ''}`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1 space-y-0.5">
                            {ida && <p className="text-xs text-gray-600 dark:text-zinc-300">IDA: {ida}</p>}
                            {vuelta && <p className="text-xs text-gray-600 dark:text-zinc-300">VUELTA: {vuelta}</p>}
                          </div>
                          {seleccionado && <span className="text-brand-600 dark:text-brand-400 text-sm flex-shrink-0">✓</span>}
                        </div>
                      </Elemento>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Hospedaje elegido por el cliente — seleccionable si todavia esta
                enviada, de lo contrario solo se muestra el que quedo elegido.
                Agrupados por destino (h.destino, cargado desde el Generador):
                si el viaje visita varios, cada uno tiene su propio título y su
                propia elección independiente — no es una sola elección para
                toda la propuesta. */}
            {hospedajesOpciones.length > 0 && (
              <div className="space-y-4">
                {gruposHospedajesPorDestino.map(grupo => (
                  <div key={grupo.destino || '__sin_destino'}>
                    {gruposHospedajesPorDestino.length > 1 && (
                      <p className="text-xs font-semibold text-gray-700 dark:text-zinc-200 mb-1">
                        {grupo.destino || 'Sin destino'}
                      </p>
                    )}
                    <p className="text-xs text-gray-500 dark:text-zinc-400 mb-2">
                      {estado === 'enviada' && grupo.opciones.length > 1 ? 'Hospedaje que eligió el cliente' : 'Hospedaje'}
                    </p>
                    <div className="space-y-2">
                      {grupo.opciones.map(({ h, i }, idxEnGrupo) => {
                        // Por default entra seleccionado el primero de cada
                        // destino (idx 0) — pero se puede destildar (queda -1,
                        // "sin hospedaje confirmado en este destino") aunque
                        // sea la única opción, no solo cuando hay varias.
                        const idxActual = hospedajeIdxPorDestino[grupo.destino] ?? 0
                        const seleccionado = idxActual === idxEnGrupo
                        const Elemento = estado === 'enviada' ? 'button' : 'div'
                        return (
                          <Elemento key={i} type={estado === 'enviada' ? 'button' : undefined}
                            onClick={estado === 'enviada' ? () => setHospedajeIdxPorDestino(prev => ({
                              ...prev,
                              [grupo.destino]: seleccionado ? -1 : idxEnGrupo,
                            })) : undefined}
                            className={`w-full flex items-center gap-3 border rounded-xl p-2.5 text-left transition-colors ${
                              seleccionado ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10' : 'border-gray-200 dark:border-zinc-700'
                            } ${estado === 'enviada' ? 'hover:border-brand-300' : ''}`}>
                            <div className="w-12 h-12 rounded-lg overflow-hidden bg-gray-100 dark:bg-zinc-800 flex-shrink-0">
                              {h.imagen && <img src={h.imagen} alt="" className="w-full h-full object-cover" />}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-gray-800 dark:text-zinc-200 truncate">{h.nombre}</p>
                              <p className="text-xs text-gray-400 dark:text-zinc-500">
                                {esGrupo
                                  ? `Grupo ${formatPrecio(totalFamilias(h), monedaPago)} · ${(h.valores_familia || []).map((v, f) => `F${f + 1} ${formatearNumero(v)}`).join(' · ')}`
                                  : <>{formatPrecio(h.precio, h.moneda === 'ARS' ? 'ARS' : 'BRL')}{h.precio_publico === false ? ' (privada)' : ''}</>}
                              </p>
                            </div>
                            {seleccionado && <span className="text-brand-600 dark:text-brand-400 text-sm flex-shrink-0">✓</span>}
                          </Elemento>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Traslados */}
            <div>
              <p className="text-xs text-gray-500 dark:text-zinc-400 mb-2">
                ¿Incluye traslados?
                {trasladoRuta && <span className="font-normal text-gray-400 dark:text-zinc-500"> ({trasladoRuta})</span>}
              </p>
              {estado === 'enviada' ? (
                <div className="flex gap-2">
                  <button type="button" onClick={() => setTrasladosIncluidos(true)}
                    className={`text-sm px-4 py-2 rounded-xl border transition-colors ${
                      trasladosIncluidos ? 'bg-brand-600 border-brand-600 text-white' : 'border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-300 hover:border-brand-300'
                    }`}>
                    Sí
                  </button>
                  <button type="button" onClick={() => setTrasladosIncluidos(false)}
                    className={`text-sm px-4 py-2 rounded-xl border transition-colors ${
                      !trasladosIncluidos ? 'bg-brand-600 border-brand-600 text-white' : 'border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-300 hover:border-brand-300'
                    }`}>
                    No
                  </button>
                </div>
              ) : (
                <p className="text-sm text-gray-700 dark:text-zinc-300">{trasladosIncluidos ? 'Sí' : 'No'}</p>
              )}
            </div>

            {/* Equipaje opcional: puede haber más de una opción cargada en el
                Generador (ej. carry on extra + valija 23 extra) — se marca acá
                cuál confirmó el cliente por mensaje después de la primer
                propuesta, para que se sume al total y quede en el PDF de cierre. */}
            {extrasVuelo.length > 0 && (
              <div>
                <p className="text-xs text-gray-500 dark:text-zinc-400 mb-2">
                  {estado === 'enviada' ? 'Equipaje opcional que confirmó el cliente' : 'Equipaje opcional confirmado'}
                </p>
                <div className="space-y-2">
                  {extrasVuelo.map((ex, i) => {
                    const elegido = estado === 'enviada' ? equipajeOpcionalElegido.includes(i) : true
                    const tipoLabel = EQUIPAJE_LABELS[ex.tipo === 'valija23' ? 'valija23' : 'carryOn']
                    const precioTxt = ex.precio ? `${ex.moneda === 'USD' ? 'U$D' : 'ARS$'} ${formatearNumero(ex.precio)}` : ''
                    const Elemento = estado === 'enviada' ? 'button' : 'div'
                    return (
                      <Elemento key={i} type={estado === 'enviada' ? 'button' : undefined}
                        onClick={estado === 'enviada' ? () => setEquipajeOpcionalElegido(prev => elegido ? prev.filter(x => x !== i) : [...prev, i]) : undefined}
                        className={`w-full flex items-center gap-2 border rounded-xl p-2.5 text-left transition-colors ${
                          elegido ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10' : 'border-gray-200 dark:border-zinc-700'
                        } ${estado === 'enviada' ? 'hover:border-brand-300' : ''}`}>
                        <span className={elegido ? 'text-brand-600 dark:text-brand-400 text-sm' : 'text-gray-300 dark:text-zinc-600 text-sm'}>{elegido ? '✓' : '○'}</span>
                        <span className="text-sm font-medium text-gray-800 dark:text-zinc-200">{ex.cantidad} {tipoLabel} OPCIONAL</span>
                        {precioTxt && <span className="text-xs text-gray-400 dark:text-zinc-500 ml-auto">{precioTxt}</span>}
                      </Elemento>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Combinada: cada transfer tiene su propio tramo salida -> destino
                (distinto al fijo aeropuerto-hotel de la simple) — se listan todos
                juntos como chequeo general antes de cerrar. */}
            {trayectosTransfer.length > 0 && (
              <div className="bg-gray-50 dark:bg-zinc-800/50 rounded-xl p-3 space-y-1.5">
                <p className="text-xs text-gray-500 dark:text-zinc-400 mb-1">Transfers</p>
                {trayectosTransfer.map((d, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs text-gray-600 dark:text-zinc-300">
                    <span className="text-green-600 dark:text-green-400">✓</span>
                    <span className="font-medium">{d.salida || '—'} → {d.destino || '—'}</span>
                  </div>
                ))}
              </div>
            )}

            </div>

            <div className={`space-y-4 ${estado === 'cerrada' ? 'min-w-0' : ''}`}>

            {/* Seguro de viaje */}
            <div>
              <p className="text-xs text-gray-500 dark:text-zinc-400 mb-2">¿Incluye seguro de viaje?</p>
              {estado === 'enviada' ? (
                <div className="flex gap-2">
                  <button type="button" onClick={() => setSeguroViaje(true)}
                    className={`text-sm px-4 py-2 rounded-xl border transition-colors ${
                      seguroViaje ? 'bg-brand-600 border-brand-600 text-white' : 'border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-300 hover:border-brand-300'
                    }`}>
                    Sí
                  </button>
                  <button type="button" onClick={() => setSeguroViaje(false)}
                    className={`text-sm px-4 py-2 rounded-xl border transition-colors ${
                      !seguroViaje ? 'bg-brand-600 border-brand-600 text-white' : 'border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-300 hover:border-brand-300'
                    }`}>
                    No
                  </button>
                  {seguroViaje && (
                    <input type="text" inputMode="numeric" value={formatearMiles(seguroViajeValor)} onChange={e => setSeguroViajeValor(soloDigitos(e.target.value))}
                      placeholder="Valor del seguro"
                      className="flex-1 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400" />
                  )}
                </div>
              ) : (
                <p className="text-sm text-gray-700 dark:text-zinc-300">
                  {seguroViaje ? `Sí${seguroViajeValor ? ` — ${formatPrecio(seguroViajeValor, monedaPago)}` : ''}` : 'No'}
                </p>
              )}
            </div>

            {/* Pago: el total sale solo (precio del hospedaje elegido, o la suma en
                combinada) — lo unico que se carga a mano es cuanto ya pagó el
                cliente, el saldo se calcula solo. */}
            <div className="bg-gray-50 dark:bg-zinc-800/50 rounded-xl p-3 space-y-2">
              <p className="text-xs text-gray-500 dark:text-zinc-400">Pago</p>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] text-gray-400 dark:text-zinc-500 mb-1 block">Saldo</label>
                  <p className="text-sm font-medium text-gray-800 dark:text-zinc-200">{formatPrecio(saldoPago, monedaPago)}</p>
                </div>
                <div>
                  <label className="text-[10px] text-gray-400 dark:text-zinc-500 mb-1 block">Pago inicial</label>
                  {estado === 'enviada' ? (
                    <input type="text" inputMode="numeric" value={formatearMiles(sena)} onChange={e => setSena(soloDigitos(e.target.value))} placeholder="0"
                      className="w-full border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400" />
                  ) : (
                    <p className="text-sm text-gray-700 dark:text-zinc-300">{formatPrecio(sena, monedaPago)}</p>
                  )}
                </div>
                <div>
                  <label className="text-[10px] text-gray-400 dark:text-zinc-500 mb-1 block">Valor total</label>
                  <p className="text-sm font-medium text-gray-800 dark:text-zinc-200">{formatPrecio(totalPago, monedaPago)}</p>
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-gray-500 dark:text-zinc-400 mb-1 block">Vencimiento del saldo</label>
                {estado === 'enviada' ? (
                  <input type="date" value={vencimiento} onChange={e => setVencimiento(e.target.value)}
                    className="w-full border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400" />
                ) : (
                  <p className="text-sm text-gray-700 dark:text-zinc-300">{vencimiento ? new Date(vencimiento + 'T00:00:00').toLocaleDateString('es-AR') : 'No definido'}</p>
                )}
              </div>
              <div>
                <label className="text-xs text-gray-500 dark:text-zinc-400 mb-1 block">Valor congelado en reales (opcional)</label>
                {estado === 'enviada' ? (
                  <input type="text" inputMode="numeric" value={formatearMiles(valorCongeladoBrl)} onChange={e => setValorCongeladoBrl(soloDigitos(e.target.value))} placeholder="R$"
                    className="w-full border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400" />
                ) : (
                  <p className="text-sm text-gray-700 dark:text-zinc-300">{valorCongeladoBrl ? `R$ ${formatearNumero(valorCongeladoBrl)}` : 'No definido'}</p>
                )}
              </div>
            </div>

            {/* Documentos: dato publico (el link/archivo termina siendo lo que
                el cliente usa para el check-in), va del lado izquierdo con el
                resto de lo que recibe — no es informacion interna. */}
            {estado === 'cerrada' && (
              <>
                <div className="bg-gray-50 dark:bg-zinc-800/50 rounded-xl p-3 space-y-2">
                  <p className="text-xs text-gray-500 dark:text-zinc-400 font-medium">Aéreos</p>
                  <div className="flex items-center gap-2">
                    <input value={aereoLink} onChange={e => setAereoLink(e.target.value)} onBlur={() => guardarCampoDocumento('aereo_link', aereoLink)}
                      placeholder="Link a la reserva/aerolínea"
                      className="flex-1 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400" />
                    {aereoLink.trim() && (
                      <a href={normalizarUrl(aereoLink)} target="_blank" rel="noopener noreferrer"
                        className="flex-shrink-0 text-xs font-medium text-brand-600 dark:text-brand-400 hover:text-brand-800 dark:hover:text-brand-300 border border-brand-200 dark:border-brand-800 rounded-lg px-2.5 py-2">
                        Abrir ↗
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <label className={`text-xs font-medium cursor-pointer ${aereoPdfUrl ? 'text-emerald-600 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300' : 'text-brand-600 dark:text-brand-400 hover:text-brand-800 dark:hover:text-brand-300'}`}>
                      {subiendoDocumento === 'aereo' ? 'Subiendo...' : (aereoPdfUrl ? '✓ PDF cargado — cambiar' : '+ Subir PDF')}
                      <input type="file" accept="application/pdf" className="hidden" disabled={subiendoDocumento === 'aereo'}
                        onChange={e => subirDocumento('aereo', e.target.files[0])} />
                    </label>
                    {aereoPdfUrl && (
                      <a href={aereoPdfUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-gray-500 dark:text-zinc-400 hover:underline">Ver PDF</a>
                    )}
                  </div>
                </div>

                <div className="bg-gray-50 dark:bg-zinc-800/50 rounded-xl p-3 space-y-2">
                  <p className="text-xs text-gray-500 dark:text-zinc-400 font-medium">Hospedaje</p>
                  <div className="flex items-center gap-2">
                    <input value={hospedajeLink} onChange={e => setHospedajeLink(e.target.value)} onBlur={() => guardarCampoDocumento('hospedaje_link', hospedajeLink)}
                      placeholder="Link a la reserva del hospedaje"
                      className="flex-1 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400" />
                    {hospedajeLink.trim() && (
                      <a href={normalizarUrl(hospedajeLink)} target="_blank" rel="noopener noreferrer"
                        className="flex-shrink-0 text-xs font-medium text-brand-600 dark:text-brand-400 hover:text-brand-800 dark:hover:text-brand-300 border border-brand-200 dark:border-brand-800 rounded-lg px-2.5 py-2">
                        Abrir ↗
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <label className={`text-xs font-medium cursor-pointer ${hospedajeVoucherUrl ? 'text-emerald-600 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300' : 'text-brand-600 dark:text-brand-400 hover:text-brand-800 dark:hover:text-brand-300'}`}>
                      {subiendoDocumento === 'voucher' ? 'Subiendo...' : (hospedajeVoucherUrl ? '✓ Voucher cargado — cambiar' : '+ Subir voucher')}
                      <input type="file" accept="application/pdf,image/*" className="hidden" disabled={subiendoDocumento === 'voucher'}
                        onChange={e => subirDocumento('voucher', e.target.files[0])} />
                    </label>
                    {hospedajeVoucherUrl && (
                      <a href={hospedajeVoucherUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-gray-500 dark:text-zinc-400 hover:underline">Ver voucher</a>
                    )}
                  </div>
                </div>
              </>
            )}

            {errorCierre && <p className="text-xs text-red-500">{errorCierre}</p>}

            </div>

            {estado === 'cerrada' && (
              <div className="min-w-0 space-y-4 bg-blue-50/70 dark:bg-blue-500/[0.06] border border-blue-100 dark:border-blue-900/40 rounded-2xl p-4">
                <div>
                  <p className="text-sm font-semibold text-blue-900 dark:text-blue-300">Datos internos</p>
                  <p className="text-xs text-blue-700/70 dark:text-blue-400/70 mt-0.5">Uso interno — no se le envían al cliente en el PDF de cierre.</p>
                </div>

                {/* Costos: neto vs. venta de cada item — el mismo dato que ya
                    se carga en el Generador/cierre, movido aca para no
                    mezclarlo con lo que se le muestra al cliente del otro lado. */}
                <div className="bg-white/70 dark:bg-zinc-900/40 rounded-xl p-3 space-y-1.5">
                  <p className="text-xs text-gray-500 dark:text-zinc-400 font-medium mb-1">Costos (neto / venta)</p>
                  {(vuelo.costo_neto || vuelo.venta) && (
                    <p className="text-xs text-gray-600 dark:text-zinc-300">
                      Vuelo — {vuelo.costo_neto && `Neto: ${formatearNumero(vuelo.costo_neto)}`}
                      {vuelo.costo_neto && vuelo.venta && ' · '}
                      {vuelo.venta && `Venta: ${formatearNumero(vuelo.venta)}`}
                    </p>
                  )}
                  {(vuelo.traslado_costo_neto || vuelo.traslado_venta) && (
                    <p className="text-xs text-gray-600 dark:text-zinc-300">
                      Traslado — {vuelo.traslado_costo_neto && `Neto: ${formatearNumero(vuelo.traslado_costo_neto)}`}
                      {vuelo.traslado_costo_neto && vuelo.traslado_venta && ' · '}
                      {vuelo.traslado_venta && `Venta: ${formatearNumero(vuelo.traslado_venta)}`}
                    </p>
                  )}
                  {hospedajesElegidos.map((h, i) => {
                    const venta = esGrupo ? totalFamilias(h) : h.precio
                    if (!h.costo_interno && !venta) return null
                    return (
                      <p key={i} className="text-xs text-gray-600 dark:text-zinc-300">
                        Hospedaje{h.destino ? ` (${h.destino})` : ''} — {h.costo_interno && `Neto: ${formatearNumero(h.costo_interno)}`}
                        {h.costo_interno && venta ? ' · ' : ''}
                        {venta ? `${esGrupo ? 'Venta del grupo' : 'Venta'}: ${formatearNumero(venta)}` : ''}
                      </p>
                    )
                  })}
                  {trayectosTransfer.map((d, i) => (
                    (d.valor_agencia_traslado || d.valor_cliente_traslado) && (
                      <p key={i} className="text-xs text-gray-600 dark:text-zinc-300">
                        {d.salida || '—'} → {d.destino || '—'} — {d.valor_agencia_traslado && `Neto: ${formatearNumero(d.valor_agencia_traslado)}`}
                        {d.valor_agencia_traslado && d.valor_cliente_traslado && ' · '}
                        {d.valor_cliente_traslado && `Venta: ${formatearNumero(d.valor_cliente_traslado)}`}
                      </p>
                    )
                  ))}
                  {(gastoNetoTotal > 0 || valorVentaTotalInterno > 0) && (
                    <div className="flex items-center justify-between border-t border-gray-200 dark:border-zinc-700 mt-2 pt-2">
                      <p className="text-xs font-semibold text-gray-700 dark:text-zinc-200">Gasto neto total: {formatearNumero(gastoNetoTotal)}</p>
                      <p className="text-xs font-semibold text-gray-700 dark:text-zinc-200">Valor de venta: {formatearNumero(valorVentaTotalInterno)}</p>
                    </div>
                  )}
                </div>

                {/* Paseos y contacto operativo: campos nuevos, se cargan solo
                    aca (no existen en el Generador ni se le envian al cliente). */}
                <div className="space-y-2">
                  <label className="text-xs text-gray-500 dark:text-zinc-400 mb-1 block">Paseos incluidos</label>
                  <textarea value={paseosNotas} onChange={e => setPaseosNotas(e.target.value)} onBlur={() => guardarCampoDocumento('paseos_notas', paseosNotas)}
                    placeholder="Ej: City tour Recife, paseo de buggy en Maragogi..." rows={2}
                    className="w-full border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 resize-none" />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-gray-500 dark:text-zinc-400 mb-1 block">Teléfono cliente</label>
                    <input value={telefonoInterno} onChange={e => setTelefonoInterno(e.target.value)} onBlur={() => guardarCampoDocumento('telefono_interno', telefonoInterno)}
                      placeholder="Chofer, guía, hotel..."
                      className="w-full border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400" />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 dark:text-zinc-400 mb-1 block">Fecha de cierre</label>
                    <p className="text-sm text-gray-700 dark:text-zinc-300 px-3 py-2">
                      {cerrandoPropuesta.cerrada_at ? new Date(cerrandoPropuesta.cerrada_at).toLocaleDateString('es-AR') : '—'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button onClick={() => setCerrandoPropuesta(null)} disabled={generandoCierre}
                className="text-sm text-gray-500 dark:text-zinc-400 hover:text-gray-700 dark:hover:text-zinc-200 disabled:opacity-50">
                {estado === 'enviada' ? 'Cancelar' : 'Cerrar'}
              </button>
              {estado === 'enviada' ? (
                <button onClick={confirmarCierre} disabled={generandoCierre}
                  className="bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl disabled:opacity-50">
                  {generandoCierre ? 'Generando...' : 'Generar y archivar'}
                </button>
              ) : (
                <button onClick={descargarDetallesYServicios} disabled={generandoCierre}
                  title="Resumen corto para mandar después de cerrar: qué ya compró + saldo pendiente + observaciones"
                  className="bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl disabled:opacity-50">
                  {generandoCierre ? 'Generando...' : 'Detalles y Servicios'}
                </button>
              )}
            </div>
           </div>
          </div>
        </div>
      )}
    </div>
  )
}
