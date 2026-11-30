import { Fragment, useState, useEffect, useRef, useMemo } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import MediaMensaje, { textoVisible } from '../../../components/crm/MediaMensaje.jsx'
import DatosDeLaConversacion from '../../../components/crm/DatosDeLaConversacion.jsx'
import NotasRapidas from '../../../components/crm/NotasRapidas.jsx'
import ArchivosCompartidos from '../../../components/crm/ArchivosCompartidos.jsx'
import SelectorEmojis, { REACCIONES } from '../../../components/crm/SelectorEmojis.jsx'
import { extraerDatosViaje, edadesATexto } from '../../../../supabase/functions/_shared/datosViaje.ts'
import { supabase, conversacionesApi, mensajesApi, leadsApi, usuariosAdminApi, respuestasRapidasApi, parcerosApi, clientesApi, reservasClienteApi, reservasApi, propuestasApi, excursionesApi, enviarWhatsApp, enviarReaccionWhatsApp, subirAdjuntoCRM, bajarAdjuntoRespuesta, sincronizarWhatsApp, botApi } from '../../../lib/supabase.js'
import { primerNombre, resolverCampos, hayCampoPendiente, buscarRespuestas, atajoEnCursor } from '../../../lib/respuestasRapidas.js'
import { LIMITE_ADJUNTO_MB, NOMBRE_TIPO_ADJUNTO, tipoAdjunto, formatoTamano } from '../../../lib/adjuntosWhatsapp.js'
import Recorder from 'opus-recorder'
import ModalNuevaReserva from '../../../components/ui/ModalNuevaReserva.jsx'
import { nivelEspera } from '../../../lib/alertasEspera.js'
import { setConversacionAbierta } from '../../../lib/avisosMensajes.js'
import Ic, { IcGrande } from '../../../components/admin/dashboard/Ic.jsx'
import { avisar } from '../../../components/ui/Avisos.jsx'
import { BotonFormulario, PanelPlantillas } from '../../../components/crm/EnviosEspeciales.jsx'
import FichaPersona from '../../../components/ficha/FichaPersona.jsx'
import { textoErrorEnvio as textoFallo } from '../../../../supabase/functions/_shared/estadoEnvio.ts'

// Conversaciones que se dibujan por tanda en la lista (ver alBajarEnLista)
const TANDA_LISTA = 100

// Mover un lead a mano a otro embudo (el chat detectó mal, o el contacto cambió de idea):
// entra a la primera etapa de ese embudo, igual que cuando el asistente lo clasifica solo.
const NOMBRE_GRUPO = { paquetes: 'Paquetes', paseos: 'Paseos' }
const ETAPA_INICIAL_GRUPO = { paquetes: 'nuevo', paseos: 'paseos_contacto_inicial' }

const ETIQUETAS = {
  lead:        { label: 'Lead',        color: 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400',    dot: 'bg-blue-500',   creaLead: true  },
  interesado:  { label: 'Interesado',  color: 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400',  dot: 'bg-amber-400',  creaLead: false },
  cliente:     { label: 'Cliente',     color: 'bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-400',  dot: 'bg-green-500',  creaLead: false },
  no_interesa: { label: 'No interesa', color: 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400',      dot: 'bg-red-400',    creaLead: false },
  // Mueve al lead a "Ya pagó, reserva confirmada" en el embudo de Paquetes
  // (trigger conversaciones_etiqueta_pago, ver migraciones
  // 20260929100000_etiqueta_pago_mueve_lead.sql y
  // 20260929110000_eliminar_etapa_activacion_pago.sql) — creaLead:true para
  // que haya un lead al que mover aunque todavía no tuviera ninguna etiqueta.
  pago:        { label: 'Pago',        color: 'bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-400', dot: 'bg-purple-500', creaLead: true  },
}

// El cuadro del mensaje crece con el texto hasta casi la mitad de la pantalla (pedido de
// Cristian, 2026-10-24); pasado eso aparece la barra lateral para subir y bajar.
function ajustarAltoMensaje(campo) {
  if (!campo) return
  const maximo = Math.max(120, Math.round(window.innerHeight * 0.45))
  campo.style.height = 'auto'
  campo.style.height = Math.min(campo.scrollHeight, maximo) + 'px'
  campo.style.overflowY = campo.scrollHeight > maximo ? 'auto' : 'hidden'
}

// Nombre que se ve en el chat: el agendado en la ficha (lo copia la base desde leads.nombre,
// ver migración 20261024100000) y, si no hay, el del perfil de WhatsApp (pedido de Cristian, 2026-10-24).
function nombreChat(conv) {
  return conv?.nombre_agendado || conv?.contacto_nombre
}

// Orden de la lista, como WhatsApp: arriba el chat con el mensaje más reciente, sea del cliente, de
// una persona del equipo, del asistente o una plantilla, sin excepción (también el que está abierto).
// Pedido de Cristian, 2026-11-02 (por el cliente) y corregido 2026-11-07: también tiene que subir
// cuando responde el equipo.
const msDe = (ts) => (ts ? Date.parse(ts) || 0 : 0)
function porActividad(a, b) {
  return (msDe(b.ultimo_mensaje_at) - msDe(a.ultimo_mensaje_at))
    || (msDe(b.ultimo_entrante_at) - msDe(a.ultimo_entrante_at))
}

function formatTiempo(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  const mins = Math.floor((Date.now() - d) / 60000)
  if (mins < 1) return 'ahora'
  if (mins < 60) return `${mins}m`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h`
  return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })
}

function formatHora(ts) {
  if (!ts) return ''
  return new Date(ts).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
}

// Día de un mensaje (en la hora de la computadora), para separar el chat por días
// como WhatsApp: "Hoy", "Ayer" y después la fecha. El año solo si no es el actual.
function claveDia(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}
// Fecha (AAAA-MM-DD) de un instante en hora de Brasil, para comparar con los filtros de fecha
function diaBrasil(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-CA', { timeZone: 'America/Recife' })
}

function etiquetaDia(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  const hoy = new Date()
  const ayer = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1)
  if (claveDia(d) === claveDia(hoy)) return 'Hoy'
  if (claveDia(d) === claveDia(ayer)) return 'Ayer'
  return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'long', ...(d.getFullYear() !== hoy.getFullYear() ? { year: 'numeric' } : {}) })
}

// Segundos a "mm:ss", para el cronómetro de grabación y el audio a revisar.
function mmss(segundos) {
  const s = Math.max(0, Math.floor(segundos))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

// Estado de entrega de un mensaje saliente, tal como lo informa Meta. Los
// mensajes anteriores a este aviso no tienen estado: se muestran como enviados.
function EstadoMensaje({ msg }) {
  if (msg.id?.toString().startsWith('temp-')) {
    return <Ic n="clock" className="inline-block h-3 w-3" />
  }
  const hora = msg.estado_envio_at ? formatHora(msg.estado_envio_at) : ''
  const ESTADOS = {
    fallido: { icono: 'alert', clase: 'text-red-500 dark:text-red-300', titulo: 'No entregado' },
    leido: { icono: 'checks', clase: 'text-sky-500 dark:text-sky-300', titulo: `Leído ${hora}`.trim() },
    entregado: { icono: 'checks', clase: 'text-zinc-700 dark:text-sky-200', titulo: `Entregado ${hora}`.trim() },
    enviado: { icono: 'check', clase: 'text-zinc-700 dark:text-sky-200', titulo: 'Enviado' },
  }
  const est = ESTADOS[msg.estado_envio] || ESTADOS.enviado
  return (
    <span className={`inline-block ${est.clase}`} title={est.titulo}>
      <Ic n={est.icono} className="h-4 w-4 align-[-3px]" />
    </span>
  )
}

// Resumen de un mensaje citado ("Responder"): su texto o, si es un archivo sin texto, qué es
const RESUMEN_MEDIA = { image: '📷 Foto', video: '🎥 Video', audio: '🎤 Audio', document: '📄 Documento', sticker: 'Sticker' }
function resumenCita(msg) {
  if (!msg) return 'Mensaje'
  return textoVisible(msg) || (msg.tipo === 'document' && msg.media_nombre ? `📄 ${msg.media_nombre}` : RESUMEN_MEDIA[msg.tipo]) || msg.texto || 'Mensaje'
}

// Acciones al lado de cada globo (aparecen al pasar el mouse): reaccionar 😊 y responder ↩.
// Solo en mensajes que llegaron o salieron por WhatsApp (tienen wa_message_id): los
// importados de Kommo no se pueden citar ni reaccionar.
function AccionesMensaje({ msg, alinearDerecha, onResponder, onReaccionar }) {
  const [menu, setMenu] = useState(null) // null | 'rapidas' | 'todas'
  const ref = useRef(null)
  useEffect(() => {
    if (menu !== 'rapidas') return
    const afuera = e => { if (ref.current && !ref.current.contains(e.target)) setMenu(null) }
    document.addEventListener('mousedown', afuera)
    return () => document.removeEventListener('mousedown', afuera)
  }, [menu])
  if (!msg.wa_message_id || String(msg.id).startsWith('temp-')) return null
  const claseBoton = 'shrink-0 rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-300'
  function elegir(emoji) {
    setMenu(null)
    onReaccionar(msg, emoji)
  }
  return (
    <div ref={ref} className={`relative flex shrink-0 items-center transition-opacity ${menu ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'}`}>
      <button onClick={() => setMenu(menu ? null : 'rapidas')} title="Reaccionar" aria-label="Reaccionar" className={claseBoton}>
        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M8.5 14.5a4.5 4.5 0 007 0M9 9.5h.01M15 9.5h.01" /></svg>
      </button>
      <button onClick={() => onResponder(msg)} title="Responder" aria-label="Responder" className={claseBoton}>
        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 016 6v5" /></svg>
      </button>
      {menu === 'rapidas' && (
        <div className={`absolute bottom-full z-30 mb-1 flex items-center gap-0.5 rounded-full border border-gray-200 bg-white px-1.5 py-1 shadow-lg dark:border-zinc-700 dark:bg-zinc-900 ${alinearDerecha ? 'right-0' : 'left-0'}`}>
          {REACCIONES.map(e => (
            <button
              key={e}
              onClick={() => elegir(e)}
              title={msg.reaccion_nuestra === e ? 'Sacar reacción' : undefined}
              className={`flex h-8 w-8 items-center justify-center rounded-full text-xl transition-transform hover:scale-125 ${msg.reaccion_nuestra === e ? 'bg-sky-100 dark:bg-sky-900/60' : ''}`}
            >{e}</button>
          ))}
          <button onClick={() => setMenu('todas')} title="Más emojis" className="flex h-8 w-8 items-center justify-center rounded-full text-lg text-gray-500 hover:bg-gray-100 dark:text-zinc-400 dark:hover:bg-zinc-800">+</button>
        </div>
      )}
      {menu === 'todas' && (
        <SelectorEmojis onElegir={elegir} onCerrar={() => setMenu(null)} className={`absolute bottom-full mb-1 ${alinearDerecha ? 'right-0' : 'left-0'}`} />
      )}
    </div>
  )
}

function formatPhone(phone) {
  if (!phone) return ''
  const d = phone.replace(/\D/g, '')
  // Argentina: 54 9 XXX XXXXXXX
  if (d.startsWith('54') && d.length >= 12) {
    return `+54 9 ${d.slice(3, 6)} ${d.slice(6, 10)}-${d.slice(10)}`
  }
  return `+${d}`
}

function Avatar({ nombre, size = 'md' }) {
  const sizeClass = size === 'sm' ? 'w-9 h-9 text-sm' : 'w-12 h-12 text-lg'
  return (
    <div className={`${sizeClass} rounded-full bg-hero-sky flex items-center justify-center font-bold text-zinc-950 shrink-0`}>
      {(nombre || '?')[0].toUpperCase()}
    </div>
  )
}

export default function WhatsAppCRM() {
  const navigate = useNavigate()
  const [conversaciones, setConversaciones] = useState([])
  const [seleccionada, setSeleccionada] = useState(null)
  const [mensajes, setMensajes] = useState([])
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [ahora, setAhora] = useState(Date.now())
  const [adjunto, setAdjunto] = useState(null)
  // El archivo de una respuesta rápida se baja aparte del texto: mientras tanto no se puede enviar
  // (si no, salía solo el texto y el audio o la foto se perdían)
  const [cargandoAdjunto, setCargandoAdjunto] = useState(false)
  const [respondiendoA, setRespondiendoA] = useState(null) // mensaje citado con "Responder"
  const [emojisAbierto, setEmojisAbierto] = useState(false)
  const [adjuntoPreview, setAdjuntoPreview] = useState(null)
  const [menuAccionesMobile, setMenuAccionesMobile] = useState(false)
  const [grabando, setGrabando] = useState(false)
  const [pausado, setPausado] = useState(false)
  const [segundosGrabados, setSegundosGrabados] = useState(0)
  const [errorGrabacion, setErrorGrabacion] = useState('')
  const [revisandoAudio, setRevisandoAudio] = useState(false)
  const [duracionAudio, setDuracionAudio] = useState(0)
  const [reproduciendo, setReproduciendo] = useState(false)
  const [tiempoReproduccion, setTiempoReproduccion] = useState(0)
  const [esperandoDesde, setEsperandoDesde] = useState({}) // conversacion_id -> desde cuándo espera respuesta
  const [busqueda, setBusqueda] = useState('')
  // Contactos nuevos entre dos fechas (AAAA-MM-DD, hora de Brasil): filtra por el primer mensaje
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState('')
  const [cantidadVisible, setCantidadVisible] = useState(TANDA_LISTA)
  const [loading, setLoading] = useState(true)
  const [sincronizando, setSincronizando] = useState(false)
  const [etiquetando, setEtiquetando] = useState(false)
  const [menuEtiqueta, setMenuEtiqueta] = useState(false)
  const [usuarios, setUsuarios] = useState([])
  const [idsSinChats, setIdsSinChats] = useState([]) // usuarios que no atienden chats: fuera del menú Asignar
  // Parceros: quién recomendó al contacto. Se guarda en el lead (leads.parcero_id); acá se
  // tiene el de cada whatsapp para el filtro de la lista y el botón del chat.
  const [parceros, setParceros] = useState([])
  const [parceroPorWhatsapp, setParceroPorWhatsapp] = useState({})
  const [filtroParcero, setFiltroParcero] = useState('')
  // Chats reabiertos con una plantilla de Meta: '' (sin filtro), 'todas', 'contestaron' o 'sin_respuesta'
  const [filtroPlantilla, setFiltroPlantilla] = useState('')
  const [menuParcero, setMenuParcero] = useState(false)
  const [guardandoParcero, setGuardandoParcero] = useState(false)
  const [miUsuarioId, setMiUsuarioId] = useState(null)
  const [asignando, setAsignando] = useState(false)
  const [menuAsignar, setMenuAsignar] = useState(false)
  const [cambiandoGrupo, setCambiandoGrupo] = useState(false)
  const [menuGrupo, setMenuGrupo] = useState(false)
  // todas | sin_asignar | mias — se recuerda entre visitas para que quien trabaja
  // solo con "Mías" no tenga que volver a elegirlo cada vez.
  const [filtroAsignacion, setFiltroAsignacion] = useState(() => {
    try {
      const guardado = localStorage.getItem('crm_filtro_asignacion')
      return ['todas', 'mias', 'sin_asignar'].includes(guardado) || guardado?.startsWith('u:') ? guardado : 'todas'
    } catch { return 'todas' }
  })

  function elegirFiltro(id) {
    setFiltroAsignacion(id)
    try { localStorage.setItem('crm_filtro_asignacion', id) } catch { /* sin almacenamiento */ }
  }
  const [respuestasRapidas, setRespuestasRapidas] = useState([])
  const [menuRespuestas, setMenuRespuestas] = useState(false)
  const [busquedaRespuestas, setBusquedaRespuestas] = useState('')
  // Atajo "/": posición del cursor en el mensaje, qué opción está resaltada y si
  // se lo cerró con Esc (vuelve a abrirse al seguir escribiendo)
  const [cursorMensaje, setCursorMensaje] = useState(0)
  const [atajoIdx, setAtajoIdx] = useState(0)
  const [atajoCerrado, setAtajoCerrado] = useState(false)
  const [panelCliente, setPanelCliente] = useState(false)
  const [clienteVinculado, setClienteVinculado] = useState(null)
  const [leadVinculado, setLeadVinculado] = useState(null)
  const [reservasCliente, setReservasCliente] = useState([])
  const [propuestasCliente, setPropuestasCliente] = useState([])
  const [cargandoCliente, setCargandoCliente] = useState(false)
  const [excursiones, setExcursiones] = useState([])
  const [modalReserva, setModalReserva] = useState(false)
  const [convirtiendoCliente, setConvirtiendoCliente] = useState(false)
  const [marcandoAtendida, setMarcandoAtendida] = useState(false)
  const [cambiandoAsistente, setCambiandoAsistente] = useState(false)
  const [botGeneral, setBotGeneral] = useState(null) // null = sin saber, false = apagado para todos los chats
  // Cantidad de adultos, de menores y sus edades, leídas de lo que escribió el contacto
  const datosViaje = useMemo(
    () => extraerDatosViaje(mensajes.filter(m => m.direccion === 'entrante' && m.texto).map(m => m.texto)),
    [mensajes],
  )
  const [searchParams, setSearchParams] = useSearchParams()
  // "Ver ficha completa" abre la ficha encima del chat (antes llevaba al Embudo de paquetes y
  // al cerrarla se perdía el chat). Queda en la dirección (?ficha=) para que la flecha "atrás"
  // del navegador la cierre y deje el chat como estaba. Pedido de Cristian, 2026-10-19.
  const fichaAbierta = searchParams.get('ficha')
  // Antes del 2026-10-19 las reacciones se guardaban como un mensaje "[Mensaje de tipo reaction]"
  // (sin decir a qué mensaje ni con qué emoji): no se muestran.
  const mensajesChat = useMemo(() => mensajes.filter(m => m.texto !== '[Mensaje de tipo reaction]'), [mensajes])
  const fichaAbiertaAca = useRef(false)
  const fileRef = useRef(null)
  const chatBottomRef = useRef(null)
  // Scroll del chat (pedido de Cristian, 2026-10-19): al abrir una conversación va siempre al
  // último mensaje, y sigue pegado abajo aunque terminen de cargar fotos o videos que empujan
  // el final. Si la persona subió a leer, no se la mueve: aparece una flecha para bajar, con
  // cuántos mensajes nuevos llegaron mientras tanto.
  const contenedorChatRef = useRef(null)
  const pegadoAbajo = useRef(true)
  const irAlFinalAlCargar = useRef(true)
  const ultimoMensajeVisto = useRef(null)
  const [chatAbajo, setChatAbajo] = useState(true)
  const [nuevosSinVer, setNuevosSinVer] = useState(0)
  const inputRef = useRef(null)
  // El cuadro del mensaje se acomoda a su texto cada vez que cambia, también cuando lo cambia
  // el sistema: al enviar vuelve a su tamaño chico y al fallar el envío se agranda de nuevo.
  useEffect(() => { ajustarAltoMensaje(inputRef.current) }, [texto])
  const menuEtiquetaRef = useRef(null)
  const menuParceroRef = useRef(null)
  const menuAsignarRef = useRef(null)
  const menuGrupoRef = useRef(null)
  const menuRespuestasRef = useRef(null)
  // Solo se hace scroll a la opción resaltada del atajo "/" cuando se mueve con el
  // teclado; con el mouse el scroll movería la lista bajo el puntero
  const atajoPorTeclado = useRef(false)
  const grabadorRef = useRef(null)
  const timerGrabacionRef = useRef(null)
  const segundosGrabadosRef = useRef(0) // espejo de segundosGrabados: ondataavailable lo lee en un closure viejo
  const audioPreviewRef = useRef(null)
  const audioPreviewUrlRef = useRef(null)

  // Reloj para que el aviso de ventana de 24 hs aparezca solo al vencer
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 60000)
    return () => clearInterval(t)
  }, [])

  // Qué conversaciones esperan respuesta humana. Se recalcula cuando cambia la
  // actividad de la lista y cada minuto (el reloj `ahora` ya corre por minuto).
  const claveActividad = conversaciones.map(c => `${c.id}:${c.ultimo_mensaje_at}:${c.atendida_at}`).join('|')
  function cargarEspera() {
    conversacionesApi.sinResponder()?.then(({ data }) => {
      const mapa = {}
      for (const fila of data || []) mapa[fila.conversacion_id] = fila.desde
      setEsperandoDesde(mapa)
    })
  }
  useEffect(() => {
    cargarEspera()
  }, [claveActividad, Math.floor(ahora / 60000)])

  // Vista previa de la imagen adjunta (se libera la URL al quitarla)
  useEffect(() => {
    if (adjunto && adjunto.type.startsWith('image/')) {
      const url = URL.createObjectURL(adjunto)
      setAdjuntoPreview(url)
      return () => URL.revokeObjectURL(url)
    }
    setAdjuntoPreview(null)
  }, [adjunto])

  // Cargar respuestas rápidas activas
  useEffect(() => {
    respuestasRapidasApi.getAll().then(({ data }) => {
      setRespuestasRapidas((data || []).filter(r => r.activo))
    })
  }, [])

  // Cargar excursiones (para el modal de Nueva reserva)
  useEffect(() => {
    excursionesApi.getAll().then(({ data }) => setExcursiones(data || []))
  }, [])

  async function crearReservaDesdeChat(form) {
    const personas = (parseInt(form.adultos) || 0) + (parseInt(form.menores) || 0)
    const { data } = await reservasApi.create({
      cliente_nombre: form.cliente_nombre,
      cliente_whatsapp: form.cliente_whatsapp.replace(/\D/g, ''),
      cliente_id: form.cliente_id || null,
      excursion_id: form.excursion_id || null,
      fecha: form.fecha || null,
      adultos: parseInt(form.adultos) || 0,
      menores: parseInt(form.menores) || 0,
      personas,
      hospedaje: form.hospedaje || null,
      ubicacion: form.ubicacion || null,
      total: parseInt(form.total) || null,
      moneda: form.moneda,
      estado: form.estado,
      notas: form.notas || null,
    })
    if (data) {
      setReservasCliente(prev => [data, ...prev])
      setModalReserva(false)
    }
  }

  // Convierte el contacto de la conversación en cliente sin salir del chat
  // (antes esto solo se podía hacer desde Leads.jsx) — mismo criterio que
  // convertirACliente() de Leads: si el whatsapp ya existe como cliente, solo
  // lo vincula en vez de duplicarlo.
  async function convertirEnCliente() {
    if (!seleccionada || convirtiendoCliente) return
    setConvirtiendoCliente(true)
    const { data: existente } = await clientesApi.getByWhatsapp(seleccionada.whatsapp)
    if (existente) {
      setClienteVinculado(existente)
      setConvirtiendoCliente(false)
      return
    }
    const { data } = await clientesApi.create({
      nombre: nombreChat(seleccionada) || seleccionada.whatsapp,
      whatsapp: seleccionada.whatsapp,
    })
    if (data) setClienteVinculado(data)
    setConvirtiendoCliente(false)
  }

  // Cargar usuarios del panel (para asignar conversaciones) y resolver "mi usuario"
  useEffect(() => {
    parcerosApi.getAll().then(({ data }) => setParceros(data || []))
    parcerosApi.leadsConParcero().then(({ data }) => {
      const mapa = {}
      for (const l of data || []) if (l.whatsapp) mapa[l.whatsapp] = l.parcero_id
      setParceroPorWhatsapp(mapa)
    })
  }, [])

  useEffect(() => {
    usuariosAdminApi.idsSinChats().then(setIdsSinChats)
    usuariosAdminApi.getAll().then(({ ok, usuarios: lista }) => {
      if (!ok) return
      setUsuarios(lista || [])
      try {
        const sesion = JSON.parse(localStorage.getItem('admin_session') || '{}')
        const emailSesion = String(sesion.email || '').trim().toLowerCase()
        const yo = (lista || []).find(u => String(u.email || '').trim().toLowerCase() === emailSesion)
        if (yo) setMiUsuarioId(yo.id)
      } catch (_) { /* sin sesión parseable, queda sin "mías" */ }
    })
  }, [])

  // Cargar conversaciones + suscripción realtime
  useEffect(() => {
    conversacionesApi.getAll().then(({ data }) => {
      if (data) setConversaciones([...data].sort(porActividad))
      setLoading(false)
    })

    if (!supabase) return
    const channel = supabase
      .channel('crm-conversaciones')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversaciones' }, (payload) => {
        if (payload.eventType === 'INSERT') {
          setConversaciones(prev => [payload.new, ...prev].sort(porActividad))
        } else if (payload.eventType === 'UPDATE') {
          setConversaciones(prev =>
            [...prev.map(c => c.id === payload.new.id ? payload.new : c)]
              .sort(porActividad)
          )
          // Si cambió quien la atiende (lo reasignó el servidor porque respondió otro),
          // la conversación abierta tiene que mostrarlo sin recargar.
          setSeleccionada(prev => (prev && prev.id === payload.new.id ? { ...prev, asignado_a: payload.new.asignado_a, nombre_agendado: payload.new.nombre_agendado, contacto_nombre: payload.new.contacto_nombre } : prev))
        }
      })
      .subscribe()

    return () => channel.unsubscribe()
  }, [])

  // ¿Está apagado el asistente para todos los chats? Entonces el interruptor de cada chat no aplica.
  useEffect(() => {
    botApi.getConfig()?.then(({ data }) => {
      if (data) setBotGeneral(!!data.activo)
    })
  }, [])

  useEffect(() => { if (!fichaAbierta) fichaAbiertaAca.current = false }, [fichaAbierta])

  // Auto-seleccionar conversación si viene ?phone= desde Leads
  useEffect(() => {
    const phone = searchParams.get('phone')
    if (!phone || !conversaciones.length) return
    const match = conversaciones.find(c => c.whatsapp?.replace(/\D/g, '') === phone.replace(/\D/g, ''))
    if (match) {
      setSeleccionada(match)
      setSearchParams({}, { replace: true })
    }
  }, [conversaciones, searchParams])

  // Buscar si la conversación corresponde a un cliente ya existente + su
  // historial (reservas y propuestas), para mostrarlo dentro del chat.
  useEffect(() => {
    setPanelCliente(false)
    setClienteVinculado(null)
    setLeadVinculado(null)
    setReservasCliente([])
    setPropuestasCliente([])
    if (!seleccionada) return

    leadsApi.getByWhatsapp(seleccionada.whatsapp).then(({ data: lead }) => setLeadVinculado(lead || null))

    setCargandoCliente(true)
    Promise.all([
      clientesApi.getByWhatsapp(seleccionada.whatsapp),
      propuestasApi.getByWhatsapp(seleccionada.whatsapp),
    ]).then(([{ data: cliente }, { data: propuestas }]) => {
      setPropuestasCliente(propuestas || [])
      if (cliente) {
        setClienteVinculado(cliente)
        reservasClienteApi.getByCliente(cliente.id, seleccionada.whatsapp).then(({ data }) => {
          setReservasCliente(data || [])
          setCargandoCliente(false)
        })
      } else {
        setCargandoCliente(false)
      }
    })
  }, [seleccionada?.id])

  // Cargar mensajes + suscripción realtime al cambiar conversación
  useEffect(() => {
    if (!seleccionada) return
    setMensajes([])
    setAdjunto(null)
    setRespondiendoA(null)

    mensajesApi.getByConversacion(seleccionada.id).then(({ data }) => {
      if (data) setMensajes(data)
    })

    // Abrir el chat NO lo saca de "nuevo" (pedido de Cristian, 2026-10-17): sigue marcado para
    // todo el equipo hasta que alguien responda o lo marque como atendido (ver sacarMarcaNueva).

    if (!supabase) return
    const channel = supabase
      .channel(`crm-mensajes-${seleccionada.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'mensajes',
        filter: `conversacion_id=eq.${seleccionada.id}`,
      }, (payload) => {
        setMensajes(prev => {
          // Reemplazar mensaje optimista si existe con el mismo texto
          const sinTemp = prev.filter(m =>
            !(m.id?.toString().startsWith('temp-') && m.texto === payload.new.texto && m.direccion === payload.new.direccion)
          )
          return [...sinTemp, payload.new]
        })
      })
      // Cambios de estado (entregado, leído, fallido) que informa el webhook
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'mensajes',
        filter: `conversacion_id=eq.${seleccionada.id}`,
      }, (payload) => {
        setMensajes(prev => prev.map(m => m.id === payload.new.id ? { ...m, ...payload.new } : m))
      })
      .subscribe()

    return () => channel.unsubscribe()
  }, [seleccionada?.id])

  // Le avisa al sistema de avisos qué conversación se está mirando, para no
  // notificar lo que ya se ve en pantalla
  useEffect(() => {
    setConversacionAbierta(seleccionada?.id || null)
    return () => setConversacionAbierta(null)
  }, [seleccionada?.id])

  function bajarAlFinal(suave = false) {
    const el = contenedorChatRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: suave ? 'smooth' : 'auto' })
    pegadoAbajo.current = true
    setChatAbajo(true)
    setNuevosSinVer(0)
  }

  function alMoverChat() {
    const el = contenedorChatRef.current
    if (!el) return
    const abajo = el.scrollHeight - el.scrollTop - el.clientHeight < 80
    pegadoAbajo.current = abajo
    setChatAbajo(abajo)
    if (abajo) setNuevosSinVer(0)
  }

  // Otra conversación: se abre en el último mensaje
  useEffect(() => {
    irAlFinalAlCargar.current = true
    pegadoAbajo.current = true
    ultimoMensajeVisto.current = null
    setChatAbajo(true)
    setNuevosSinVer(0)
  }, [seleccionada?.id])

  // Cada vez que cambian los mensajes
  useEffect(() => {
    if (!mensajes.length) return
    const ultimo = mensajes[mensajes.length - 1]
    if (irAlFinalAlCargar.current) {
      irAlFinalAlCargar.current = false
      ultimoMensajeVisto.current = ultimo.id
      bajarAlFinal()
      return
    }
    if (ultimo.id === ultimoMensajeVisto.current) return
    // Mensajes que se agregaron desde el último que se vio (normalmente uno)
    const desde = mensajes.findIndex(m => m.id === ultimoMensajeVisto.current)
    const agregados = desde >= 0 ? mensajes.slice(desde + 1) : [ultimo]
    ultimoMensajeVisto.current = ultimo.id
    // Lo que manda uno mismo (o si ya estaba abajo) baja solo; si estaba leyendo más arriba, no se lo mueve
    if (pegadoAbajo.current || ultimo.direccion === 'saliente') bajarAlFinal(true)
    else setNuevosSinVer(n => n + agregados.filter(m => m.direccion === 'entrante').length)
  }, [mensajes])

  // Fotos, videos y audios cambian de alto al terminar de cargar: si estaba abajo, sigue abajo
  useEffect(() => {
    const el = contenedorChatRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const obs = new ResizeObserver(() => { if (pegadoAbajo.current) el.scrollTop = el.scrollHeight })
    Array.from(el.children).forEach(hijo => obs.observe(hijo))
    return () => obs.disconnect()
  }, [seleccionada?.id, mensajes.length])

  // Cerrar menús de etiqueta/asignación al hacer click afuera
  useEffect(() => {
    function handler(e) {
      if (menuEtiquetaRef.current && !menuEtiquetaRef.current.contains(e.target)) {
        setMenuEtiqueta(false)
      }
      if (menuParceroRef.current && !menuParceroRef.current.contains(e.target)) {
        setMenuParcero(false)
      }
      if (menuAsignarRef.current && !menuAsignarRef.current.contains(e.target)) {
        setMenuAsignar(false)
      }
      if (menuGrupoRef.current && !menuGrupoRef.current.contains(e.target)) {
        setMenuGrupo(false)
      }
      if (menuRespuestasRef.current && !menuRespuestasRef.current.contains(e.target)) {
        setMenuRespuestas(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // Campos que se completan solos en las respuestas ({nombre} = primer nombre del
  // contacto, {agente} = quien está respondiendo)
  const camposRespuesta = {
    nombre: primerNombre(nombreChat(seleccionada)),
    agente: primerNombre(usuarios.find(u => u.id === miUsuarioId)?.nombre),
  }

  const respuestasDelMenu = buscarRespuestas(respuestasRapidas, busquedaRespuestas)

  const atajo = atajoCerrado ? null : atajoEnCursor(texto, cursorMensaje)
  const opcionesAtajo = atajo ? buscarRespuestas(respuestasRapidas, atajo.consulta).slice(0, 50) : []
  const atajoAbierto = opcionesAtajo.length > 0
  const atajoResaltado = Math.min(atajoIdx, Math.max(opcionesAtajo.length - 1, 0))

  function alternarMenuRespuestas() {
    setBusquedaRespuestas('')
    setMenuRespuestas(v => !v)
  }

  // Si la respuesta trae un archivo, se baja y queda cargado como adjunto del
  // mensaje (se puede quitar o cambiar igual que uno elegido a mano)
  async function cargarAdjuntoDeRespuesta(respuesta) {
    if (!respuesta.adjunto_path) return
    setCargandoAdjunto(true)
    const file = await bajarAdjuntoRespuesta(respuesta).finally(() => setCargandoAdjunto(false))
    if (file) setAdjunto(file)
    else avisar('No se pudo cargar el archivo de esta respuesta. Probá de nuevo o adjuntalo a mano.')
  }

  function insertarRespuesta(respuesta) {
    const resuelto = resolverCampos(respuesta.texto, camposRespuesta)
    if (resuelto) setTexto(prev => (prev ? `${prev} ${resuelto}` : resuelto))
    setMenuRespuestas(false)
    inputRef.current?.focus()
    cargarAdjuntoDeRespuesta(respuesta)
  }

  // Reemplaza el "/algo" escrito por el texto de la respuesta elegida
  function elegirAtajo(respuesta) {
    if (!atajo) return
    cargarAdjuntoDeRespuesta(respuesta)
    const resuelto = resolverCampos(respuesta.texto, camposRespuesta)
    const nuevoTexto = texto.slice(0, atajo.desde) + resuelto + texto.slice(cursorMensaje)
    const nuevoCursor = atajo.desde + resuelto.length
    setTexto(nuevoTexto)
    setCursorMensaje(nuevoCursor)
    setAtajoIdx(0)
    const campo = inputRef.current
    if (campo) {
      // el textarea ya tiene el valor viejo hasta el próximo render: se acomoda después
      setTimeout(() => {
        campo.focus()
        campo.setSelectionRange(nuevoCursor, nuevoCursor)
        ajustarAltoMensaje(campo)
      }, 0)
    }
  }

  function abrirFicha() {
    if (!leadVinculado) return
    fichaAbiertaAca.current = true
    setSearchParams(prev => { const p = new URLSearchParams(prev); p.set('ficha', String(leadVinculado.id)); return p })
  }

  function cerrarFicha() {
    if (fichaAbiertaAca.current) {
      // Se abrió desde este chat: volver un paso es lo mismo que la flecha "atrás"
      fichaAbiertaAca.current = false
      navigate(-1)
    } else {
      setSearchParams(prev => { const p = new URLSearchParams(prev); p.delete('ficha'); return p }, { replace: true })
    }
  }

  async function seleccionarConversacion(conv) {
    setSeleccionada(conv)
    setMenuEtiqueta(false)
    setMenuAsignar(false)
    setMenuGrupo(false)
    setMenuAccionesMobile(false)
    // En la compu conviene enfocar el mensaje para escribir de una; en el celular no, porque
    // levanta el teclado y tapa la lista de mensajes apenas se abre el chat
    if (window.innerWidth >= 1024) setTimeout(() => inputRef.current?.focus(), 100)
  }

  async function asignarA(usuarioId) {
    if (!seleccionada || asignando) return
    setMenuAsignar(false)
    setAsignando(true)

    const nuevo = seleccionada.asignado_a === usuarioId ? null : usuarioId

    await conversacionesApi.asignar(seleccionada.id, nuevo)
    const convActualizada = { ...seleccionada, asignado_a: nuevo }
    setSeleccionada(convActualizada)
    setConversaciones(prev => prev.map(c => c.id === seleccionada.id ? convActualizada : c))

    setAsignando(false)
  }

  // Pasa la conversación (y su lead) a otro embudo a mano: el chat lo clasificó mal, o el
  // contacto cambió de idea. A diferencia de cuando lo hace el asistente solo, esto mueve
  // el lead aunque ya esté más adelante en su embudo actual (alguien ya lo venía trabajando).
  async function cambiarGrupo(nuevoGrupo) {
    if (!seleccionada || cambiandoGrupo || seleccionada.grupo === nuevoGrupo) { setMenuGrupo(false); return }
    setMenuGrupo(false)
    setCambiandoGrupo(true)

    await conversacionesApi.cambiarGrupo(seleccionada.id, nuevoGrupo)
    const { data: lead } = await leadsApi.getByWhatsapp(seleccionada.whatsapp)
    if (lead) await leadsApi.updateEstado(lead.id, ETAPA_INICIAL_GRUPO[nuevoGrupo])

    const convActualizada = { ...seleccionada, grupo: nuevoGrupo }
    setSeleccionada(convActualizada)
    setConversaciones(prev => prev.map(c => c.id === seleccionada.id ? convActualizada : c))

    setCambiandoGrupo(false)
  }

  // Cierra la espera de esta conversación sin mandar nada (un "gracias" final,
  // algo resuelto por teléfono...). Si el contacto vuelve a escribir, se reabre sola.
  async function marcarAtendida() {
    if (!seleccionada || marcandoAtendida) return
    setMarcandoAtendida(true)
    const { data: cuando, error } = await conversacionesApi.marcarAtendida(seleccionada.id, miUsuarioId)
    setMarcandoAtendida(false)
    if (error || !cuando) {
      avisar('No se pudo marcar como atendida. Probá de nuevo en un momento.')
      return
    }
    const cambios = { atendida_at: cuando, atendida_por: miUsuarioId || null }
    setSeleccionada(prev => (prev && prev.id === seleccionada.id ? { ...prev, ...cambios } : prev))
    setConversaciones(prev => prev.map(c => c.id === seleccionada.id ? { ...c, ...cambios } : c))
    limpiarEspera(seleccionada.id)
    sacarMarcaNueva(seleccionada.id)
  }

  async function deshacerAtendida() {
    if (!seleccionada || marcandoAtendida) return
    setMarcandoAtendida(true)
    const { error } = await conversacionesApi.desmarcarAtendida(seleccionada.id)
    setMarcandoAtendida(false)
    if (error) {
      avisar('No se pudo deshacer. Probá de nuevo en un momento.')
      return
    }
    const cambios = { atendida_at: null, atendida_por: null }
    setSeleccionada(prev => (prev && prev.id === seleccionada.id ? { ...prev, ...cambios } : prev))
    setConversaciones(prev => prev.map(c => c.id === seleccionada.id ? { ...c, ...cambios } : c))
    cargarEspera()
  }

  // El parcero queda en el lead del contacto (lo ve también la ficha)
  async function elegirParcero(parceroId) {
    if (!leadVinculado || guardandoParcero) return
    setMenuParcero(false)
    setGuardandoParcero(true)
    const { data, error } = await leadsApi.update(leadVinculado.id, { parcero_id: parceroId })
    setGuardandoParcero(false)
    if (error) return avisar('No se pudo guardar el parcero: ' + error.message)
    if (data) setLeadVinculado(data)
    setParceroPorWhatsapp(prev => {
      const p = { ...prev }
      if (parceroId) p[leadVinculado.whatsapp] = parceroId
      else delete p[leadVinculado.whatsapp]
      return p
    })
  }

  async function asignarEtiqueta(etiquetaId) {
    if (!seleccionada || etiquetando) return
    setMenuEtiqueta(false)
    setEtiquetando(true)

    const nueva = seleccionada.etiqueta === etiquetaId ? null : etiquetaId

    await conversacionesApi.updateEtiqueta(seleccionada.id, nueva)
    const convActualizada = { ...seleccionada, etiqueta: nueva }
    setSeleccionada(convActualizada)
    setConversaciones(prev => prev.map(c => c.id === seleccionada.id ? convActualizada : c))

    // Si la etiqueta crea lead automáticamente
    if (nueva && ETIQUETAS[nueva]?.creaLead) {
      const { data: existente } = await leadsApi.getAll()
      const yaExiste = existente?.some(l => l.whatsapp === seleccionada.whatsapp)
      if (!yaExiste) {
        await leadsApi.create({
          nombre: seleccionada.contacto_nombre,
          whatsapp: seleccionada.whatsapp,
          origen: 'WhatsApp',
          estado: 'nuevo',
          notas: '',
        })
      }
    }

    setEtiquetando(false)
  }

  async function sincronizar() {
    setSincronizando(true)
    const { data, error } = await sincronizarWhatsApp()
    setSincronizando(false)
    if (error) {
      avisar('Error al sincronizar: ' + error.message)
      return
    }
    avisar(`Sincronización completa: ${data?.syncedConversaciones ?? 0} conversaciones nuevas importadas.`)
    conversacionesApi.getAll().then(({ data }) => {
      if (data) setConversaciones(data)
    })
  }

  // La función devuelve el error de Meta en el cuerpo de la respuesta: el
  // mensaje genérico de supabase-js no dice nada útil.
  async function textoErrorEnvio(error) {
    let detalle = ''
    let fueraDeVentana = false
    try {
      const cuerpo = await error.context?.json()
      const crudo = cuerpo?.detail || cuerpo?.error || ''
      fueraDeVentana = String(crudo).includes('131047')
      try { detalle = JSON.parse(crudo)?.error?.message || crudo } catch { detalle = crudo }
    } catch { /* sin cuerpo legible */ }
    if (fueraDeVentana) {
      return 'No se pudo enviar: pasaron más de 24 horas desde el último mensaje del contacto. Meta solo permite responder con texto libre dentro de esas 24 horas.'
    }
    return 'Error al enviar el mensaje: ' + (detalle || error?.message || 'Sin respuesta del servidor.')
  }

  function elegirArchivo(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const tipo = tipoAdjunto(file)
    const limite = LIMITE_ADJUNTO_MB[tipo]
    if (file.size > limite * 1024 * 1024) {
      avisar(`El archivo pesa ${formatoTamano(file.size)}. El máximo para ${NOMBRE_TIPO_ADJUNTO[tipo]} es ${limite} MB.`)
      return
    }
    setAdjunto(file)
    inputRef.current?.focus()
  }

  // Graba una nota de voz con el micrófono. Al terminar (no al cancelar) no se
  // manda directo: se puede pausar y reanudar mientras se graba (como
  // WhatsApp), y una vez terminada se puede escuchar antes de mandarla o
  // descartarla y grabar de nuevo.
  // Se graba con opus-recorder (no con MediaRecorder del navegador) porque
  // Chrome/Edge solo pueden grabar en formato webm, que Meta no acepta; esta
  // librería graba directo en Ogg Opus, el único formato que WhatsApp
  // reproduce como nota de voz de verdad en cualquier navegador.
  async function iniciarGrabacion() {
    setErrorGrabacion('')
    if (!Recorder.isRecordingSupported()) {
      setErrorGrabacion('Este navegador no permite grabar audio. Probá desde Chrome o Firefox.')
      return
    }
    const rec = new Recorder({ encoderPath: '/encoderWorker.min.js', encoderApplication: 2048, numberOfChannels: 1 })
    // Se cierra recién acá (no justo después de stop()): close() destruye el
    // worker enseguida, y si se llama antes de que termine de publicar los
    // últimos datos, ondataavailable puede no llegar a dispararse.
    rec.ondataavailable = (arrayBuffer) => {
      const archivo = new File([arrayBuffer], `audio-${Date.now()}.ogg`, { type: 'audio/ogg; codecs=opus' })
      setAdjunto(archivo)
      setDuracionAudio(segundosGrabadosRef.current)
      setRevisandoAudio(true)
      rec.close()
    }
    try {
      await rec.start()
    } catch (e) {
      setErrorGrabacion('No se pudo usar el micrófono: ' + (e.message || 'permiso denegado'))
      return
    }
    grabadorRef.current = rec
    segundosGrabadosRef.current = 0
    setSegundosGrabados(0)
    setPausado(false)
    setGrabando(true)
    timerGrabacionRef.current = setInterval(() => {
      segundosGrabadosRef.current += 1
      setSegundosGrabados(segundosGrabadosRef.current)
    }, 1000)
  }

  async function pausarGrabacion() {
    clearInterval(timerGrabacionRef.current)
    try { await grabadorRef.current?.pause() } catch { /* nada que hacer si falla */ }
    setPausado(true)
  }

  async function reanudarGrabacion() {
    try { await grabadorRef.current?.resume() } catch { /* nada que hacer si falla */ }
    setPausado(false)
    timerGrabacionRef.current = setInterval(() => {
      segundosGrabadosRef.current += 1
      setSegundosGrabados(segundosGrabadosRef.current)
    }, 1000)
  }

  // cancelar=true descarta todo (grabando o ya grabado, esperando revisión).
  // cancelar=false termina de grabar y pasa a la revisión (ondataavailable).
  function detenerGrabacion(cancelar) {
    clearInterval(timerGrabacionRef.current)
    const rec = grabadorRef.current
    grabadorRef.current = null
    setGrabando(false)
    setPausado(false)
    if (cancelar) descartarAudio()
    if (!rec) return
    if (cancelar) {
      rec.ondataavailable = () => {} // se descarta: no se llama a setAdjunto
      rec.stop()
      rec.close()
    } else {
      rec.stop() // ondataavailable (de iniciarGrabacion) guarda el archivo y pasa a revisión
    }
  }

  function descartarAudio() {
    setRevisandoAudio(false)
    setAdjunto(null)
    setReproduciendo(false)
    setTiempoReproduccion(0)
    setDuracionAudio(0)
  }

  function alternarReproduccion() {
    const audio = audioPreviewRef.current
    if (!audio) return
    if (reproduciendo) audio.pause()
    else audio.play()
  }

  function saltarAPosicion(segundos) {
    const audio = audioPreviewRef.current
    if (audio) audio.currentTime = segundos
    setTiempoReproduccion(segundos)
  }

  // El objeto URL del audio a revisar: se arma cuando hay algo que escuchar y
  // se libera solo al cambiar o al desmontar, para no dejar memoria colgada.
  useEffect(() => {
    if (!revisandoAudio || !adjunto) return
    const url = URL.createObjectURL(adjunto)
    audioPreviewUrlRef.current = url
    return () => {
      URL.revokeObjectURL(url)
      audioPreviewUrlRef.current = null
    }
  }, [revisandoAudio, adjunto])

  // Si se cambia de conversación o se cierra la pantalla en medio de una
  // grabación, no queda el micrófono prendido de fondo.
  useEffect(() => () => detenerGrabacion(true), [])

  async function enviarAdjunto(caption) {
    const file = adjunto
    const tipo = tipoAdjunto(file)
    setEnviando(true)

    const { path, error: errSubida } = await subirAdjuntoCRM(seleccionada.id, file)
    if (errSubida) {
      setEnviando(false)
      avisar('No se pudo subir el archivo: ' + (errSubida.message || 'error desconocido'))
      return
    }

    const datosContacto = {
      phone: seleccionada.whatsapp,
      nombre: seleccionada.contacto_nombre,
      conversacionId: seleccionada.id,
      usuarioId: miUsuarioId,
    }
    const { error } = await enviarWhatsApp({
      ...datosContacto,
      message: caption,
      media: { path, tipo, mime: file.type, nombre: file.name },
      respondeA: respondiendoA?.wa_message_id,
    })
    if (error) {
      setEnviando(false)
      avisar(await textoErrorEnvio(error))
      return
    }

    // WhatsApp no admite pie de foto en los audios: el texto va como mensaje aparte.
    if (tipo === 'audio' && caption) await enviarWhatsApp({ ...datosContacto, message: caption })

    limpiarEspera(seleccionada.id)

    sacarMarcaNueva(seleccionada.id)

    descartarAudio() // limpia el adjunto y, si venía de grabar, también la revisión
    setRespondiendoA(null)
    setTexto('')
    if (inputRef.current) { inputRef.current.style.height = 'auto'; inputRef.current.style.overflowY = 'hidden' }
    setEnviando(false)
  }

  // Reacción a un mensaje: tocar la misma que ya está la saca (como en WhatsApp)
  async function reaccionar(msg, emoji) {
    if (!seleccionada) return
    const anterior = msg.reaccion_nuestra || null
    const nueva = anterior === emoji ? '' : emoji
    setMensajes(prev => prev.map(m => m.id === msg.id ? { ...m, reaccion_nuestra: nueva || null } : m))
    const { error } = await enviarReaccionWhatsApp({ phone: seleccionada.whatsapp, mensajeWamid: msg.wa_message_id, emoji: nueva })
    if (error) {
      setMensajes(prev => prev.map(m => m.id === msg.id ? { ...m, reaccion_nuestra: anterior } : m))
      avisar(await textoErrorEnvio(error))
    }
  }

  function insertarEmoji(emoji) {
    const el = inputRef.current
    const inicio = el ? el.selectionStart : texto.length
    const fin = el ? el.selectionEnd : texto.length
    setTexto(texto.slice(0, inicio) + emoji + texto.slice(fin))
    requestAnimationFrame(() => {
      if (!el) return
      el.focus()
      el.setSelectionRange(inicio + emoji.length, inicio + emoji.length)
    })
  }

  async function enviar() {
    const textoEnviar = texto.trim()
    if ((!textoEnviar && !adjunto) || !seleccionada || enviando) return
    if (cargandoAdjunto) {
      avisar('Esperá a que termine de cargar el archivo de la respuesta rápida y volvé a enviar.')
      return
    }

    if (hayCampoPendiente(textoEnviar)) {
      avisar('El mensaje todavía tiene {nombre} o {agente} sin completar. Escribí el dato a mano antes de enviarlo.')
      return
    }

    if (adjunto) {
      await enviarAdjunto(textoEnviar)
      return
    }

    setTexto('')
    setEnviando(true)

    // Optimistic update
    const tempId = `temp-${Date.now()}`
    const tempMsg = {
      id: tempId,
      conversacion_id: seleccionada.id,
      whatsapp: seleccionada.whatsapp,
      texto: textoEnviar,
      direccion: 'saliente',
      created_at: new Date().toISOString(),
      respuesta_a_wamid: respondiendoA?.wa_message_id || null,
    }
    setMensajes(prev => [...prev, tempMsg])
    const citado = respondiendoA
    setRespondiendoA(null)

    const { error } = await enviarWhatsApp({
      phone: seleccionada.whatsapp,
      message: textoEnviar,
      nombre: seleccionada.contacto_nombre,
      conversacionId: seleccionada.id,
      usuarioId: miUsuarioId,
      respondeA: citado?.wa_message_id,
    })

    if (error) {
      setMensajes(prev => prev.filter(m => m.id !== tempId))
      setTexto(textoEnviar)
      setRespondiendoA(citado)
      avisar(await textoErrorEnvio(error))
    } else {
      limpiarEspera(seleccionada.id)
      sacarMarcaNueva(seleccionada.id)
    }

    setEnviando(false)
  }

  // Si se le mandó una plantilla: 'contestaron' si el cliente escribió después, si no 'sin_respuesta'
  function estadoPlantilla(c) {
    if (!c.ultima_plantilla_at) return null
    return c.ultimo_entrante_at && Date.parse(c.ultimo_entrante_at) > Date.parse(c.ultima_plantilla_at) ? 'contestaron' : 'sin_respuesta'
  }

  function parceroDe(id) {
    return parceros.find(p => p.id === id)
  }

  function usuarioPorId(id) {
    return usuarios.find(u => u.id === id) || null
  }

  // Meta solo permite texto libre dentro de las 24 hs del último mensaje del
  // contacto; pasado ese plazo hace falta una plantilla aprobada.
  const VENTANA_MS = 24 * 60 * 60 * 1000
  const ultimoEntrante = [...mensajes].reverse().find(m => m.direccion === 'entrante')
  const ventanaCerrada = mensajes.length > 0 &&
    (!ultimoEntrante || ahora - new Date(ultimoEntrante.created_at).getTime() > VENTANA_MS)

  // "Atendida" sigue vigente hasta que llegue cualquier mensaje posterior
  // (del contacto o de una persona del equipo). Se lee de la lista y no de
  // `seleccionada`, que es una copia que no se actualiza sola.
  const convActual = seleccionada ? (conversaciones.find(c => c.id === seleccionada.id) || seleccionada) : null
  const atendidaVigente = !!convActual?.atendida_at &&
    (!convActual.ultimo_mensaje_at || new Date(convActual.atendida_at) >= new Date(convActual.ultimo_mensaje_at))
  const atendidaPor = convActual?.atendida_por ? usuarios.find(u => u.id === convActual.atendida_por)?.nombre : null

  // Asistente automático en este chat: viene prendido y se pausa a mano. El
  // interruptor solo se muestra si la base ya tiene la columna (migración corrida).
  const botDisponible = !!convActual && 'bot_pausado' in convActual
  const asistentePausado = !!convActual?.bot_pausado

  // Es un interruptor aparte de bot_estado (por dónde iba la conversación):
  // pausar y reactivar no lo toca, al reactivar sigue donde estaba.
  async function alternarAsistente() {
    if (!seleccionada || cambiandoAsistente) return
    const id = seleccionada.id
    const pausar = !asistentePausado
    setCambiandoAsistente(true)
    const { error } = await conversacionesApi.pausarAsistente(id, pausar)
    setCambiandoAsistente(false)
    if (error) {
      avisar('No se pudo cambiar el asistente de este chat. Probá de nuevo en un momento.')
      return
    }
    setSeleccionada(prev => (prev && prev.id === id ? { ...prev, bot_pausado: pausar } : prev))
    setConversaciones(prev => prev.map(c => c.id === id ? { ...c, bot_pausado: pausar } : c))
  }

  // "Nueva propuesta": lleva el nombre y el WhatsApp del contacto y, si ya los dijo
  // en el chat, la cantidad de adultos, de menores y la edad de cada uno
  // (edades: 5,b,8 donde b es bebé)
  function urlNuevaPropuesta() {
    const q = new URLSearchParams()
    q.set('nombre', datosViaje.nombre || nombreChat(seleccionada) || '')
    q.set('whatsapp', seleccionada.whatsapp)
    if (clienteVinculado) q.set('cliente', clienteVinculado.id)
    if (datosViaje.adultos !== null) q.set('adultos', String(datosViaje.adultos))
    if (datosViaje.menores !== null) q.set('menores', String(datosViaje.menores))
    if (datosViaje.edadesMenores.length) q.set('edades', edadesATexto(datosViaje.edadesMenores))
    return `/admin/paquetes/generador?${q.toString()}`
  }

  // Botón redondo "P" del encabezado: crea la propuesta ya vinculada a este contacto
  const botonPropuesta = (clase) => (
    <button
      type="button"
      onClick={() => navigate(urlNuevaPropuesta())}
      title="Crear propuesta para este contacto"
      aria-label="Crear propuesta para este contacto"
      className={`${clase} h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-500 text-sm font-bold text-white shadow-sm transition-colors hover:bg-sky-600`}
    >
      P
    </button>
  )

  // Una persona respondió (o marcó la conversación como atendida): deja de contar como nueva
  // para todo el equipo. Lo que se manda desde el celular lo resuelve webhook-whatsapp.
  function sacarMarcaNueva(convId) {
    conversacionesApi.marcarLeida(convId)
    setConversaciones(prev => prev.map(c => c.id === convId ? { ...c, no_leidos: 0 } : c))
  }

  function limpiarEspera(convId) {
    setEsperandoDesde(prev => {
      if (!prev[convId]) return prev
      const { [convId]: _, ...resto } = prev
      return resto
    })
  }

  function alertaDeEspera(convId) {
    const desde = esperandoDesde[convId]
    if (!desde) return null
    const horas = (ahora - new Date(desde).getTime()) / 3600000
    const nivel = nivelEspera(horas)
    return nivel ? { nivel, horas: Math.floor(horas) } : null
  }

  // Al buscar o cambiar de filtro, la lista vuelve a empezar desde arriba
  useEffect(() => { setCantidadVisible(TANDA_LISTA) }, [busqueda, filtroAsignacion, filtroParcero, filtroPlantilla, fechaDesde, fechaHasta])

  // El buscador mira todas las conversaciones; un teléfono se busca solo por sus dígitos,
  // así encuentra "+55 81 9..." escrito con espacios, guiones o el signo +.
  const busquedaDigitos = busqueda.replace(/\D/g, '')
  const convsFiltradas = conversaciones
    .filter(c =>
      c.contacto_nombre?.toLowerCase().includes(busqueda.toLowerCase()) ||
      c.nombre_agendado?.toLowerCase().includes(busqueda.toLowerCase()) ||
      c.whatsapp?.includes(busqueda) ||
      (busquedaDigitos.length >= 4 && c.whatsapp?.includes(busquedaDigitos))
    )
    .filter(c => {
      if (filtroAsignacion === 'sin_asignar') return !c.asignado_a
      if (filtroAsignacion === 'mias') return c.asignado_a === miUsuarioId
      if (filtroAsignacion.startsWith('u:')) return c.asignado_a === filtroAsignacion.slice(2)
      return true
    })
    .filter(c => !filtroParcero || parceroPorWhatsapp[c.whatsapp] === filtroParcero)
    .filter(c => !filtroPlantilla || estadoPlantilla(c) === filtroPlantilla || (filtroPlantilla === 'todas' && estadoPlantilla(c)))
    .filter(c => {
      if (!fechaDesde && !fechaHasta) return true
      // Día del último mensaje que mandó el contacto, en hora de Brasil
      const dia = diaBrasil(c.ultimo_entrante_at)
      if (!dia) return false
      if (fechaDesde && dia < fechaDesde) return false
      if (fechaHasta && dia > fechaHasta) return false
      return true
    })
  // Con el historial importado de Kommo hay miles de conversaciones: se dibujan de a
  // tandas y se suman más al bajar en la lista.
  const convsVisibles = convsFiltradas.slice(0, cantidadVisible)
  function alBajarEnLista(e) {
    const el = e.currentTarget
    if (cantidadVisible < convsFiltradas.length && el.scrollTop + el.clientHeight > el.scrollHeight - 400) {
      setCantidadVisible(n => n + TANDA_LISTA)
    }
  }

  return (
    <div className="flex h-full gap-3 bg-gray-100 dark:bg-zinc-950 lg:p-3">
      {/* Panel izquierdo — lista de conversaciones. En el celular ocupa toda la pantalla y
          desaparece en cuanto se abre un chat (vuelve con la flecha del encabezado del chat). */}
      <div className={`${seleccionada ? 'hidden lg:flex' : 'flex'} w-full lg:w-80 flex-col overflow-hidden bg-white dark:bg-zinc-900 lg:rounded-3xl lg:shadow-sm shrink-0`}>
        <div className="px-4 py-4 border-b border-gray-100 dark:border-zinc-800">
          <div className="flex items-center justify-between mb-3">
            <h1 className="font-bold text-gray-900 dark:text-zinc-100 text-lg">WhatsApp</h1>
            <button
              onClick={sincronizar}
              disabled={sincronizando}
              className="text-xs bg-hero-sky/30 hover:bg-hero-sky/50 dark:bg-sky-900/40 dark:hover:bg-sky-900/60 text-zinc-900 dark:text-sky-200 font-medium px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
            >
              {sincronizando ? 'Sincronizando...' : '↻ Sincronizar'}
            </button>
          </div>
          <input
            type="text"
            placeholder="Buscar contacto o número..."
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            className="w-full bg-gray-100 dark:bg-zinc-800 text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hero-sky"
          />
          <div className="flex gap-1.5 mt-2.5">
            {[
              { id: 'todas', label: 'Todas', cantidad: conversaciones.length },
              { id: 'mias', label: 'Mías', cantidad: conversaciones.filter(c => miUsuarioId && c.asignado_a === miUsuarioId).length },
              { id: 'sin_asignar', label: 'Sin asignar', cantidad: conversaciones.filter(c => !c.asignado_a).length },
            ].map(f => (
              <button
                key={f.id}
                onClick={() => elegirFiltro(f.id)}
                className={`text-xs font-medium px-2.5 py-1 rounded-full transition-colors ${
                  filtroAsignacion === f.id
                    ? 'bg-hero-sky text-zinc-950'
                    : 'bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 hover:bg-gray-200 dark:hover:bg-zinc-700'
                }`}
              >
                {f.label} <span className="opacity-70">{f.cantidad}</span>
              </button>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-1.5">
            <span title="Fecha del último mensaje del cliente" className="text-[11px] text-gray-500 dark:text-zinc-400 shrink-0">Fecha</span>
            <input type="date" aria-label="Último mensaje del contacto desde" value={fechaDesde} max={fechaHasta || undefined}
              onChange={e => setFechaDesde(e.target.value)}
              className="min-w-0 flex-1 bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-200 rounded-lg px-1.5 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-hero-sky [color-scheme:light] dark:[color-scheme:dark]" />
            <span className="text-[11px] text-gray-500 dark:text-zinc-400 shrink-0">al</span>
            <input type="date" aria-label="Último mensaje del contacto hasta" value={fechaHasta} min={fechaDesde || undefined}
              onChange={e => setFechaHasta(e.target.value)}
              className="min-w-0 flex-1 bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-200 rounded-lg px-1.5 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-hero-sky [color-scheme:light] dark:[color-scheme:dark]" />
            {(fechaDesde || fechaHasta) && (
              <button onClick={() => { setFechaDesde(''); setFechaHasta('') }} title="Quitar el filtro de fechas"
                className="shrink-0 text-[11px] font-medium text-gray-500 dark:text-zinc-400 hover:text-gray-800 dark:hover:text-zinc-200">
                Quitar
              </button>
            )}
          </div>
          {(fechaDesde || fechaHasta) && (
            <p className="text-[11px] text-gray-500 dark:text-zinc-400 mt-1">
              {convsFiltradas.length} {convsFiltradas.length === 1 ? 'contacto' : 'contactos'} con su último mensaje en esas fechas
            </p>
          )}
          <select
            value={filtroAsignacion.startsWith('u:') ? filtroAsignacion.slice(2) : ''}
            onChange={e => elegirFiltro(e.target.value ? `u:${e.target.value}` : 'todas')}
            className="w-full mt-2 bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-hero-sky"
          >
            <option value="">Ver las asignadas a otra persona...</option>
            {usuarios.map(u => (
              <option key={u.id} value={u.id}>
                {u.nombre} ({conversaciones.filter(c => c.asignado_a === u.id).length})
              </option>
            ))}
          </select>
          <select
            value={filtroPlantilla}
            onChange={e => setFiltroPlantilla(e.target.value)}
            aria-label="Filtrar por plantilla de Meta"
            title="Chats reabiertos con una plantilla de Meta (ventana de 24 hs cerrada)"
            className={`w-full mt-2 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-hero-sky ${
              filtroPlantilla ? 'bg-hero-sky text-zinc-950 font-medium' : 'bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300'
            }`}
          >
            <option value="">Filtrar por plantilla...</option>
            <option value="todas">Con plantilla ({conversaciones.filter(c => estadoPlantilla(c)).length})</option>
            <option value="contestaron">Contestaron ({conversaciones.filter(c => estadoPlantilla(c) === 'contestaron').length})</option>
            <option value="sin_respuesta">No contestaron ({conversaciones.filter(c => estadoPlantilla(c) === 'sin_respuesta').length})</option>
          </select>
          {parceros.length > 0 && (
            <select
              value={filtroParcero}
              onChange={e => setFiltroParcero(e.target.value)}
              aria-label="Filtrar por parcero"
              className={`w-full mt-2 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-hero-sky ${
                filtroParcero ? 'bg-hero-sky text-zinc-950 font-medium' : 'bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300'
              }`}
            >
              <option value="">Filtrar por parcero...</option>
              {parceros.map(p => (
                <option key={p.id} value={p.id}>
                  {p.nombre} ({conversaciones.filter(c => parceroPorWhatsapp[c.whatsapp] === p.id).length})
                </option>
              ))}
            </select>
          )}
          <p className="text-[11px] text-gray-400 dark:text-zinc-500 mt-1.5">
            {miUsuarioId && usuarioPorId(miUsuarioId)
              ? `Mías = asignadas a ${usuarioPorId(miUsuarioId).nombre}`
              : 'No se pudo identificar tu usuario: "Mías" no va a mostrar nada.'}
          </p>
        </div>

        <div className="flex-1 overflow-y-auto" onScroll={alBajarEnLista}>
          {loading && (
            <p className="text-sm text-gray-400 dark:text-zinc-500 text-center py-10">Cargando...</p>
          )}

          {!loading && convsFiltradas.length === 0 && (
            <div className="text-center py-12 text-gray-400 dark:text-zinc-500 px-4">
              <IcGrande n="chat" />
              <p className="text-sm">
                {busqueda ? 'Sin resultados' : 'Aún no hay conversaciones. Aparecerán cuando llegue un mensaje de WhatsApp.'}
              </p>
            </div>
          )}

          {convsVisibles.map(conv => {
            const alerta = alertaDeEspera(conv.id)
            const claseAlerta = !alerta ? '' : alerta.nivel === 'roja'
              ? 'ring-2 ring-inset ring-red-500 bg-red-50 dark:bg-red-950/30'
              : 'ring-2 ring-inset ring-yellow-400 bg-yellow-50 dark:bg-yellow-950/30'
            return (
            <button
              key={conv.id}
              onClick={() => seleccionarConversacion(conv)}
              title={alerta ? `Hace ${alerta.horas} h que el cliente espera una respuesta` : undefined}
              className={`w-full text-left px-4 py-3.5 border-b border-gray-50 dark:border-zinc-800/50 hover:bg-gray-50 dark:hover:bg-zinc-800/50 transition-colors ${claseAlerta} ${
                seleccionada?.id === conv.id ? `${alerta ? '' : 'bg-hero-sky/25 dark:bg-sky-900/40'} border-l-4 border-l-hero-sky` : ''
              }`}
            >
              <div className="flex items-center gap-3">
                <Avatar nombre={nombreChat(conv)} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <p className="font-semibold text-sm text-gray-900 dark:text-zinc-100 truncate">{nombreChat(conv)}</p>
                    {alerta ? (
                      <p className={`text-xs font-semibold shrink-0 ${alerta.nivel === 'roja' ? 'text-red-600 dark:text-red-400' : 'text-yellow-700 dark:text-yellow-400'}`}>
                        {alerta.horas} h sin responder
                      </p>
                    ) : (
                      <p className="text-xs text-gray-400 dark:text-zinc-500 shrink-0">{formatTiempo(conv.ultimo_mensaje_at)}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <p className="text-xs text-gray-400 dark:text-zinc-500 truncate flex-1">{conv.ultimo_mensaje || '–'}</p>
                    {conv.grupo && (
                      <span className="shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-400 capitalize">
                        {conv.grupo}
                      </span>
                    )}
                    {conv.bot_pausado ? (
                      <span
                        title="El asistente automático está pausado en este chat: solo responde el equipo"
                        className="shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-gray-200 dark:bg-zinc-700 text-gray-600 dark:text-zinc-300"
                      >
                        Sin asistente
                      </span>
                    ) : ['esperando', 'filtrando'].includes(conv.bot_estado) && (
                      <span
                        title={conv.bot_estado === 'filtrando'
                          ? 'El asistente le está pidiendo los datos para la propuesta'
                          : 'El asistente espera que elija una opción del menú'}
                        className="shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400"
                      >
                        Asistente
                      </span>
                    )}
                    {conv.etiqueta && ETIQUETAS[conv.etiqueta] && (
                      <span className={`shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded-full ${ETIQUETAS[conv.etiqueta].color}`}>
                        {ETIQUETAS[conv.etiqueta].label}
                      </span>
                    )}
                    {parceroPorWhatsapp[conv.whatsapp] && parceroDe(parceroPorWhatsapp[conv.whatsapp]) && (
                      <span title="Parcero que lo recomendó" className="min-w-0 truncate text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300">
                        {parceroDe(parceroPorWhatsapp[conv.whatsapp]).nombre}
                      </span>
                    )}
                  </div>
                </div>
                {conv.asignado_a && usuarioPorId(conv.asignado_a) && (
                  <span
                    title={`Asignada a ${usuarioPorId(conv.asignado_a).nombre}`}
                    className="w-5 h-5 rounded-full bg-brand-100 dark:bg-brand-950/40 text-brand-700 dark:text-brand-400 text-[10px] font-bold flex items-center justify-center shrink-0"
                  >
                    {usuarioPorId(conv.asignado_a).nombre[0].toUpperCase()}
                  </span>
                )}
                {conv.no_leidos > 0 && (
                  <span className="bg-hero-sky text-zinc-950 text-xs rounded-full min-w-[20px] h-5 px-1.5 flex items-center justify-center font-medium shrink-0">
                    {conv.no_leidos}
                  </span>
                )}
              </div>
            </button>
            )
          })}
        </div>
      </div>

      {/* Panel derecho — chat */}
      {seleccionada ? (
        <div className="chat-fondo flex-1 flex flex-col w-full min-w-0 overflow-hidden lg:rounded-3xl lg:shadow-sm">
          {/* Header del chat */}
          <div className="bg-white dark:bg-zinc-900 border-b border-gray-200 dark:border-zinc-800 px-3 py-2 sm:px-5 sm:py-3 flex flex-wrap items-center gap-2 sm:gap-3 shadow-sm dark:shadow-black/20">
            <button
              onClick={() => setSeleccionada(null)}
              aria-label="Volver a la lista"
              className="lg:hidden -ml-1.5 w-9 h-9 flex items-center justify-center rounded-lg text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
            >
              <Ic n="arrow" className="h-4 w-4 rotate-180" />
            </button>
            <span className="sm:hidden"><Avatar nombre={nombreChat(seleccionada)} size="sm" /></span>
            <span className="hidden sm:inline-flex"><Avatar nombre={nombreChat(seleccionada)} /></span>
            <div>
              <p className="font-semibold text-gray-900 dark:text-zinc-100 leading-tight">{nombreChat(seleccionada)}</p>
              <p className="hidden sm:block text-xs text-gray-400 dark:text-zinc-500">{formatPhone(seleccionada.whatsapp)}</p>
            </div>
            {/* En el celular estos botones (Cliente/Grupo/Asignar/Etiquetar/etc) ocupaban
                un renglón cada uno y el header se comía media pantalla — quedan
                colapsados atrás del botón "⋮" y se despliegan solo si hace falta.
                En la compu (lg:) se ven siempre, como antes. */}
            {botonPropuesta('ml-auto flex lg:hidden')}
            <button
              onClick={() => setMenuAccionesMobile(v => !v)}
              aria-label="Más acciones"
              className="lg:hidden w-9 h-9 shrink-0 flex items-center justify-center rounded-lg text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                <circle cx="12" cy="5" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="12" cy="19" r="1.6" />
              </svg>
            </button>
            <div className={`${menuAccionesMobile ? 'flex' : 'hidden'} lg:flex lg:ml-auto flex-wrap items-center justify-end gap-x-3 gap-y-2 w-full lg:w-auto`}>
              {/* Marcar como atendida: quita la conversación de "sin responder" sin enviar nada */}
              {esperandoDesde[seleccionada.id] ? (
                <button
                  onClick={marcarAtendida}
                  disabled={marcandoAtendida}
                  title="Quita esta conversación de «sin responder» sin enviar ningún mensaje. Si el contacto vuelve a escribir, se reabre sola."
                  className="flex items-center gap-1.5 rounded-full border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                >
                  <Ic n="checkcircle" className="h-3.5 w-3.5" />
                  {marcandoAtendida ? 'Guardando...' : 'Marcar como atendida'}
                </button>
              ) : atendidaVigente && (
                <span className="flex items-center gap-1.5 rounded-full bg-hero-sky/30 px-3 py-1.5 text-xs font-medium text-zinc-900 dark:bg-sky-900/40 dark:text-sky-200">
                  <Ic n="checkcircle" className="h-3.5 w-3.5" />
                  {atendidaPor ? `Atendida por ${atendidaPor}` : 'Atendida'}
                  <button
                    onClick={deshacerAtendida}
                    disabled={marcandoAtendida}
                    className="ml-1 underline decoration-green-700/40 hover:decoration-current disabled:opacity-50"
                  >
                    Deshacer
                  </button>
                </span>
              )}
              {/* Asistente automático en este chat: viene prendido y se pausa cuando solo debe responder el equipo */}
              {botDisponible && (botGeneral === false ? (
                <span
                  title="El asistente está apagado para todos los chats. Se enciende en Configuración > Asistente."
                  className="flex items-center gap-1.5 rounded-full border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-medium text-gray-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-500"
                >
                  <Ic n="bot" className="h-3.5 w-3.5" />
                  Asistente apagado
                </span>
              ) : (
                <button
                  role="switch"
                  aria-checked={!asistentePausado}
                  onClick={alternarAsistente}
                  disabled={cambiandoAsistente}
                  title={asistentePausado
                    ? 'El asistente automático está pausado en este chat: solo responde el equipo. Tocá para volver a prenderlo.'
                    : 'El asistente automático responde en este chat. Tocá para pausarlo y que solo responda el equipo.'}
                  className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                    asistentePausado
                      ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300 dark:hover:bg-amber-950/50'
                      : 'border-gray-200 bg-gray-50 text-gray-600 hover:bg-gray-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                  }`}
                >
                  <Ic n="bot" className="h-3.5 w-3.5" />
                  {asistentePausado ? 'Asistente pausado' : 'Asistente activo'}
                  <span aria-hidden="true" className={`relative h-4 w-7 rounded-full transition-colors ${asistentePausado ? 'bg-amber-300 dark:bg-amber-700' : 'bg-hero-sky'}`}>
                    <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all ${asistentePausado ? 'left-0.5' : 'left-3.5'}`} />
                  </span>
                </button>
              ))}
              {botonPropuesta('hidden lg:flex')}
              {/* Panel de cliente */}
              <button
                onClick={() => setPanelCliente(v => !v)}
                className={`text-xs font-medium px-3 py-1.5 rounded-full border transition-colors flex items-center gap-1.5 ${
                  panelCliente
                    ? 'bg-brand-600 dark:bg-brand-500 text-white border-transparent'
                    : clienteVinculado
                      ? 'bg-brand-50 dark:bg-brand-950/40 text-brand-700 dark:text-brand-400 border-transparent'
                      : 'bg-gray-50 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 border-gray-200 dark:border-zinc-700 hover:bg-gray-100 dark:hover:bg-zinc-700'
                }`}
              >
                {clienteVinculado ? 'Cliente' : 'Sin datos'}
              </button>
              {/* Selector de grupo (embudo): a qué tablero de Leads pertenece este contacto */}
              <div className="relative" ref={menuGrupoRef}>
                <button
                  onClick={() => setMenuGrupo(v => !v)}
                  disabled={cambiandoGrupo}
                  className={`text-xs font-medium px-3 py-1.5 rounded-full border transition-colors disabled:opacity-50 ${
                    seleccionada.grupo
                      ? 'bg-brand-50 dark:bg-brand-950/40 text-brand-700 dark:text-brand-400 border-transparent'
                      : 'bg-gray-50 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 border-gray-200 dark:border-zinc-700 hover:bg-gray-100 dark:hover:bg-zinc-700'
                  }`}
                >
                  {seleccionada.grupo ? `${NOMBRE_GRUPO[seleccionada.grupo] || seleccionada.grupo} ▾` : '＋ Grupo'}
                </button>
                {menuGrupo && (
                  <div className="absolute right-0 top-full mt-1 bg-white dark:bg-zinc-900 rounded-xl shadow-lg dark:shadow-black/40 border border-gray-100 dark:border-zinc-700 py-1 z-30 min-w-[140px]">
                    {Object.entries(NOMBRE_GRUPO).map(([id, nombre]) => (
                      <button
                        key={id}
                        onClick={() => cambiarGrupo(id)}
                        className={`w-full text-left px-3 py-2 text-xs text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 flex items-center gap-2 ${
                          seleccionada.grupo === id ? 'font-semibold' : ''
                        }`}
                      >
                        {nombre}
                        {seleccionada.grupo === id && <span className="ml-auto text-gray-400 dark:text-zinc-500">✓</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {/* Selector de asignación */}
              <div className="relative" ref={menuAsignarRef}>
                <button
                  onClick={() => setMenuAsignar(v => !v)}
                  disabled={asignando}
                  className={`text-xs font-medium px-3 py-1.5 rounded-full border transition-colors disabled:opacity-50 ${
                    seleccionada.asignado_a
                      ? 'bg-brand-50 dark:bg-brand-950/40 text-brand-700 dark:text-brand-400 border-transparent'
                      : 'bg-gray-50 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 border-gray-200 dark:border-zinc-700 hover:bg-gray-100 dark:hover:bg-zinc-700'
                  }`}
                >
                  {seleccionada.asignado_a && usuarioPorId(seleccionada.asignado_a)
                    ? `${usuarioPorId(seleccionada.asignado_a).nombre} ▾`
                    : '＋ Asignar'}
                </button>
                {menuAsignar && (
                  <div className="absolute right-0 top-full mt-1 bg-white dark:bg-zinc-900 rounded-xl shadow-lg dark:shadow-black/40 border border-gray-100 dark:border-zinc-700 py-1 z-30 min-w-[160px] max-h-64 overflow-y-auto">
                    {usuarios.filter(u => u.activo && !idsSinChats.includes(u.id)).map(u => (
                      <button
                        key={u.id}
                        onClick={() => asignarA(u.id)}
                        className={`w-full text-left px-3 py-2 text-xs text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 flex items-center gap-2 ${
                          seleccionada.asignado_a === u.id ? 'font-semibold' : ''
                        }`}
                      >
                        {u.nombre}
                        {seleccionada.asignado_a === u.id && <span className="ml-auto text-gray-400 dark:text-zinc-500">✓</span>}
                      </button>
                    ))}
                    {usuarios.filter(u => u.activo && !idsSinChats.includes(u.id)).length === 0 && (
                      <p className="px-3 py-2 text-xs text-gray-400 dark:text-zinc-500">Sin usuarios activos</p>
                    )}
                  </div>
                )}
              </div>
              {/* Parcero: quién recomendó al contacto (queda en su lead) */}
              <div className="relative" ref={menuParceroRef}>
                <button
                  onClick={() => setMenuParcero(v => !v)}
                  disabled={guardandoParcero || !leadVinculado}
                  title={leadVinculado ? 'Quién lo recomendó' : 'Este contacto todavía no tiene lead'}
                  className={`text-xs font-medium px-3 py-1.5 rounded-full border transition-colors disabled:opacity-50 ${
                    leadVinculado?.parcero_id && parceroDe(leadVinculado.parcero_id)
                      ? 'bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300 border-transparent'
                      : 'bg-gray-50 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 border-gray-200 dark:border-zinc-700 hover:bg-gray-100 dark:hover:bg-zinc-700'
                  }`}
                >
                  {leadVinculado?.parcero_id && parceroDe(leadVinculado.parcero_id)
                    ? `Parcero: ${parceroDe(leadVinculado.parcero_id).nombre} ▾`
                    : '＋ Parcero'}
                </button>
                {menuParcero && (
                  <div className="absolute right-0 top-full mt-1 bg-white dark:bg-zinc-900 rounded-xl shadow-lg dark:shadow-black/40 border border-gray-100 dark:border-zinc-700 py-1 z-30 min-w-[180px] max-h-64 overflow-y-auto">
                    {parceros.filter(p => p.activo || p.id === leadVinculado?.parcero_id).map(p => (
                      <button
                        key={p.id}
                        onClick={() => elegirParcero(p.id === leadVinculado?.parcero_id ? null : p.id)}
                        className={`w-full text-left px-3 py-2 text-xs text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 flex items-center gap-2 ${
                          leadVinculado?.parcero_id === p.id ? 'font-semibold' : ''
                        }`}
                      >
                        {p.nombre}
                        {leadVinculado?.parcero_id === p.id && <span className="ml-auto text-gray-400 dark:text-zinc-500">✓</span>}
                      </button>
                    ))}
                    {parceros.filter(p => p.activo).length === 0 && (
                      <p className="px-3 py-2 text-xs text-gray-400 dark:text-zinc-500">No hay parceros cargados. Se agregan en Configuración &gt; Parceros.</p>
                    )}
                    {leadVinculado?.parcero_id && (
                      <>
                        <div className="border-t border-gray-100 dark:border-zinc-700 my-1" />
                        <button
                          onClick={() => elegirParcero(null)}
                          className="w-full text-left px-3 py-2 text-xs text-gray-400 dark:text-zinc-500 hover:bg-gray-50 dark:hover:bg-zinc-800"
                        >
                          Quitar parcero
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
              {/* Selector de etiqueta */}
              <div className="relative" ref={menuEtiquetaRef}>
                <button
                  onClick={() => setMenuEtiqueta(v => !v)}
                  disabled={etiquetando}
                  className={`text-xs font-medium px-3 py-1.5 rounded-full border transition-colors disabled:opacity-50 ${
                    seleccionada.etiqueta && ETIQUETAS[seleccionada.etiqueta]
                      ? `${ETIQUETAS[seleccionada.etiqueta].color} border-transparent`
                      : 'bg-gray-50 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 border-gray-200 dark:border-zinc-700 hover:bg-gray-100 dark:hover:bg-zinc-700'
                  }`}
                >
                  {seleccionada.etiqueta && ETIQUETAS[seleccionada.etiqueta]
                    ? `${ETIQUETAS[seleccionada.etiqueta].label} ▾`
                    : '＋ Etiquetar'}
                </button>
                {menuEtiqueta && (
                  <div className="absolute right-0 top-full mt-1 bg-white dark:bg-zinc-900 rounded-xl shadow-lg dark:shadow-black/40 border border-gray-100 dark:border-zinc-700 py-1 z-30 min-w-[140px]">
                    {Object.entries(ETIQUETAS).map(([id, info]) => (
                      <button
                        key={id}
                        onClick={() => asignarEtiqueta(id)}
                        className={`w-full text-left px-3 py-2 text-xs text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 flex items-center gap-2 ${
                          seleccionada.etiqueta === id ? 'font-semibold' : ''
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${info.dot}`} />
                        {info.label}
                        {seleccionada.etiqueta === id && <span className="ml-auto text-gray-400 dark:text-zinc-500">✓</span>}
                      </button>
                    ))}
                    {seleccionada.etiqueta && (
                      <>
                        <div className="border-t border-gray-100 dark:border-zinc-700 my-1" />
                        <button
                          onClick={() => asignarEtiqueta(seleccionada.etiqueta)}
                          className="w-full text-left px-3 py-2 text-xs text-gray-400 dark:text-zinc-500 hover:bg-gray-50 dark:hover:bg-zinc-800"
                        >
                          Quitar etiqueta
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
              <a
                href={`https://wa.me/${seleccionada.whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-sky-700 dark:text-sky-400 hover:text-sky-800 dark:hover:text-sky-300 font-medium"
              >
                Abrir en WhatsApp ↗
              </a>
            </div>
          </div>

          {/* Mensajes */}
          <div className="relative flex-1 min-h-0 flex flex-col">
          <div ref={contenedorChatRef} onScroll={alMoverChat} className="flex-1 overflow-y-auto px-6 py-4 space-y-2">
            {mensajes.length === 0 && (
              <p className="text-center text-sm text-gray-400 dark:text-zinc-500 py-8">No hay mensajes aún</p>
            )}
            {mensajesChat.map((msg, i) => (
              <Fragment key={msg.id}>
              {(i === 0 || claveDia(msg.created_at) !== claveDia(mensajesChat[i - 1].created_at)) && (
                <div className="sticky top-0 z-10 flex justify-center py-1">
                  <span className="rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-gray-500 shadow-sm backdrop-blur dark:bg-zinc-800/90 dark:text-zinc-300">
                    {etiquetaDia(msg.created_at)}
                  </span>
                </div>
              )}
              <div
                id={`msg-${msg.id}`}
                className={`group flex items-center gap-1 ${msg.direccion === 'saliente' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.direccion === 'saliente' && <AccionesMensaje msg={msg} alinearDerecha onResponder={m => { setRespondiendoA(m); inputRef.current?.focus() }} onReaccionar={reaccionar} />}
                <div className={`relative max-w-xs ${msg.reaccion_cliente || msg.reaccion_nuestra ? 'mb-4' : ''} lg:max-w-md xl:max-w-lg px-4 py-2.5 shadow-sm text-sm ${
                  msg.direccion === 'saliente'
                    ? 'bg-hero-sky text-zinc-950 dark:bg-sky-900/80 dark:text-sky-50'
                    : 'bg-white dark:bg-[#525252] text-gray-900 dark:text-zinc-100'
                } ${msg.id?.toString().startsWith('temp-') ? 'opacity-70' : ''}`}>
                  {msg.origen === 'bot' && (
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-700 dark:text-sky-200 mb-1">Asistente automático</p>
                  )}
                  {msg.respuesta_a_wamid && (() => {
                    const citado = mensajes.find(m => m.wa_message_id === msg.respuesta_a_wamid)
                    return (
                      <button
                        onClick={() => citado && document.getElementById(`msg-${citado.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                        className="mb-1.5 block w-full rounded-lg border-l-4 border-violet-400 bg-black/5 px-2.5 py-1.5 text-left dark:bg-white/10"
                      >
                        <span className="block text-xs font-semibold text-violet-600 dark:text-violet-300">
                          {!citado ? 'Mensaje citado' : citado.direccion === 'entrante' ? (nombreChat(seleccionada) || formatPhone(seleccionada.whatsapp)) : 'DreamsTour'}
                        </span>
                        <span className="line-clamp-2 block text-xs opacity-80">{citado ? resumenCita(citado) : 'No está en este chat'}</span>
                      </button>
                    )
                  })()}
                  {msg.tipo && msg.tipo !== 'texto' && <MediaMensaje msg={msg} />}
                  {textoVisible(msg) && <p className={`whitespace-pre-wrap break-words ${msg.tipo && msg.tipo !== 'texto' ? 'mt-2' : ''}`}>{textoVisible(msg)}</p>}
                  {msg.direccion === 'saliente' && msg.estado_envio === 'fallido' && (
                    <p className="mt-2 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300">
                      No se entregó. {textoFallo(msg.error_codigo, msg.error_envio)}
                    </p>
                  )}
                  <p className={`text-xs mt-1 text-right ${msg.direccion === 'saliente' ? 'text-zinc-700 dark:text-sky-200' : 'text-gray-400 dark:text-zinc-400'}`}>
                    {formatHora(msg.created_at)}
                    {msg.direccion === 'saliente' && (
                      <span className="ml-1"><EstadoMensaje msg={msg} /></span>
                    )}
                  </p>
                  {(msg.reaccion_cliente || msg.reaccion_nuestra) && (
                    <span
                      title={[msg.reaccion_cliente && `Cliente: ${msg.reaccion_cliente}`, msg.reaccion_nuestra && `Nosotros: ${msg.reaccion_nuestra}`].filter(Boolean).join(' · ')}
                      className={`absolute -bottom-4 ${msg.direccion === 'saliente' ? 'right-2' : 'left-2'} flex items-center gap-0.5 rounded-full border border-gray-200 bg-white px-1.5 py-0.5 text-sm leading-none shadow-sm dark:border-zinc-700 dark:bg-zinc-800`}
                    >
                      {msg.reaccion_cliente}{msg.reaccion_nuestra !== msg.reaccion_cliente && msg.reaccion_nuestra}
                      {msg.reaccion_cliente && msg.reaccion_nuestra && <span className="ml-0.5 text-[10px] text-gray-500 dark:text-zinc-400">2</span>}
                    </span>
                  )}
                </div>
                {msg.direccion !== 'saliente' && <AccionesMensaje msg={msg} onResponder={m => { setRespondiendoA(m); inputRef.current?.focus() }} onReaccionar={reaccionar} />}
              </div>
              </Fragment>
            ))}
            <div ref={chatBottomRef} />
          </div>
          {!chatAbajo && (
            <button
              onClick={() => bajarAlFinal(true)}
              title="Ir al último mensaje"
              aria-label="Ir al último mensaje"
              className="absolute bottom-4 right-6 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white text-gray-600 shadow-lg ring-1 ring-gray-200 transition-colors hover:bg-gray-50 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700 dark:hover:bg-zinc-700"
            >
              <Ic n="down" className="h-5 w-5" />
              {nuevosSinVer > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-hero-sky text-zinc-950 text-[11px] font-semibold flex items-center justify-center">
                  {nuevosSinVer}
                </span>
              )}
            </button>
          )}
          </div>

          {/* Input de envío */}
          {ventanaCerrada ? (
            <div className="bg-amber-50 dark:bg-amber-950/30 border-t border-amber-200 dark:border-amber-900 px-6 py-4">
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">Pasaron más de 24 horas desde el último mensaje de este contacto</p>
              <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
                Meta solo permite responder con texto libre dentro de las 24 horas. Cuando el contacto vuelva a escribir se habilita de nuevo; para retomarlo antes hace falta una plantilla aprobada. También se le puede escribir desde el celular de la agencia o WhatsApp Web (gratis, aparece acá igual).
              </p>
              <PanelPlantillas conversacion={seleccionada} usuarioId={miUsuarioId} onEnviado={() => sacarMarcaNueva(seleccionada.id)} />
            </div>
          ) : (
          <>
          {respondiendoA && (
            <div className="bg-white dark:bg-zinc-900 border-t border-gray-200 dark:border-zinc-800 px-4 pt-3 flex items-center gap-3">
              <div className="min-w-0 flex-1 rounded-lg border-l-4 border-violet-400 bg-gray-50 px-3 py-1.5 dark:bg-zinc-800">
                <p className="text-xs font-semibold text-violet-600 dark:text-violet-300">
                  Respondiendo a {respondiendoA.direccion === 'entrante' ? (nombreChat(seleccionada) || formatPhone(seleccionada.whatsapp)) : 'DreamsTour'}
                </p>
                <p className="truncate text-xs text-gray-600 dark:text-zinc-300">{resumenCita(respondiendoA)}</p>
              </div>
              <button
                onClick={() => setRespondiendoA(null)}
                aria-label="Cancelar respuesta"
                className="text-lg text-gray-400 dark:text-zinc-500 hover:text-gray-600 dark:hover:text-zinc-300 shrink-0"
              >✕</button>
            </div>
          )}
          {cargandoAdjunto && (
            <div className="bg-white dark:bg-zinc-900 border-t border-gray-200 dark:border-zinc-800 px-4 pt-3 flex items-center gap-2 text-xs text-gray-500 dark:text-zinc-400">
              <span className="w-3 h-3 rounded-full border-2 border-gray-300 border-t-hero-sky animate-spin dark:border-zinc-600 dark:border-t-hero-sky" />
              Cargando el archivo de la respuesta rápida...
            </div>
          )}
          {adjunto && !revisandoAudio && (
            <div className="bg-white dark:bg-zinc-900 border-t border-gray-200 dark:border-zinc-800 px-4 pt-3 flex items-center gap-3">
              {adjuntoPreview && <img src={adjuntoPreview} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0" />}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-gray-800 dark:text-zinc-200 truncate">{adjunto.name}</p>
                <p className="text-xs text-gray-400 dark:text-zinc-500">
                  {formatoTamano(adjunto.size)}
                  {tipoAdjunto(adjunto) === 'audio' ? ' - el texto se envía como mensaje aparte' : ' - podés escribir un texto para acompañarlo'}
                </p>
              </div>
              <button
                onClick={() => setAdjunto(null)}
                disabled={enviando}
                className="text-xs text-gray-500 dark:text-zinc-400 hover:text-red-500 disabled:opacity-40 font-medium shrink-0"
              >
                Quitar
              </button>
            </div>
          )}
          <div className="bg-white dark:bg-zinc-900 border-t border-gray-200 dark:border-zinc-800 px-2.5 py-2 sm:px-4 sm:py-3 flex items-end gap-1 sm:gap-3">
            {grabando ? (
              <>
                <button
                  onClick={() => detenerGrabacion(true)}
                  title="Cancelar grabación"
                  className="w-8 h-8 sm:w-[42px] sm:h-[42px] shrink-0 flex items-center justify-center rounded-2xl border border-gray-200 dark:border-zinc-700 text-gray-500 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors"
                >
                  <Ic n="trash" className="w-4 h-4" />
                </button>
                <div className="flex-1 min-w-0 flex items-center gap-2 rounded-2xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-4" style={{ minHeight: '42px' }}>
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${pausado ? 'bg-gray-400' : 'bg-red-500 animate-pulse'}`} />
                  <span className="text-sm text-gray-700 dark:text-zinc-200 font-medium">{pausado ? 'Pausado' : 'Grabando...'}</span>
                  <span className="text-sm text-gray-400 dark:text-zinc-500 font-mono ml-auto">{mmss(segundosGrabados)}</span>
                </div>
                <button
                  onClick={pausado ? reanudarGrabacion : pausarGrabacion}
                  title={pausado ? 'Reanudar grabación' : 'Pausar grabación'}
                  className="w-8 h-8 sm:w-[42px] sm:h-[42px] shrink-0 flex items-center justify-center rounded-2xl border border-gray-200 dark:border-zinc-700 text-gray-500 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors"
                >
                  <Ic n={pausado ? 'mic' : 'pause'} className="w-4 h-4" />
                </button>
                <button
                  onClick={() => detenerGrabacion(false)}
                  title="Terminar grabación"
                  className="w-8 h-8 sm:w-[42px] sm:h-[42px] shrink-0 flex items-center justify-center rounded-2xl bg-hero-sky hover:brightness-95 !text-zinc-950 text-white transition-colors"
                >
                  <Ic n="check" className="w-4 h-4" />
                </button>
              </>
            ) : revisandoAudio ? (
              <>
                <button
                  onClick={descartarAudio}
                  disabled={enviando}
                  title="Descartar audio"
                  className="w-8 h-8 sm:w-[42px] sm:h-[42px] shrink-0 flex items-center justify-center rounded-2xl border border-gray-200 dark:border-zinc-700 text-gray-500 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800 disabled:opacity-40 transition-colors"
                >
                  <Ic n="trash" className="w-4 h-4" />
                </button>
                <div className="flex-1 min-w-0 flex items-center gap-2.5 rounded-2xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3" style={{ minHeight: '42px' }}>
                  <audio
                    ref={audioPreviewRef}
                    src={audioPreviewUrlRef.current || undefined}
                    onPlay={() => setReproduciendo(true)}
                    onPause={() => setReproduciendo(false)}
                    onTimeUpdate={e => setTiempoReproduccion(e.currentTarget.currentTime)}
                    onEnded={() => { setReproduciendo(false); setTiempoReproduccion(0) }}
                    className="hidden"
                  />
                  <button
                    onClick={alternarReproduccion}
                    title={reproduciendo ? 'Pausar' : 'Escuchar'}
                    className="w-7 h-7 shrink-0 flex items-center justify-center rounded-full bg-hero-sky hover:brightness-95 !text-zinc-950 text-white transition-colors"
                  >
                    <Ic n={reproduciendo ? 'pause' : 'play'} className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={duracionAudio || 1}
                    step={0.1}
                    value={Math.min(tiempoReproduccion, duracionAudio || 1)}
                    onChange={e => saltarAPosicion(Number(e.target.value))}
                    className="flex-1 min-w-0 accent-green-500"
                  />
                  <span className="text-xs text-gray-400 dark:text-zinc-500 font-mono shrink-0">
                    {mmss(reproduciendo || tiempoReproduccion ? tiempoReproduccion : duracionAudio)}
                  </span>
                </div>
                <button
                  onClick={enviar}
                  disabled={enviando}
                  title="Enviar audio"
                  className="w-8 h-8 sm:w-[42px] sm:h-[42px] shrink-0 flex items-center justify-center rounded-2xl bg-hero-sky hover:brightness-95 !text-zinc-950 disabled:opacity-40 text-white transition-colors"
                >
                  {enviando ? '...' : <Ic n="send" className="w-4 h-4" />}
                </button>
              </>
            ) : (
            <>
            <div className="relative flex-1 min-w-0">
              {atajoAbierto && (
                <div className="absolute bottom-full left-0 right-0 mb-2 bg-white dark:bg-zinc-900 rounded-xl shadow-lg dark:shadow-black/40 border border-gray-100 dark:border-zinc-700 z-10 flex flex-col">
                  <div className="max-h-56 overflow-y-auto py-1">
                    {opcionesAtajo.map((r, i) => (
                      <button
                        key={r.id}
                        ref={el => { if (el && i === atajoResaltado && atajoPorTeclado.current) el.scrollIntoView({ block: 'nearest' }) }}
                        onMouseDown={e => { e.preventDefault(); elegirAtajo(r) }}
                        onMouseEnter={() => { atajoPorTeclado.current = false; setAtajoIdx(i) }}
                        className={`w-full text-left px-3 py-2 ${i === atajoResaltado ? 'bg-gray-100 dark:bg-zinc-800' : ''}`}
                      >
                        <p className="text-xs font-semibold text-gray-700 dark:text-zinc-300">
                          {r.adjunto_path && <Ic n="clip" className="mr-1 inline-block h-3 w-3 align-[-2px] text-gray-400 dark:text-zinc-500" />}
                          {r.titulo}
                        </p>
                        <p className="text-xs text-gray-400 dark:text-zinc-500 truncate">{r.texto || 'Solo archivo adjunto'}</p>
                      </button>
                    ))}
                  </div>
                  <p className="px-3 py-1.5 text-[10px] text-gray-400 dark:text-zinc-500 border-t border-gray-100 dark:border-zinc-800">
                    ↑ ↓ para moverte · Enter o Tab para elegir · Esc para cerrar
                  </p>
                </div>
              )}
              <textarea
                ref={inputRef}
                rows={1}
                value={texto}
                onChange={e => {
                  setTexto(e.target.value)
                  setCursorMensaje(e.target.selectionStart)
                  setAtajoIdx(0)
                  setAtajoCerrado(false)
                  ajustarAltoMensaje(e.target)
                }}
                onSelect={e => setCursorMensaje(e.target.selectionStart)}
                onKeyDown={e => {
                  if (atajoAbierto) {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault()
                      atajoPorTeclado.current = true
                      setAtajoIdx(Math.min(atajoResaltado + 1, opcionesAtajo.length - 1))
                      return
                    }
                    if (e.key === 'ArrowUp') {
                      e.preventDefault()
                      atajoPorTeclado.current = true
                      setAtajoIdx(Math.max(atajoResaltado - 1, 0))
                      return
                    }
                    if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') {
                      e.preventDefault()
                      elegirAtajo(opcionesAtajo[atajoResaltado])
                      return
                    }
                    if (e.key === 'Escape') {
                      e.preventDefault()
                      setAtajoCerrado(true)
                      return
                    }
                  }
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    enviar()
                  }
                }}
                placeholder="Mensaje... (/ atajos rápidos)"
                className="w-full border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 rounded-full sm:rounded-2xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-hero-sky resize-none barra-oscura"
                style={{ minHeight: '42px', overflowY: 'hidden' }}
              />
            </div>
            {/* Botones a la derecha, en una fila arriba de Enviar (pedido de Cristian, 2026-10-24):
                así el cuadro del mensaje usa todo el ancho. */}
            <div className="shrink-0 flex flex-col items-stretch gap-1.5">
                <div className="flex items-center justify-end gap-1">
                {/* En el celular el campo de texto ya viene justo de ancho — este botón
                    se saca ahí porque escribir "/" en el mensaje hace lo mismo. */}
                <BotonFormulario conversacion={seleccionada} usuarioId={miUsuarioId} onEnviado={() => sacarMarcaNueva(seleccionada.id)} />
                <div className="relative shrink-0 hidden sm:block" ref={menuRespuestasRef}>
                  <button
                    onClick={alternarMenuRespuestas}
                    title="Respuestas rápidas (también podés escribir / en el mensaje)"
                    className="w-8 h-8 flex items-center justify-center rounded-xl border border-gray-200 dark:border-zinc-700 text-gray-500 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>
                      <line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="13" y2="17"/>
                    </svg>
                  </button>
                  {menuRespuestas && (
                    <div className="absolute bottom-full right-0 mb-2 bg-white dark:bg-zinc-900 rounded-xl shadow-lg dark:shadow-black/40 border border-gray-100 dark:border-zinc-700 z-10 w-[280px] max-w-[calc(100vw-2rem)] flex flex-col">
                      {respuestasRapidas.length === 0 ? (
                        <p className="px-3 py-2 text-xs text-gray-400 dark:text-zinc-500">
                          Sin respuestas guardadas — armalas en Configuración → Respuestas rápidas.
                        </p>
                      ) : (
                        <>
                          <div className="p-2 border-b border-gray-100 dark:border-zinc-800">
                            <input
                              type="text"
                              autoFocus
                              value={busquedaRespuestas}
                              onChange={e => setBusquedaRespuestas(e.target.value)}
                              onKeyDown={e => {
                                if (e.key === 'Enter' && respuestasDelMenu[0]) {
                                  e.preventDefault()
                                  insertarRespuesta(respuestasDelMenu[0])
                                }
                              }}
                              placeholder="Buscar respuesta..."
                              className="w-full border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-hero-sky"
                            />
                          </div>
                          <div className="max-h-56 overflow-y-auto py-1">
                            {respuestasDelMenu.length === 0 ? (
                              <p className="px-3 py-2 text-xs text-gray-400 dark:text-zinc-500">No hay respuestas con eso.</p>
                            ) : (
                              respuestasDelMenu.map(r => (
                                <button
                                  key={r.id}
                                  onClick={() => insertarRespuesta(r)}
                                  className="w-full text-left px-3 py-2 hover:bg-gray-50 dark:hover:bg-zinc-800"
                                >
                                  <p className="text-xs font-semibold text-gray-700 dark:text-zinc-300">
                                    {r.adjunto_path && <Ic n="clip" className="mr-1 inline-block h-3 w-3 align-[-2px] text-gray-400 dark:text-zinc-500" />}
                                    {r.titulo}
                                  </p>
                                  <p className="text-xs text-gray-400 dark:text-zinc-500 truncate">{r.texto || 'Solo archivo adjunto'}</p>
                                </button>
                              ))
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  hidden
                  accept="image/jpeg,image/png,video/mp4,video/3gpp,audio/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt"
                  onChange={elegirArchivo}
                />
                <div className="relative shrink-0">
                  <button
                    onClick={() => setEmojisAbierto(v => !v)}
                    disabled={enviando}
                    title="Emojis"
                    aria-label="Emojis"
                    className="w-8 h-8 flex items-center justify-center rounded-xl border-0 sm:border sm:border-gray-200 sm:dark:border-zinc-700 text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 sm:hover:bg-gray-50 disabled:opacity-40 transition-colors"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="w-4 h-4"><circle cx="12" cy="12" r="9" /><path d="M8.5 14.5a4.5 4.5 0 007 0M9 9.5h.01M15 9.5h.01" /></svg>
                  </button>
                  {emojisAbierto && <SelectorEmojis onElegir={insertarEmoji} onCerrar={() => setEmojisAbierto(false)} className="absolute bottom-full right-0 mb-2" />}
                </div>
                <button
                  onClick={() => fileRef.current?.click()}
                  disabled={enviando}
                  title="Adjuntar foto, documento, audio o video"
                  className="w-8 h-8 shrink-0 flex items-center justify-center rounded-xl border-0 sm:border sm:border-gray-200 sm:dark:border-zinc-700 text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 sm:hover:bg-gray-50 disabled:opacity-40 transition-colors"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                    <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
                  </svg>
                </button>
                <button
                  onClick={iniciarGrabacion}
                  disabled={enviando}
                  title="Grabar un audio"
                  className="w-8 h-8 shrink-0 flex items-center justify-center rounded-xl border-0 sm:border sm:border-gray-200 sm:dark:border-zinc-700 text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 sm:hover:bg-gray-50 disabled:opacity-40 transition-colors"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8" />
                  </svg>
                </button>
              </div>
              <button
                onClick={enviar}
                disabled={enviando || cargandoAdjunto || (!texto.trim() && !adjunto)}
                title="Enviar"
                className="bg-hero-sky hover:brightness-95 !text-zinc-950 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold w-full h-9 sm:h-[42px] px-5 rounded-2xl text-sm transition-colors shrink-0 flex items-center justify-center"
              >
                {enviando ? (
                  '...'
                ) : (
                  <>
                    <Ic n="send" className="w-4 h-4 sm:hidden" />
                    <span className="hidden sm:inline">Enviar</span>
                  </>
                )}
              </button>
            </div>
            </>
            )}
          </div>
          {errorGrabacion && (
            <p className="px-4 pb-2 -mt-1 text-xs text-red-500 dark:text-red-400 bg-white dark:bg-zinc-900">{errorGrabacion}</p>
          )}
          </>
          )}
        </div>
      ) : (
        // Sin conversación elegida: en el celular no hay nada que mostrar acá (se ve la lista), en la compu sí
        <div className="chat-fondo flex-1 hidden lg:flex items-center justify-center">
          <div className="text-center text-gray-500 dark:text-zinc-400">
            <span className="mb-4 flex justify-center text-gray-300 dark:text-zinc-600"><Ic n="chat" className="h-14 w-14" /></span>
            <p className="font-semibold text-lg text-gray-700 dark:text-zinc-300">WhatsApp CRM</p>
            <p className="text-sm mt-1 text-gray-400 dark:text-zinc-500">Seleccioná una conversación para ver los mensajes</p>
          </div>
        </div>
      )}

      {/* Panel derecho — ficha del cliente. En la compu es una columna más; en el celular tapa
          toda la pantalla (se cierra con la ✕ o tocando "Cliente" de nuevo). */}
      {panelCliente && seleccionada && (
        <div className="fixed inset-0 z-50 lg:static lg:inset-auto lg:z-auto lg:w-80 lg:rounded-3xl lg:shadow-sm bg-white dark:bg-zinc-900 flex flex-col shrink-0 overflow-y-auto">
          <div className="px-5 py-4 border-b border-gray-100 dark:border-zinc-800 flex items-center justify-between">
            <p className="font-semibold text-gray-900 dark:text-zinc-100">Ficha del contacto</p>
            <button
              onClick={() => setPanelCliente(false)}
              aria-label="Cerrar"
              className="lg:hidden text-xl text-gray-400 dark:text-zinc-500 hover:text-gray-600 dark:hover:text-zinc-300"
            >✕</button>
          </div>
          <div className="p-5 space-y-5">
            {!cargandoCliente && <NotasRapidas key={fichaAbierta ? "con-ficha" : "sin-ficha"} leadId={leadVinculado?.id} clienteId={clienteVinculado?.id} />}
            <ArchivosCompartidos key={seleccionada?.id} mensajes={mensajes} />
            <DatosDeLaConversacion datos={datosViaje} />
            <div className="flex flex-col gap-2">
              <button
                onClick={() => setModalReserva(true)}
                className="w-full bg-brand-600 dark:bg-brand-500 hover:bg-brand-700 dark:hover:bg-brand-600 text-white text-sm font-semibold py-2.5 rounded-xl transition-colors"
              >
                + Nueva reserva
              </button>
              <button
                onClick={() => navigate(urlNuevaPropuesta())}
                className="w-full border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 text-sm font-semibold py-2.5 rounded-xl transition-colors"
              >
                + Nueva propuesta
              </button>
            </div>

            {cargandoCliente ? (
              <p className="text-sm text-gray-400 dark:text-zinc-500">Cargando...</p>
            ) : clienteVinculado ? (
              <div>
                <p className="text-xs text-gray-400 dark:text-zinc-500 uppercase tracking-wide mb-1">Cliente</p>
                <p className="font-semibold text-gray-900 dark:text-zinc-100">{clienteVinculado.nombre}</p>
                {(clienteVinculado.pais || clienteVinculado.ciudad) && (
                  <p className="text-xs text-gray-400 dark:text-zinc-500 mt-0.5">
                    {[clienteVinculado.pais, clienteVinculado.ciudad].filter(Boolean).join(', ')}
                  </p>
                )}
                {clienteVinculado.cantidad_pasajeros && (
                  <p className="text-xs text-gray-400 dark:text-zinc-500">
                    {clienteVinculado.cantidad_pasajeros} pasajero{clienteVinculado.cantidad_pasajeros !== 1 ? 's' : ''} habitual
                  </p>
                )}
                {leadVinculado && (
                  <button
                    onClick={abrirFicha}
                    className="text-xs text-brand-600 dark:text-brand-400 hover:underline font-medium mt-2"
                  >
                    Ver ficha completa →
                  </button>
                )}
              </div>
            ) : (
              <div>
                <p className="text-sm text-gray-500 dark:text-zinc-400 mb-2">Todavía no es cliente — sigue siendo un contacto/lead.</p>
                <button
                  onClick={convertirEnCliente}
                  disabled={convirtiendoCliente}
                  className="w-full border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 disabled:opacity-50 text-sm font-semibold py-2.5 rounded-xl transition-colors"
                >
                  {convirtiendoCliente ? 'Convirtiendo...' : 'Convertir a cliente'}
                </button>
                {leadVinculado && (
                  <button
                    onClick={abrirFicha}
                    className="text-xs text-brand-600 dark:text-brand-400 hover:underline font-medium mt-2"
                  >
                    Ver ficha completa →
                  </button>
                )}
              </div>
            )}

            {reservasCliente.length > 0 && (
              <div>
                <p className="text-xs text-gray-400 dark:text-zinc-500 uppercase tracking-wide mb-2">Reservas ({reservasCliente.length})</p>
                <div className="space-y-2">
                  {reservasCliente.slice(0, 5).map(r => (
                    <div key={r.id} className="bg-gray-50 dark:bg-zinc-800/60 rounded-lg px-3 py-2">
                      <p className="text-xs font-medium text-gray-800 dark:text-zinc-200 truncate">{r.excursiones?.nombre || 'Paseo'}</p>
                      <p className="text-[11px] text-gray-400 dark:text-zinc-500 capitalize">
                        {r.fecha ? new Date(r.fecha + 'T12:00:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'} · {r.estado}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {propuestasCliente.length > 0 && (
              <div>
                <p className="text-xs text-gray-400 dark:text-zinc-500 uppercase tracking-wide mb-2">Propuestas ({propuestasCliente.length})</p>
                <div className="space-y-2">
                  {propuestasCliente.slice(0, 5).map(p => (
                    <div key={p.id} className="bg-gray-50 dark:bg-zinc-800/60 rounded-lg px-3 py-2">
                      <p className="text-xs font-medium text-gray-800 dark:text-zinc-200">{p.moneda} {Number(p.total || 0).toLocaleString('es-AR')}</p>
                      <p className="text-[11px] text-gray-400 dark:text-zinc-500 capitalize">{p.estado}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {modalReserva && seleccionada && (
        <ModalNuevaReserva
          excursiones={excursiones}
          onGuardar={crearReservaDesdeChat}
          onCerrar={() => setModalReserva(false)}
          valoresIniciales={{
            cliente_nombre: clienteVinculado?.nombre || datosViaje.nombre || nombreChat(seleccionada) || '',
            cliente_whatsapp: seleccionada.whatsapp || '',
            cliente_id: clienteVinculado?.id || null,
            ...(datosViaje.adultos !== null ? { adultos: datosViaje.adultos } : {}),
            ...(datosViaje.menores !== null ? { menores: datosViaje.menores } : {}),
          }}
        />
      )}

      {fichaAbierta && leadVinculado && String(leadVinculado.id) === fichaAbierta && (
        <FichaPersona
          lead={leadVinculado}
          onLeadActualizado={l => setLeadVinculado(l)}
          onCerrar={cerrarFicha}
        />
      )}
    </div>
  )
}
