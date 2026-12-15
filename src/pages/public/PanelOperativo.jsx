// Link personal del guía o del chofer (sin sesión de admin): ve el aviso de cada
// operación que le toca, en portugués, con un botón "Recebido" y, por cada
// pasajero, un botón para mandarle el mensaje por SU PROPIO WhatsApp (gratis,
// no sale por la API de Meta). Reemplaza las plantillas aviso_guia/aviso_chofer.
import { useState, useEffect, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { panelOperativoApi } from '../../lib/supabase.js'
import { useSincronizado } from '../../lib/useSincronizado.js'
import Ic, { IcGrande } from '../../components/admin/dashboard/Ic.jsx'
import InstalarAppOperativo, { datosDelCelular, NOMBRE_APP } from '../../components/public/InstalarAppOperativo.jsx'
import TextoConTelefonos from '../../components/public/TextoConTelefonos.jsx'
import CobrosGuia from '../../components/public/CobrosGuia.jsx'

const TABLA = { guia: 'guias', chofer: 'choferes' }
const CAMPO = { guia: 'guia_id', chofer: 'chofer_id' }
const TITULO = { guia: 'Guia', chofer: 'Motorista' }

function formatoFecha(iso) {
  if (!iso) return ''
  return new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
}
function formatoHora(iso) {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

function Aviso({ aviso, onConfirmar, cambiando }) {
  const confirmado = !!aviso.confirmado_at
  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-zinc-100">{aviso.operaciones?.excursiones?.nombre}</p>
          <p className="text-xs capitalize text-zinc-500">{formatoFecha(aviso.operaciones?.fecha)}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${confirmado ? 'bg-emerald-950/50 text-emerald-400' : 'bg-amber-950/40 text-amber-400'}`}>
          {confirmado ? `Recebido às ${formatoHora(aviso.confirmado_at)}` : 'Novo aviso'}
        </span>
      </div>

      <TextoConTelefonos texto={aviso.mensaje} className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-200" />

      <div className="mt-4 space-y-2 border-t border-zinc-800 pt-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Mandar mensagem para os passageiros</p>
        {(aviso.pasajeros || []).map((p, i) => (
          <a
            key={i}
            href={p.whatsapp ? `https://wa.me/${p.whatsapp}?text=${encodeURIComponent(p.mensajeWa)}` : undefined}
            target="_blank"
            rel="noopener noreferrer"
            aria-disabled={!p.whatsapp}
            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-sm transition-colors ${
              p.whatsapp
                ? 'border-zinc-700 bg-zinc-800 text-zinc-100 hover:bg-zinc-700'
                : 'pointer-events-none border-zinc-800 bg-zinc-900 text-zinc-600'
            }`}
          >
            <span className="truncate">{p.nombre} <span className="text-zinc-500">· {p.personas} {p.personas === 1 ? 'pessoa' : 'pessoas'}</span></span>
            <Ic n="send" className="h-4 w-4 shrink-0 text-emerald-400" />
          </a>
        ))}
      </div>

      <button
        onClick={() => onConfirmar(aviso)}
        disabled={cambiando}
        className={`mt-4 w-full rounded-xl py-2.5 text-sm font-semibold transition-colors disabled:opacity-50 ${
          confirmado ? 'border border-zinc-700 text-zinc-400 hover:bg-zinc-800' : 'bg-emerald-600 text-white hover:bg-emerald-500'
        }`}
      >
        {confirmado ? 'Desfazer "Recebido"' : 'Recebido'}
      </button>
    </div>
  )
}

// Instalable como ícono en el celular — choferes (pedido de Cristian, 2026-10-09) y guías
// (2026-11-29). Cada tag se agrega/saca a mano del <head> porque esta es una SPA con un solo
// index.html: todas las rutas comparten el mismo documento, así que no se puede dejar esto
// fijo ahí (rompería el resto del sitio). El manifest es por persona (ver api/chofer-manifest.js)
// para que el ícono instalado abra siempre SU link, no uno genérico.
function useInstalablePWA(tipo, token) {
  const [instalador, setInstalador] = useState(null) // el aviso de Chrome para instalar, si lo ofrece
  const [recienInstalada, setRecienInstalada] = useState(false)

  useEffect(() => {
    // Se escucha antes de agregar el manifest: Chrome avisa una sola vez, apenas puede instalar
    const guardar = (e) => { e.preventDefault(); setInstalador(e) }
    const instalado = () => { setInstalador(null); setRecienInstalada(true) }
    window.addEventListener('beforeinstallprompt', guardar)
    window.addEventListener('appinstalled', instalado)
    const agregados = []
    const agregar = (tag, attrs) => {
      const el = document.createElement(tag)
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v))
      document.head.appendChild(el)
      agregados.push(el)
    }
    agregar('link', { rel: 'manifest', href: `/api/chofer-manifest?token=${token}&tipo=${tipo}` })
    agregar('link', { rel: 'apple-touch-icon', href: '/icon-chofer-192.png' })
    agregar('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' })
    agregar('meta', { name: 'apple-mobile-web-app-title', content: NOMBRE_APP[tipo] })
    agregar('meta', { name: 'theme-color', content: '#000000' })

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw-chofer.js', { scope: `/${tipo}/` }).catch(() => {})
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', guardar)
      window.removeEventListener('appinstalled', instalado)
      agregados.forEach((el) => el.remove())
    }
  }, [tipo, token])

  async function instalar() {
    if (!instalador) return
    instalador.prompt()
    await instalador.userChoice.catch(() => {})
    setInstalador(null) // sirve una sola vez
  }

  return { instalador, instalar, recienInstalada }
}

// Notificaciones push (parte 2 del ícono instalable, pedido de Cristian 2026-10-09), para
// choferes y guías. Hay que pedirle permiso al usuario con un toque suyo
// (no se puede pedir solo al entrar), por eso es un botón y no algo automático.
const VAPID_PUBLIC_KEY = 'BJoB-50M9BKcf0or8UrCaxPvIOoD4_H60od0lBCOGHTFXj1J4tTBSn60yQExLUBpZogGjCq45tTtHbTQgewF2_g'

function urlBase64ToUint8Array(base64url) {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4)
  const base64 = (base64url + pad).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)))
}

function BotonNotificaciones({ tipo, personaId }) {
  // cargando | no_soportado | denegado | inactivo | activando | activo
  const [estado, setEstado] = useState('cargando')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      setEstado('no_soportado')
      return
    }
    if (Notification.permission === 'denied') { setEstado('denegado'); return }
    // "Activadas" solo si además quedaron guardadas para esta persona: que el celular tenga el
    // permiso no alcanza para que le lleguen
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then(async (sub) => {
        if (!sub) return setEstado('inactivo')
        const { data } = (await panelOperativoApi.getPush(sub.endpoint)) || {}
        setEstado(data?.[CAMPO[tipo]] === personaId ? 'activo' : 'inactivo')
      })
      .catch(() => setEstado('inactivo'))
  }, [tipo, personaId])

  async function activar() {
    setEstado('activando')
    setError('')
    try {
      const permiso = await Notification.requestPermission()
      // Si cerró la pregunta sin contestar, puede volver a tocar el botón
      if (permiso !== 'granted') { setEstado(permiso === 'denied' ? 'denegado' : 'inactivo'); return }
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      })
      const { error: errGuardar } = await panelOperativoApi.guardarPush(CAMPO[tipo], personaId, sub.toJSON())
      if (errGuardar) throw errGuardar
      setEstado('activo')
    } catch (err) {
      setError(err.message || 'Não foi possível ativar')
      setEstado('inactivo')
    }
  }

  const { ios, instalada } = datosDelCelular()

  if (estado === 'cargando') return null

  // En un iPhone sin instalar no hay notificaciones (lo explican los pasos de instalación); si ya
  // la abrió desde el ícono y sigue sin haber, el iPhone está desactualizado.
  if (estado === 'no_soportado') {
    if (!ios || !instalada) return null
    return (
      <p className="text-center text-xs text-amber-400">
        Para receber notificações, atualize o iPhone (iOS 16.4 ou mais novo) em Ajustes &gt; Geral &gt; Atualização de Software.
      </p>
    )
  }

  if (estado === 'activo') {
    return (
      <p className="flex items-center justify-center gap-1.5 text-xs text-emerald-400">
        <Ic n="check" className="h-3.5 w-3.5" /> Notificações ativadas
      </p>
    )
  }

  return (
    <div className="text-center">
      <button
        onClick={activar}
        disabled={estado === 'activando' || estado === 'denegado'}
        className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
      >
        <Ic n="bell" className="h-3.5 w-3.5" />
        {estado === 'activando' ? 'Ativando...' : estado === 'denegado' ? 'Notificações bloqueadas no celular' : 'Ativar notificações'}
      </button>
      {estado === 'denegado' && (
        <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
          {ios
            ? `Para liberar: Ajustes > Notificações > ${NOMBRE_APP[tipo]} > Permitir Notificações. Depois abra o aplicativo de novo.`
            : `Para liberar: toque e segure o ícone ${NOMBRE_APP[tipo]} > Informações do app > Notificações > Permitir. Depois abra o aplicativo de novo.`}
        </p>
      )}
      {error && <p className="mt-1 text-[11px] text-red-400">{error}</p>}
    </div>
  )
}

export default function PanelOperativo({ tipo }) {
  const { token } = useParams()
  const [persona, setPersona] = useState(undefined) // undefined = cargando, null = no existe
  const [avisos, setAvisos] = useState([])
  const [cambiandoId, setCambiandoId] = useState(null)
  const { instalador, instalar, recienInstalada } = useInstalablePWA(tipo, token)

  const cargarAvisos = useCallback(async (personaId) => {
    if (!personaId) return
    const { data } = await panelOperativoApi.getAvisos(CAMPO[tipo], personaId)
    setAvisos(data || [])
    // El primer vistazo marca leído lo que todavía no lo estaba (no bloquea la pantalla).
    // Ojo: el builder de supabase-js es "lazy" (thenable) y no manda el pedido hasta que
    // algo llama a su .then()/await, por eso va con Promise.all en vez de dejarlo suelto.
    const sinLeer = (data || []).filter((a) => !a.leido_at)
    if (sinLeer.length) Promise.all(sinLeer.map((a) => panelOperativoApi.marcarLeido(a.id))).catch(() => {})
  }, [tipo])

  useEffect(() => {
    panelOperativoApi.getPorToken(TABLA[tipo], token).then(({ data }) => {
      setPersona(data || null)
      if (data) cargarAvisos(data.id)
    })
  }, [tipo, token, cargarAvisos])

  useSincronizado(() => cargarAvisos(persona?.id), ['operaciones_avisos'])

  async function onConfirmar(aviso) {
    setCambiandoId(aviso.id)
    await panelOperativoApi.marcarConfirmado(aviso.id, !aviso.confirmado_at)
    await cargarAvisos(persona.id)
    setCambiandoId(null)
  }

  return (
    <div className="min-h-screen bg-black px-4 py-8 text-zinc-100">
      <div className="mx-auto max-w-md space-y-5">
        <div className="text-center">
          <img src="/logo-panel.png" alt="DreamTours" className="mx-auto mb-3 h-auto w-28" />
          {persona && <p className="text-sm text-zinc-500">{TITULO[tipo]} · <span className="font-semibold text-zinc-200">{persona.nombre}</span></p>}
        </div>

        {persona && (
          <>
            <InstalarAppOperativo tipo={tipo} instalador={instalador} onInstalar={instalar} recienInstalada={recienInstalada} />
            <BotonNotificaciones tipo={tipo} personaId={persona.id} />
          </>
        )}

        {persona === undefined && <p className="text-center text-sm text-zinc-500">Carregando...</p>}

        {persona === null && (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6 text-center">
            <IcGrande n="alert" />
            <p className="text-sm text-zinc-400">Este link não é válido. Fale com a DreamTours para receber o link correto.</p>
          </div>
        )}

        {persona && avisos.length === 0 && (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6 text-center">
            <IcGrande n="chat" />
            <p className="text-sm text-zinc-400">Ainda não tem nenhum aviso.</p>
          </div>
        )}

        {persona && avisos.map((a) => (
          <Aviso key={a.id} aviso={a} onConfirmar={onConfirmar} cambiando={cambiandoId === a.id} />
        ))}

        {persona && tipo === 'guia' && <CobrosGuia token={token} />}
      </div>
    </div>
  )
}
