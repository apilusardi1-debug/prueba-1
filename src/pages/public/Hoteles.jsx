import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { agenciaVideosApi } from '../../lib/supabase.js'
import { esLinkInstagram } from '../../lib/instagram.js'
import { useSeo } from '../../lib/seo.js'
import { useTextos } from '../../context/LanguageContext.jsx'
import { useSiteConfig } from '../../context/SiteConfigContext.jsx'
import { BTN_PRINCIPAL } from '../../components/public/botones.js'
import MapaZonas from '../../components/public/MapaZonas.jsx'
import PosteoInstagram from '../../components/public/PosteoInstagram.jsx'

// /hoteles — Guía para elegir dónde alojarte en Porto de Galinhas (decisión de Abril,
// 2026-11-17): el sitio público ya no muestra el listado de hospedajes. Siguen en el panel
// para armar propuestas, y su ficha /hoteles/:id sigue andando para los links de los PDF de
// propuestas (fuera de menús, del sitemap y de Google). Acá van las zonas en un mapa, tips para
// elegir según la playa que te gusta y room tours de Instagram (Admin > Videos, sección
// "Hospedajes").
//
// BORRADOR: los textos de las zonas los armó Claude con información general para que los
// revise Flor antes de publicar (tiempos en auto aproximados). Portugués e inglés se agregan
// cuando el texto en español quede aprobado; mientras, useTextos muestra el español.

const ZONAS_BASE = [
  { id: 'muro-alto', lat: -8.4275, lng: -34.9784, color: '#0b6e99' },
  { id: 'cupe',      lat: -8.4741, lng: -34.9949, color: '#1a9e8f' },
  { id: 'centro',    lat: -8.5040, lng: -35.0010, color: '#e0a100' },
  { id: 'maracaipe', lat: -8.5300, lng: -35.0090, color: '#d4572a' },
  { id: 'serrambi',  lat: -8.5744, lng: -35.0370, color: '#6b4fa3' },
]

const TEXTOS = {
  es: {
    titulo: 'Dónde alojarte en Porto de Galinhas',
    bajada: 'Cada zona tiene su playa y su ritmo. Te contamos las diferencias para que elijas la que va con tu viaje.',
    seoDescripcion: 'Muro Alto, Cupe, el centro, Maracaípe o Serrambi: diferencias entre las zonas de Porto de Galinhas y tips para elegir dónde alojarte según la playa que te gusta.',
    mapaTitulo: 'Las zonas, de norte a sur',
    mapaBajada: 'Tocá una zona en el mapa o en la lista para ver cómo es.',
    mapaError: 'No pudimos cargar el mapa. Igual podés ver cada zona en la lista.',
    distancia: 'Desde el centro',
    idealPara: 'Ideal para',
    tenerEnCuenta: 'Tené en cuenta',
    zonas: {
      'muro-alto': {
        nombre: 'Muro Alto',
        distancia: 'unos 15-20 min en auto',
        resumen: 'Mar calmo, de piscina, protegido por un arrecife.',
        texto: 'Un arrecife largo frente a la costa frena las olas y forma una gran piscina natural de agua tibia y poco profunda. Es la zona de los resorts all inclusive y de los condominios frente al mar, con mucho espacio y poca gente en la arena.',
        ideal: 'Familias con chicos, quienes buscan descanso y resorts con todo incluido.',
        ojo: 'Queda lejos del centro: para salir a comer o pasear vas a necesitar auto o traslado.',
      },
      cupe: {
        nombre: 'Cupe',
        distancia: 'unos 10 min en auto',
        resumen: 'Playa larga y abierta, tranquila y cerca de todo.',
        texto: 'Una playa ancha y extensa, ideal para caminar. Hay muchos departamentos y flats frente al mar y algunos resorts. Es más tranquila que el centro, pero queda a pocos minutos.',
        ideal: 'Quienes quieren estar frente al mar con la comodidad de un departamento y el centro cerca.',
        ojo: 'El mar tiene algo más de movimiento que en Muro Alto.',
      },
      centro: {
        nombre: 'Centro (Vila)',
        distancia: 'estás en el centro',
        resumen: 'Las piscinas naturales, restaurantes y vida nocturna, todo a pie.',
        texto: 'Es el corazón de Porto: desde acá salen las jangadas a las famosas piscinas naturales, y están los restaurantes, las tiendas, la feria y la movida de la noche. Hay muchas posadas y departamentos a pocas cuadras de la playa.',
        ideal: 'Quienes viajan sin auto, parejas y grupos que quieren salir a cenar caminando.',
        ojo: 'Es la zona con más gente y movimiento, sobre todo en temporada alta.',
      },
      maracaipe: {
        nombre: 'Maracaípe y Pontal',
        distancia: 'unos 10 min en auto',
        resumen: 'Olas para surfear, manglar y los mejores atardeceres.',
        texto: 'Maracaípe es la playa de las olas y del surf. En el Pontal, donde el río se junta con el mar, está el manglar del paseo de los caballitos de mar y uno de los atardeceres más lindos de la zona. Predominan las posadas, con un ambiente más rústico y relajado.',
        ideal: 'Surfistas, viajeros jóvenes y quienes buscan un ambiente más natural.',
        ojo: 'Por las olas, no es el mar ideal para chicos chicos.',
      },
      serrambi: {
        nombre: 'Serrambi',
        distancia: 'unos 25-30 min en auto',
        resumen: 'Alejada y tranquila, para desconectar.',
        texto: 'Más al sur y lejos del movimiento, con arrecifes que con marea baja forman piscinas de agua calma. Hay condominios, casas y algunos resorts.',
        ideal: 'Quienes buscan silencio y desconexión total.',
        ojo: 'Vas a depender del auto o de traslados para casi todo.',
      },
    },
    tipsTitulo: 'Tips para elegir',
    tips: [
      { icono: 'directions_walk', titulo: '¿Viajás sin auto?', texto: 'Elegí el centro o una zona cerca, como Cupe: vas a poder moverte caminando o con traslados cortos.' },
      { icono: 'family_restroom', titulo: '¿Con chicos chicos?', texto: 'Muro Alto tiene el mar más calmo, sin olas, ideal para que los más chicos jueguen en el agua.' },
      { icono: 'surfing', titulo: '¿Te gustan las olas?', texto: 'Maracaípe es la playa del surf, con escuelitas y alquiler de tablas.' },
      { icono: 'restaurant', titulo: '¿Querés salir a cenar caminando?', texto: 'El centro concentra los restaurantes, bares y la vida nocturna.' },
      { icono: 'waves', titulo: 'Las piscinas naturales dependen de la marea', texto: 'Se ven mejor con marea baja. Mirá la tabla de mareas antes de reservar el paseo.', link: { to: '/marea', texto: 'Ver la tabla de mareas' } },
      { icono: 'airport_shuttle', titulo: 'Nos encargamos de los traslados', texto: 'Estés donde estés, te llevamos del aeropuerto a tu alojamiento y entre las zonas.', link: { to: '/traslados', texto: 'Ver traslados' } },
    ],
    roomToursTitulo: 'Room tours',
    roomToursBajada: 'Recorremos algunos de los alojamientos con los que trabajamos para que los veas por dentro.',
    ctaTitulo: '¿No sabés qué zona elegir?',
    ctaTexto: 'Contanos cómo viajás y qué playa te gusta, y te recomendamos dónde alojarte.',
    ctaBoton: 'Te ayudamos a elegir',
    ctaMensaje: 'Hola! Quiero ayuda para elegir dónde alojarme en Porto de Galinhas',
  },
}

export default function Hoteles() {
  const tx = useTextos(TEXTOS)
  const { config } = useSiteConfig()
  useSeo({ titulo: tx.titulo, descripcion: tx.seoDescripcion })
  const [elegida, setElegida] = useState(ZONAS_BASE[0].id)
  const [roomTours, setRoomTours] = useState([])

  useEffect(() => {
    agenciaVideosApi.getAll()
      .then(({ data }) => setRoomTours((data || []).filter(v => v.seccion === 'hospedajes' && esLinkInstagram(v.video_url))))
      .catch(() => {})
  }, [])

  const zonas = ZONAS_BASE.map(z => ({ ...z, ...tx.zonas[z.id] }))
  const zona = zonas.find(z => z.id === elegida) || zonas[0]
  const waHref = `https://wa.me/${config?.whatsapp || ''}?text=${encodeURIComponent(tx.ctaMensaje)}`

  function elegir(id) {
    setElegida(id)
  }

  return (
    <div className="bg-surface min-h-screen">
      {/* ── HERO ─────────────────────────────────────────────── */}
      <section className="bg-hero-navy pt-32 pb-14 md:pb-16">
        <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto">
          <h1 className="font-display-hero uppercase text-hero-yellow leading-none mb-3"
            style={{ fontSize: 'clamp(2.25rem, 5vw, 3.5rem)', letterSpacing: '0.01em' }}>
            {tx.titulo}
          </h1>
          <p className="font-body-md text-body-md text-hero-cream/90 max-w-2xl">{tx.bajada}</p>
        </div>
      </section>

      {/* ── MAPA + ZONA ELEGIDA ───────────────────────────────── */}
      <section className="py-12 md:py-16">
        <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto">
          <h2 className="font-display-hero uppercase text-hero-navy mb-1" style={{ fontSize: 'clamp(1.5rem, 3vw, 2.25rem)' }}>{tx.mapaTitulo}</h2>
          <p className="font-body-md text-body-md text-on-surface-variant mb-6">{tx.mapaBajada}</p>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <div className="lg:col-span-3 rounded-2xl overflow-hidden border-2 border-hero-navy/10 h-[360px] md:h-[480px] relative z-0">
              <MapaZonas zonas={zonas} elegida={elegida} onElegir={elegir} etiquetaError={tx.mapaError} />
            </div>

            <article className="lg:col-span-2 bg-white border-2 border-hero-navy/10 rounded-2xl p-6 flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <span className="w-4 h-4 rounded-full flex-shrink-0" style={{ backgroundColor: zona.color }} aria-hidden="true" />
                <h3 className="font-display-hero uppercase text-hero-navy text-2xl leading-none">{zona.nombre}</h3>
              </div>
              <p className="font-label-lg text-label-sm uppercase text-deep-ocean/80">{tx.distancia}: {zona.distancia}</p>
              <p className="font-body-md text-body-md text-deep-ocean font-semibold">{zona.resumen}</p>
              <p className="font-body-md text-body-md text-on-surface-variant">{zona.texto}</p>
              <div className="mt-1 space-y-2">
                <p className="font-body-md text-body-md text-on-surface-variant">
                  <span className="font-semibold text-hero-navy">{tx.idealPara}:</span> {zona.ideal}
                </p>
                <p className="font-body-md text-body-md text-on-surface-variant">
                  <span className="font-semibold text-hero-navy">{tx.tenerEnCuenta}:</span> {zona.ojo}
                </p>
              </div>
            </article>
          </div>

          {/* Lista de zonas (también sirve sin mapa y en el celular) */}
          <div className="mt-6 flex gap-2 flex-wrap">
            {zonas.map(z => (
              <button key={z.id} onClick={() => elegir(z.id)} aria-pressed={z.id === elegida}
                className={`flex items-center gap-2 font-label-lg text-label-sm uppercase px-4 py-2 rounded-full border-2 transition-colors ${
                  z.id === elegida ? 'border-hero-navy bg-hero-navy text-hero-cream' : 'border-hero-navy/20 text-hero-navy hover:border-hero-navy'
                }`}>
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: z.color }} aria-hidden="true" />
                {z.nombre}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ── TIPS ─────────────────────────────────────────────── */}
      <section className="py-12 md:py-16 bg-white">
        <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto">
          <h2 className="font-display-hero uppercase text-hero-navy mb-6" style={{ fontSize: 'clamp(1.5rem, 3vw, 2.25rem)' }}>{tx.tipsTitulo}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {tx.tips.map(t => (
              <div key={t.titulo} className="border-2 border-hero-navy/10 rounded-2xl p-5">
                <span aria-hidden="true" className="material-symbols-outlined text-hero-navy text-3xl mb-2 block">{t.icono}</span>
                <h3 className="font-label-lg text-label-lg uppercase text-hero-navy mb-1">{t.titulo}</h3>
                <p className="font-body-md text-body-md text-on-surface-variant">{t.texto}</p>
                {t.link && (
                  <Link to={t.link.to} className="inline-block mt-2 font-label-lg text-label-sm uppercase text-hero-navy underline">{t.link.texto}</Link>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── ROOM TOURS (Admin > Videos, sección Hospedajes) ──── */}
      {roomTours.length > 0 && (
        <section className="py-12 md:py-16">
          <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto">
            <h2 className="font-display-hero uppercase text-hero-navy mb-1" style={{ fontSize: 'clamp(1.5rem, 3vw, 2.25rem)' }}>{tx.roomToursTitulo}</h2>
            <p className="font-body-md text-body-md text-on-surface-variant mb-6">{tx.roomToursBajada}</p>
            <div className="flex gap-5 overflow-x-auto pb-4 snap-x">
              {roomTours.map(v => (
                <PosteoInstagram key={v.id} url={v.video_url} titulo={v.titulo || tx.roomToursTitulo}
                  className="flex-shrink-0 w-[300px] md:w-[326px] snap-start" />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── CTA ──────────────────────────────────────────────── */}
      <section className="py-14 md:py-20 bg-hero-navy">
        <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto text-center">
          <h2 className="font-display-hero uppercase text-hero-yellow mb-2" style={{ fontSize: 'clamp(1.75rem, 3.5vw, 2.5rem)' }}>{tx.ctaTitulo}</h2>
          <p className="font-body-md text-body-md text-hero-cream/90 mb-6 max-w-xl mx-auto">{tx.ctaTexto}</p>
          <a href={waHref} target="_blank" rel="noopener noreferrer" className={BTN_PRINCIPAL}>{tx.ctaBoton}</a>
        </div>
      </section>
    </div>
  )
}
