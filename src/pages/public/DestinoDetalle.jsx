import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { formatPrecio } from '../../data/mockData.js'
import { destinosEn } from '../../data/destinosTraducciones.js'
import { excursionesApi, normalizarExcursion } from '../../lib/supabase.js'
import { useLang, useTextos } from '../../context/LanguageContext.jsx'
import { useSiteConfig } from '../../context/SiteConfigContext.jsx'
import { BTN_PRINCIPAL, BTN_SECUNDARIO, BTN_SECUNDARIO_OSCURO } from '../../components/public/botones.js'
import { useSeo } from '../../lib/seo.js'


const TEXTOS = {
  es: {
    desde: 'Desde', esCaro: n => `¿${n} es caro?`, porQue: '¿Por qué los costos son más altos?', tasas: 'Ingreso y tasas',
    epoca: n => `¿Cuál es la mejor época para viajar a ${n}?`, verVideo: 'Ver video', playas: 'Las playas que no te podés perder',
    vistazo: n => `Un vistazo a ${n}`, cerrarVideo: 'Cerrar video', sinFoto: 'Sin foto', tipos: { Pousada: 'Posada' },
    noEncontrado: 'Destino no encontrado', volver: '← Volver a destinos', waConsulta: n => `Hola! Quiero consultar por un viaje a ${n}`,
    brasil: 'Brasil', verPaquetes: 'Ver paquetes', consultar: 'Consultar disponibilidad',
    guiaTitulo: '¿Dónde alojarte en Porto?', guiaTexto: 'Muro Alto, Cupe, el centro, Maracaípe o Serrambi: te contamos cómo es cada zona para que elijas la tuya.', guiaBoton: 'Ver la guía de zonas', pronto: n => `Muy pronto en ${n}`,
    prontoTexto: 'Estamos armando paquetes y hospedajes para este destino. Escribinos y te ayudamos a organizar tu viaje a medida.',
    consulta: 'Consultá disponibilidad', aMedida: n => `¿Querés armar tu viaje a ${n} a medida?`, hablar: 'Hablar por WhatsApp',
  },
  pt: {
    desde: 'A partir de', esCaro: n => `${n} é caro?`, porQue: 'Por que os custos são mais altos?', tasas: 'Ingresso e taxas',
    epoca: n => `Qual é a melhor época para viajar a ${n}?`, verVideo: 'Ver vídeo', playas: 'As praias que você não pode perder',
    vistazo: n => `Um olhar sobre ${n}`, cerrarVideo: 'Fechar vídeo', sinFoto: 'Sem foto', tipos: { Departamento: 'Apartamento' },
    noEncontrado: 'Destino não encontrado', volver: '← Voltar aos destinos', waConsulta: n => `Olá! Quero consultar sobre uma viagem a ${n}`,
    brasil: 'Brasil', verPaquetes: 'Ver pacotes', consultar: 'Consultar disponibilidade',
    guiaTitulo: 'Onde se hospedar em Porto?', guiaTexto: 'Muro Alto, Cupe, o centro, Maracaípe ou Serrambi: contamos como é cada região para você escolher a sua.', guiaBoton: 'Ver o guia de regiões', pronto: n => `Em breve em ${n}`,
    prontoTexto: 'Estamos preparando pacotes e hospedagens para este destino. Escreva para nós e ajudamos a organizar sua viagem sob medida.',
    consulta: 'Consulte a disponibilidade', aMedida: n => `Quer montar sua viagem a ${n} sob medida?`, hablar: 'Falar pelo WhatsApp',
  },
  en: {
    desde: 'From', esCaro: n => `Is ${n} expensive?`, porQue: 'Why are costs higher?', tasas: 'Entry and fees',
    epoca: n => `When is the best time to visit ${n}?`, verVideo: 'Watch video', playas: 'Beaches you can’t miss',
    vistazo: n => `A glimpse of ${n}`, cerrarVideo: 'Close video', sinFoto: 'No photo', tipos: { Departamento: 'Apartment', Pousada: 'Inn' },
    noEncontrado: 'Destination not found', volver: '← Back to destinations', waConsulta: n => `Hi! I'd like to ask about a trip to ${n}`,
    brasil: 'Brazil', verPaquetes: 'See packages', consultar: 'Check availability',
    guiaTitulo: 'Where to stay in Porto?', guiaTexto: 'Muro Alto, Cupe, the center, Maracaípe or Serrambi: we explain each area so you can choose yours.', guiaBoton: 'See the area guide', pronto: n => `Coming soon to ${n}`,
    prontoTexto: 'We’re putting together packages and accommodation for this destination. Write to us and we’ll help you plan a tailor-made trip.',
    consulta: 'Check availability', aMedida: n => `Want a tailor-made trip to ${n}?`, hablar: 'Chat on WhatsApp',
  },
}

function CardPaquete({ ex }) {
  const tx = useTextos(TEXTOS)
  return (
    <Link to={`/excursiones/${ex.id}`}
      className="group block rounded-3xl overflow-hidden border-2 border-hero-navy shadow-[0_8px_24px_rgba(7,46,64,0.12)] hover:shadow-[0_12px_32px_rgba(7,46,64,0.2)] transition-shadow">
      <div className="h-52 overflow-hidden bg-surface-variant">
        <img src={ex.imagen} alt={ex.nombre} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
      </div>
      <div className="bg-hero-navy px-5 py-4">
        <h3 className="font-display-hero uppercase text-hero-cream text-lg leading-tight mb-2 line-clamp-2">{ex.nombre}</h3>
        <div className="flex items-center justify-between gap-3">
          <span className="font-label-sm text-[12px] uppercase text-hero-cream/90 whitespace-nowrap">
            {tx.desde} {formatPrecio(ex.precio, ex.moneda)}
          </span>
          {ex.duracion && (
            <span className="font-label-sm text-[12px] uppercase text-hero-yellow font-bold whitespace-nowrap">{ex.duracion}</span>
          )}
        </div>
      </div>
    </Link>
  )
}

// Texto armado en bloques, para los destinos con contenido más largo (Pipa,
// Maragogi): cada bloque es { p }, { subtitulo }, { lista: [...] },
// { pasos: [{ titulo, texto }] } o { dato: { titulo, texto } }.
function Bloques({ bloques }) {
  return bloques.map((b, i) => {
    if (b.subtitulo) return <h4 key={i} className="font-display-hero uppercase text-hero-navy text-base mt-6 mb-3">{b.subtitulo}</h4>
    if (b.lista) return (
      <ul key={i} className="space-y-2 mb-5">
        {b.lista.map((item, j) => (
          <li key={j} className="flex items-start gap-2 font-body-md text-body-md text-on-surface-variant leading-relaxed">
            <span aria-hidden="true" className="material-symbols-outlined text-hero-navy text-[18px] mt-0.5 flex-shrink-0">check_circle</span>
            {item}
          </li>
        ))}
      </ul>
    )
    if (b.pasos) return (
      <ol key={i} className="space-y-3 mb-5">
        {b.pasos.map((paso, j) => (
          <li key={j} className="flex items-start gap-3">
            <span className="w-7 h-7 rounded-full bg-hero-navy text-hero-yellow font-label-lg text-label-sm flex items-center justify-center flex-shrink-0">{j + 1}</span>
            <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
              {paso.titulo && <strong className="text-hero-navy">{paso.titulo}: </strong>}
              {paso.texto}
            </p>
          </li>
        ))}
      </ol>
    )
    if (b.dato) return (
      <div key={i} className="flex items-start gap-3 bg-hero-navy rounded-2xl p-5 md:p-6 mb-5">
        <span aria-hidden="true" className="material-symbols-outlined text-hero-yellow text-2xl flex-shrink-0">tips_and_updates</span>
        <p className="font-body-md text-body-md text-hero-cream leading-relaxed">
          {b.dato.titulo && <strong className="text-hero-yellow">{b.dato.titulo}: </strong>}
          {b.dato.texto}
        </p>
      </div>
    )
    return <p key={i} className="font-body-md text-body-md text-on-surface-variant leading-relaxed mb-4">{b.p}</p>
  })
}

// Sección de texto con foto opcional al costado (alterna lados). Sin foto, el
// texto ocupa una columna angosta para que se lea cómodo.
function SeccionTexto({ s, i, waHref }) {
  const texto = (
    <div>
      <h2 className="font-display-hero uppercase text-hero-navy mb-2" style={{ fontSize: 'clamp(1.75rem, 3.5vw, 2.5rem)', letterSpacing: '0.01em' }}>{s.titulo}</h2>
      {s.subtitulo && <p className="font-label-lg text-label-sm uppercase text-hero-navy/75 mb-4">{s.subtitulo}</p>}
      <div className={s.subtitulo ? '' : 'mt-4'}><Bloques bloques={s.bloques || []} /></div>
      {s.boton && s.whatsappMensaje && (
        <a href={waHref(s.whatsappMensaje)} target="_blank" rel="noopener noreferrer" className={`${BTN_PRINCIPAL} mt-2`}>
          {s.boton}
          <span aria-hidden="true" className="material-symbols-outlined text-[18px]">arrow_forward</span>
        </a>
      )}
    </div>
  )
  return (
    <section className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto py-10 md:py-14">
      {s.imagen || s.video ? (
        <div className="grid md:grid-cols-2 gap-8 md:gap-12 items-start">
          <div className={`rounded-3xl overflow-hidden ${s.video ? 'h-80 md:h-[520px]' : 'h-72 md:h-96'} ${i % 2 === 1 ? 'md:order-2' : ''}`}>
            {s.video
              ? <video src={s.video} autoPlay loop muted playsInline className="w-full h-full object-cover" />
              : <img src={s.imagen} alt={s.titulo} className="w-full h-full object-cover" />}
          </div>
          <div className={i % 2 === 1 ? 'md:order-1' : ''}>{texto}</div>
        </div>
      ) : (
        <div className="max-w-3xl">{texto}</div>
      )}
    </section>
  )
}

function SeccionEditorial({ destino }) {
  const c = destino.contenido
  const { config } = useSiteConfig()
  const [videoActivo, setVideoActivo] = useState(null)
  const tx = useTextos(TEXTOS)
  if (!c) return null
  const waHref = (mensaje) => `https://wa.me/${config?.whatsapp || ''}?text=${encodeURIComponent(mensaje)}`
  const tituloSeccion = 'font-display-hero uppercase text-hero-navy'
  const tituloEstilo = { fontSize: 'clamp(1.75rem, 3.5vw, 2.5rem)', letterSpacing: '0.01em' }

  return (
    <>
      {/* Sobre el destino + datos prácticos */}
      <section className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto pt-14 md:pt-20">
        <p className="font-body-lg text-body-lg text-on-surface-variant leading-relaxed mb-6">
          {c.intro}
        </p>
        {c.pullQuote && (
          <p className="font-display-hero uppercase text-hero-navy leading-snug mb-10"
            style={{ fontSize: 'clamp(1.25rem, 2.5vw, 1.75rem)', letterSpacing: '0.01em' }}>
            {c.pullQuote}
          </p>
        )}
        {c.datos?.length > 0 && (
          <div className={`grid sm:grid-cols-2 ${c.datos.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-4 mb-6`}>
            {c.datos.map((d) => (
              <div key={d.titulo} className="bg-hero-cream rounded-2xl p-6">
                <span aria-hidden="true" className="material-symbols-outlined text-hero-navy text-3xl mb-3 block">{d.icono}</span>
                <h3 className="font-display-hero uppercase text-hero-navy text-base mb-2">{d.titulo}</h3>
                <p className="font-body-md text-body-md text-hero-navy/80 leading-snug">{d.texto}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ¿Noronha es caro? */}
      {c.caro && (
        <section className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto py-14 md:py-20">
          <div className={c.caro.video ? 'grid md:grid-cols-2 gap-8 md:gap-12 items-start' : ''}>
            <div>
              <h2 className={`${tituloSeccion} mb-6`} style={tituloEstilo}>{tx.esCaro(destino.nombre)}</h2>
              <p className="font-body-lg text-body-lg text-on-surface-variant leading-relaxed mb-8">
                {c.caro.intro}
              </p>
              <div className="bg-hero-cream rounded-2xl p-6 md:p-8 mb-6">
                <h3 className="font-display-hero uppercase text-hero-navy text-base mb-3">{tx.porQue}</h3>
                <p className="font-body-md text-body-md text-hero-navy/80 leading-relaxed">{c.caro.porQue}</p>
              </div>
              {c.caro.cierre && (
                <div className="flex items-start gap-3 bg-hero-navy rounded-2xl p-5 md:p-6">
                  <span aria-hidden="true" className="material-symbols-outlined text-hero-yellow text-2xl flex-shrink-0">tips_and_updates</span>
                  <p className="font-body-md text-body-md text-hero-cream leading-relaxed">{c.caro.cierre}</p>
                </div>
              )}
            </div>
            {c.caro.video && (
              <div className="rounded-3xl overflow-hidden mx-auto h-80 md:h-[520px]">
                <video src={c.caro.video} autoPlay loop muted playsInline className="w-full h-full object-cover" />
              </div>
            )}
          </div>
        </section>
      )}

      {/* Ingreso y tasas */}
      {c.tasas?.items?.length > 0 && (
        <section className="py-14 md:py-20" style={{ backgroundColor: 'rgba(136,209,244,0.18)' }}>
          <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto">
            <h2 className={`${tituloSeccion} mb-10`} style={tituloEstilo}>{tx.tasas}</h2>
            <div className="grid sm:grid-cols-2 gap-6 mb-8">
              {c.tasas.items.map((item) => (
                <div key={item.titulo} className="bg-white rounded-2xl p-6 md:p-8">
                  <h3 className="font-display-hero uppercase text-hero-navy text-base mb-3 leading-snug">{item.titulo}</h3>
                  <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">{item.texto}</p>
                </div>
              ))}
            </div>
            {c.tasas.boton && (
              <a href={c.tasas.boton.url} target="_blank" rel="noopener noreferrer"
                className={BTN_SECUNDARIO}>
                {c.tasas.boton.texto}
                <span aria-hidden="true" className="material-symbols-outlined text-[18px]">arrow_forward</span>
              </a>
            )}
          </div>
        </section>
      )}

      {/* Foto de apoyo secundaria (llegada, actividad extra, etc.) */}
      {c.fotoSecundaria && (
        <section className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto py-14 md:py-20">
          <div className="grid md:grid-cols-2 gap-8 md:gap-12 items-start">
            <div>
              <h2 className={`${tituloSeccion} mb-4`} style={tituloEstilo}>{c.fotoSecundaria.titulo}</h2>
              <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">{c.fotoSecundaria.texto}</p>
            </div>
            <div className={`rounded-3xl overflow-hidden ${c.fotoSecundaria.video ? 'h-80 md:h-[520px]' : 'h-72 md:h-96'}`}>
              {c.fotoSecundaria.video
                ? <video src={c.fotoSecundaria.video} autoPlay loop muted playsInline className="w-full h-full object-cover" />
                : <img src={c.fotoSecundaria.imagen} alt={c.fotoSecundaria.titulo} className="w-full h-full object-cover" />}
            </div>
          </div>
        </section>
      )}

      {/* Mejor época para viajar */}
      {c.epoca?.temporadas?.length > 0 && (
        <section className="bg-hero-cream py-14 md:py-20">
          <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto">
            <h2 className={`${tituloSeccion} mb-10`} style={tituloEstilo}>{tx.epoca(destino.nombre)}</h2>
            <div className="grid sm:grid-cols-2 gap-6">
              {c.epoca.temporadas.map((t) => (
                <div key={t.titulo} className="bg-white rounded-2xl p-6 md:p-8">
                  <p className="font-label-lg text-label-sm uppercase text-hero-navy/75 mb-1">{t.subtitulo}</p>
                  <h3 className="font-display-hero uppercase text-hero-navy text-xl mb-3">{t.titulo}</h3>
                  <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">{t.texto}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Actividad principal del destino (buceo, piscinas naturales, etc.) */}
      {c.actividad && (
        <section className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto py-14 md:py-20">
          <div className="grid md:grid-cols-2 gap-8 md:gap-12 items-start">
            {/* Columna de media: foto + videos agrupados como una misma galería */}
            <div className="order-2 md:order-1">
              <div className={`rounded-3xl overflow-hidden mb-3 ${c.actividad.video ? 'h-80 md:h-[520px]' : 'h-64 md:h-80'}`}>
                {c.actividad.video
                  ? <video src={c.actividad.video} autoPlay loop muted playsInline className="w-full h-full object-cover" />
                  : <img src={c.actividad.imagen} alt={c.actividad.titulo} className="w-full h-full object-cover" />}
              </div>
              {c.videos?.length > 0 && (
                <div className="grid grid-cols-3 gap-3">
                  {c.videos.map((v, i) => (
                    <button key={i} onClick={() => setVideoActivo(v)} aria-label={`${tx.verVideo}${v.titulo ? `: ${v.titulo}` : ''}`}
                      className="group relative rounded-xl overflow-hidden text-left" style={{ aspectRatio: '9/16' }}>
                      <video src={v.video} autoPlay loop muted playsInline className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors" />
                      <div className="absolute bottom-2 right-2">
                        <span className="w-8 h-8 rounded-full bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <span aria-hidden="true" className="material-symbols-outlined text-white text-[18px]">fullscreen</span>
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="order-1 md:order-2">
              <h2 className={`${tituloSeccion} mb-4`} style={tituloEstilo}>{c.actividad.titulo}</h2>
              <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed mb-5">{c.actividad.texto}</p>
              {c.actividad.checklist?.length > 0 && (
                <ul className="space-y-2 mb-5">
                  {c.actividad.checklist.map((item, i) => (
                    <li key={i} className="flex items-start gap-2 font-body-md text-body-md text-on-surface-variant leading-relaxed">
                      <span aria-hidden="true" className="material-symbols-outlined text-hero-navy text-[18px] mt-0.5 flex-shrink-0">check_circle</span>
                      {item}
                    </li>
                  ))}
                </ul>
              )}
              {c.actividad.niveles && (
                <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">{c.actividad.niveles}</p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Secciones de texto largo (Pipa, Maragogi) */}
      {c.secciones?.map((s, i) => <SeccionTexto key={s.titulo} s={s} i={i} waHref={waHref} />)}

      {/* Banner de foto full-bleed con texto */}
      {c.banner && (
        <section className="relative h-[340px] md:h-[440px] overflow-hidden">
          <img src={c.banner.imagen} alt={destino.nombre} className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-deep-ocean/85 via-deep-ocean/15 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto pb-8 md:pb-10">
            <p className="font-body-lg text-body-lg text-white max-w-xl leading-relaxed">{c.banner.texto}</p>
          </div>
        </section>
      )}

      {/* Playas */}
      {(c.playasDestacadas?.length > 0 || c.playasMas?.length > 0) && (
        <section className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto py-14 md:py-20">
          <h2 className={`${tituloSeccion} ${c.playasIntro ? 'mb-4' : 'mb-10'}`} style={tituloEstilo}>{c.playasTitulo || tx.playas}</h2>
          {c.playasIntro && (
            <p className="font-body-lg text-body-lg text-on-surface-variant leading-relaxed max-w-3xl mb-10">{c.playasIntro}</p>
          )}

          {/* Playas con foto: fila foto + texto, alternando lados */}
          {c.playasDestacadas?.some(p => p.imagen) && (
            <div className="space-y-10 mb-10">
              {c.playasDestacadas.filter(p => p.imagen).map((p, i) => (
                <div key={p.nombre} className={`grid md:grid-cols-2 gap-8 ${p.bloques ? 'items-start' : 'items-center'}`}>
                  <div className={`rounded-3xl overflow-hidden h-64 md:h-80 ${i % 2 === 1 ? 'md:order-2' : ''}`}>
                    <img src={p.imagen} alt={p.nombre} className="w-full h-full object-cover" />
                  </div>
                  <div className={i % 2 === 1 ? 'md:order-1' : ''}>
                    <h3 className={`font-display-hero uppercase text-hero-navy text-xl ${p.subtitulo ? 'mb-1' : 'mb-3'}`}>{p.nombre}</h3>
                    {p.subtitulo && <p className="font-label-lg text-label-sm uppercase text-hero-navy/75 mb-3">{p.subtitulo}</p>}
                    {p.bloques
                      ? <Bloques bloques={p.bloques} />
                      : <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">{p.texto}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Playas sin foto: tarjetas de a dos, para no dejar media pantalla vacía */}
          {c.playasDestacadas?.some(p => !p.imagen) && (
            <div className="grid md:grid-cols-2 gap-5 mb-10">
              {c.playasDestacadas.filter(p => !p.imagen).map((p, i, lista) => (
                <div key={p.nombre} className={`bg-hero-cream rounded-2xl p-6 md:p-8 ${lista.length % 2 === 1 && i === lista.length - 1 ? 'md:col-span-2' : ''}`}>
                  <h3 className={`font-display-hero uppercase text-hero-navy text-xl ${p.subtitulo ? 'mb-1' : 'mb-3'}`}>{p.nombre}</h3>
                  {p.subtitulo && <p className="font-label-lg text-label-sm uppercase text-hero-navy/75 mb-3">{p.subtitulo}</p>}
                  {p.bloques
                    ? <Bloques bloques={p.bloques} />
                    : <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">{p.texto}</p>}
                </div>
              ))}
            </div>
          )}

          {c.playasMas?.length > 0 && (
            <div className={`grid gap-5 ${c.playasMas.length === 1 ? '' : c.playasMas.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
              {c.playasMas.map((p) => (
                <div key={p.nombre} className="border border-hero-navy/15 rounded-2xl p-6">
                  <h3 className="font-display-hero uppercase text-hero-navy text-base mb-2">{p.nombre}</h3>
                  <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">{p.texto}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Galería de fotos sueltas — carrusel infinito, mismo estilo que
          "Destinos Favoritos" en Home. Pensada para ir sumando más fotos
          reales de la agencia con el tiempo (sin límite de cantidad). */}
      {c.galeria?.length > 0 && (
        <section className="pb-14 md:pb-20 overflow-hidden">
          <div className="mb-6 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto">
            <h2 className={tituloSeccion} style={tituloEstilo}>{tx.vistazo(destino.nombre)}</h2>
          </div>
          <div style={{ maskImage: 'linear-gradient(to right, transparent 0%, black 6%, black 94%, transparent 100%)', WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 6%, black 94%, transparent 100%)' }}>
            <div className="destinos-track" style={{ display: 'flex', gap: '16px', width: 'max-content', padding: '8px 0 16px' }}>
              {[...c.galeria, ...c.galeria].map((g, i) => (
                <div key={i} className="rounded-2xl overflow-hidden flex-shrink-0"
                  style={{ width: 'clamp(220px, 26vw, 340px)', aspectRatio: '4/5' }}>
                  <img src={g.imagen} alt={g.alt || destino.nombre} className="w-full h-full object-cover" />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Cierre: hospedaje + logística */}
      {c.cierre?.length > 0 && (
        <section className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto pb-10">
          <div className="grid sm:grid-cols-2 gap-4">
            {c.cierre.map((item) => (
              <div key={item.titulo} className="bg-hero-cream rounded-2xl p-6 md:p-8 flex flex-col">
                <span aria-hidden="true" className="material-symbols-outlined text-hero-navy text-3xl mb-3 block">{item.icono}</span>
                <h3 className="font-display-hero uppercase text-hero-navy text-lg mb-2">{item.titulo}</h3>
                <p className="font-body-md text-body-md text-hero-navy/80 leading-relaxed mb-4">{item.texto}</p>
                {item.boton && item.whatsappMensaje && (
                  <a href={waHref(item.whatsappMensaje)} target="_blank" rel="noopener noreferrer"
                    className={`${BTN_PRINCIPAL} mt-auto self-start`}>
                    {item.boton}
                    <span aria-hidden="true" className="material-symbols-outlined text-[18px]">arrow_forward</span>
                  </a>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {c.cierreTexto && (
        <section className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto pb-14 md:pb-20 text-center">
          <p className="font-display-hero uppercase text-hero-navy leading-snug max-w-2xl mx-auto"
            style={{ fontSize: 'clamp(1.1rem, 2.2vw, 1.4rem)', letterSpacing: '0.01em' }}>
            {c.cierreTexto}
          </p>
        </section>
      )}

      {/* Lightbox de video */}
      {videoActivo && (
        <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center px-4" onClick={() => setVideoActivo(null)}>
          <button onClick={() => setVideoActivo(null)} aria-label={tx.cerrarVideo}
            className="absolute top-5 right-5 w-10 h-10 flex items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors text-xl">
            ×
          </button>
          <video src={videoActivo.video} controls autoPlay playsInline
            className="max-h-[90vh] rounded-2xl bg-black" style={{ aspectRatio: '9/16' }}
            onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </>
  )
}

export default function DestinoDetalle() {
  const { id } = useParams()
  const { t, lang } = useLang()
  const tx = useTextos(TEXTOS)
  const { config } = useSiteConfig()
  const destino = destinosEn(lang).find((d) => d.id === id)
  useSeo({ titulo: destino?.nombre, descripcion: destino?.descripcion, imagen: destino?.imagen })

  const [excursiones, setExcursiones] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!destino) { setLoading(false); return }
    setLoading(true)
    // Los hospedajes ya no se muestran en el sitio público (2026-11-17): siguen en el panel
    // para las propuestas, y Porto tiene la guía de zonas en /hoteles.
    excursionesApi.getAll().then(({ data: exData }) => {
      setExcursiones((exData || []).map(normalizarExcursion).filter((e) => e.destino === destino.nombre))
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [destino?.id])

  if (!destino) {
    return (
      <div className="bg-surface min-h-screen pt-32 px-margin-mobile text-center">
        <span aria-hidden="true" className="material-symbols-outlined text-5xl text-on-surface-variant mb-4 block">location_off</span>
        <p className="font-display-hero uppercase text-hero-navy text-2xl mb-4">{tx.noEncontrado}</p>
        <Link to="/destinos" className="font-label-lg text-label-lg uppercase text-hero-navy underline">{tx.volver}</Link>
      </div>
    )
  }

  const paquetesDestino = excursiones.filter((e) => e.categoria === 'paquetes')
  const excursionesDestino = excursiones.filter((e) => e.categoria === 'excursiones')
  const hayContenido = paquetesDestino.length > 0 || excursionesDestino.length > 0 || destino.id === 'porto'
  const whatsappHref = `https://wa.me/${config?.whatsapp || ''}?text=${encodeURIComponent(tx.waConsulta(destino.nombre))}`

  return (
    <div className="bg-surface">
      {/* ── HERO ─────────────────────────────────────────────── */}
      <section className="relative w-full min-h-[520px] md:min-h-[620px] flex flex-col justify-end pt-32 pb-12 md:pb-16 overflow-hidden">
        <div className="absolute inset-0">
          <img src={destino.imagen} alt={destino.nombre} className="w-full h-full object-cover" />
          <div className="absolute inset-0 hero-overlay" />
        </div>

        <div className="relative z-10 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full">
          <Link to="/destinos" className="inline-flex items-center gap-1.5 font-label-lg text-label-sm uppercase text-hero-cream/80 hover:text-hero-cream mb-5">
            ← {t('nav_destinations')}
          </Link>
          <div className="flex items-center gap-3 mb-3">
            <span className="font-label-lg text-label-sm uppercase text-hero-cream/80 tracking-wide">{destino.estado} · {tx.brasil}</span>
          </div>
          <h1 className="font-display-hero uppercase text-hero-yellow leading-none mb-5"
            style={{ fontSize: 'clamp(2.5rem, 7vw, 5rem)', letterSpacing: '0.01em' }}>
            {destino.nombre}
          </h1>
          <p className="font-body-lg text-body-lg text-hero-cream/90 max-w-xl mb-8 leading-relaxed">
            {destino.contenido?.bajada || destino.descripcion}
          </p>
          <div className="flex gap-4 flex-wrap">
            {hayContenido && (
              <a href="#contenido"
                className={BTN_SECUNDARIO_OSCURO}>
                {tx.verPaquetes}
              </a>
            )}
            <a href={whatsappHref} target="_blank" rel="noopener noreferrer"
              className={BTN_PRINCIPAL}>
              {tx.consultar}
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </a>
          </div>
        </div>
      </section>

      {/* ── CONTENIDO EDITORIAL ─────────────────────────────────── */}
      <SeccionEditorial destino={destino} />

      {/* ── CONTENIDO ────────────────────────────────────────── */}
      <div id="contenido" className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto py-14 md:py-20">
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-4 border-hero-navy/20 border-t-hero-navy rounded-full animate-spin" />
          </div>
        ) : (
          <>
            {/* Excursiones */}
            {excursionesDestino.length > 0 && (
              <div className="mb-16">
                <h2 className="font-display-hero uppercase text-hero-navy mb-8"
                  style={{ fontSize: 'clamp(1.75rem, 3.5vw, 2.5rem)', letterSpacing: '0.01em' }}>
                  {t('nav_excursions')}
                </h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {excursionesDestino.map((ex) => <CardPaquete key={ex.id} ex={ex} />)}
                </div>
              </div>
            )}

            {/* Dónde alojarse: guía de zonas (solo Porto de Galinhas) */}
            {destino.id === 'porto' && (
              <div className="mb-16 rounded-2xl bg-hero-navy p-8 md:p-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
                <div>
                  <h2 className="font-display-hero uppercase text-hero-yellow mb-2"
                    style={{ fontSize: 'clamp(1.5rem, 3vw, 2.25rem)', letterSpacing: '0.01em' }}>
                    {tx.guiaTitulo}
                  </h2>
                  <p className="font-body-md text-body-md text-hero-cream/90 max-w-xl">{tx.guiaTexto}</p>
                </div>
                <Link to="/hoteles" className={`${BTN_PRINCIPAL} flex-shrink-0`}>{tx.guiaBoton}</Link>
              </div>
            )}

            {/* Sin contenido comercial ni editorial todavía */}
            {!hayContenido && !destino.contenido && (
              <div className="text-center py-16">
                <span aria-hidden="true" className="material-symbols-outlined text-5xl text-on-surface-variant mb-4 block">beach_access</span>
                <p className="font-display-hero uppercase text-hero-navy text-2xl mb-3">{tx.pronto(destino.nombre)}</p>
                <p className="font-body-md text-body-md text-on-surface-variant mb-8 max-w-md mx-auto">
                  {tx.prontoTexto}
                </p>
                <a href={whatsappHref} target="_blank" rel="noopener noreferrer"
                  className={BTN_PRINCIPAL}>
                  {tx.consulta}
                  <span aria-hidden="true" className="material-symbols-outlined text-[20px]">flight</span>
                </a>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── CTA WHATSAPP ─────────────────────────────────────── */}
      <section className="grid grid-cols-1 md:grid-cols-[3fr_2fr] md:min-h-[360px]">
        <div className="bg-hero-sky px-margin-mobile md:px-20 py-14 md:py-20 flex flex-col justify-center">
          <h2 className="font-display-hero uppercase text-white mb-8"
            style={{ fontSize: 'clamp(2rem, 4.5vw, 3.25rem)', letterSpacing: '0.01em' }}>
            {tx.aMedida(destino.nombre)}
          </h2>
          <a href={whatsappHref} target="_blank" rel="noopener noreferrer"
            className={`${BTN_PRINCIPAL} self-start`}>
            {tx.hablar}
            <span aria-hidden="true" className="material-symbols-outlined text-[20px]">flight</span>
          </a>
        </div>
        <div className="relative h-56 md:h-full overflow-hidden">
          <img src={destino.imagen} alt="" className="absolute inset-0 w-full h-full object-cover" />
        </div>
      </section>
    </div>
  )
}
