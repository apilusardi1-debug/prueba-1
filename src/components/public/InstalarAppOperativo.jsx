// Pasos para instalar el link del chofer o del guía como app en su celular, en portugués. En iPhone es
// obligatorio: las notificaciones solo existen si se abre desde el ícono de la pantalla de
// inicio. En Android, si Chrome ofrece instalar, aparece además un botón que lo hace solo.
import { useState } from 'react'
import Ic from '../admin/dashboard/Ic.jsx'

export function datosDelCelular() {
  const ua = navigator.userAgent || ''
  // Los iPad nuevos se presentan como Mac: se los reconoce por la pantalla táctil
  const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const instalada = !!window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
  return { ios, instalada }
}

// Nombre que queda debajo del ícono en el celular (el mismo que arma api/chofer-manifest.js)
export const NOMBRE_APP = { chofer: 'DT Motorista', guia: 'DT Guia' }

const pasos = (app) => ({
  ios: [
    <>Abra este link no <b>Safari</b>.</>,
    <>
      Toque em <b>Compartilhar</b> <Ic n="share" className="inline-block h-4 w-4 align-[-3px]" />. Em alguns iPhones
      ele fica dentro dos três pontinhos (<b>...</b>).
    </>,
    <>Role a lista e toque em <b>Adicionar à Tela de Início</b>. Depois toque em <b>Adicionar</b>.</>,
    <>Feche o Safari, abra o ícone <b>{app}</b> e toque em <b>Ativar notificações</b>. Escolha <b>Permitir</b>.</>,
  ],
  android: [
    <>Abra este link no <b>Chrome</b>.</>,
    <>Toque nos <b>três pontinhos</b>, no canto de cima.</>,
    <>Toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b> e confirme.</>,
    <>Abra o ícone <b>{app}</b> e toque em <b>Ativar notificações</b>. Escolha <b>Permitir</b>.</>,
  ],
})

export default function InstalarAppOperativo({ tipo, instalador, onInstalar, recienInstalada }) {
  const app = NOMBRE_APP[tipo]
  const { ios, instalada } = datosDelCelular()
  const [sistema, setSistema] = useState(ios ? 'ios' : 'android')
  const [abierto, setAbierto] = useState(true)
  const [copiado, setCopiado] = useState(false)

  if (instalada) return null

  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2500)
    } catch {
      setCopiado(false)
    }
  }

  if (recienInstalada) {
    return (
      <div className="rounded-2xl border border-emerald-900 bg-emerald-950/30 p-4 text-sm leading-relaxed text-emerald-300">
        Aplicativo instalado. Agora abra o ícone <b>{app}</b> na tela inicial e toque em <b>Ativar notificações</b>.
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
      <button onClick={() => setAbierto((v) => !v)} aria-expanded={abierto} className="flex w-full items-center justify-between gap-3 text-left">
        <span className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
          <Ic n="phone" className="h-4 w-4 text-emerald-400" /> Instalar o aplicativo no celular
        </span>
        <span className="text-xs text-zinc-500">{abierto ? 'Fechar' : 'Ver'}</span>
      </button>

      {abierto && (
        <div className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-black p-1">
            {[['ios', 'iPhone'], ['android', 'Android']].map(([clave, nombre]) => (
              <button
                key={clave}
                onClick={() => setSistema(clave)}
                className={`rounded-lg py-1.5 text-xs font-semibold ${sistema === clave ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-500'}`}
              >
                {nombre}
              </button>
            ))}
          </div>

          {sistema === 'android' && instalador && (
            <>
              <button
                onClick={onInstalar}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500"
              >
                <Ic n="dl" className="h-4 w-4" /> Instalar aplicativo
              </button>
              <p className="text-center text-xs text-zinc-500">Se o botão não funcionar, siga os passos:</p>
            </>
          )}

          <ol className="space-y-2.5">
            {pasos(app)[sistema].map((paso, i) => (
              <li key={`${sistema}-${i}`} className="flex gap-3 text-sm leading-relaxed text-zinc-300">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-[11px] font-semibold text-zinc-200">{i + 1}</span>
                <span>{paso}</span>
              </li>
            ))}
          </ol>

          <button onClick={copiarLink} className="w-full rounded-xl border border-zinc-700 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-800">
            {copiado ? 'Link copiado' : 'Copiar meu link'}
          </button>
        </div>
      )}
    </div>
  )
}
