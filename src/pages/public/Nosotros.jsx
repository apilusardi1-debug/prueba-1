import { useLang, useTextos } from '../../context/LanguageContext.jsx'
import { useSiteConfig } from '../../context/SiteConfigContext.jsx'
import { BTN_PRINCIPAL, BTN_SECUNDARIO_OSCURO } from '../../components/public/botones.js'
import { useSeo } from '../../lib/seo.js'

// Los textos están en src/lib/i18n.js (claves about_*), en español, portugués e inglés;
// los de "Nuestra historia", en TEXTOS (más abajo)
const VALORES = [
  { icono: 'beach_access', n: 1 },
  { icono: 'flight', n: 2 },
  { icono: 'forum', n: 3 },
]

const DESTINOS = ['Porto de Galinhas', 'Maragogi', 'Maceió', 'Pipa', 'Fernando de Noronha']

// "Nuestra historia": resumen del carrusel de Instagram "La historia de Dream Tours que pocos
// conocen" (instagram.com/p/DeX4qV2Do4e, pedido de Abril, 2026-11-30).
const TEXTOS = {
  es: {
    titulo: 'Nuestra historia',
    bajada: 'Dream Tours es un proyecto de hermanos. Así empezó.',
    etapas: [
      { cuando: '2018', titulo: 'Todo comenzó en Cartagena', texto: 'Marcos vivió cinco años en Cartagena, Colombia. En 2018 abrió ahí su primera agencia, con oficina física, y creó su propio tour: un recorrido nocturno entre las islas para ver el plancton.' },
      { cuando: '2019', titulo: 'Flor llega a Porto de Galinhas', texto: 'Vino porque se lo recomendó Marcos, su hermano. Cuando llegó, entendió por qué el lugar era tan especial para él: sintió esa energía única de Porto y decidió quedarse un tiempo para conocerlo más.' },
      { titulo: 'Dos caminos en paralelo', texto: 'Mientras Marcos hacía crecer Dream Tours en Colombia, Flor trabajaba en el sector comercial de los resorts de Porto. Esa fue su escuela: aprendió cómo funciona un hotel por dentro y se metió de lleno en la cultura brasilera.' },
      { cuando: 'Después de la pandemia', titulo: 'El reencuentro en Porto', texto: 'Marcos cerró la agencia en Colombia y vino a visitar a Flor. Recordó por qué este lugar era tan especial, pero también vio que muchos turistas se iban sin haberlo vivido de verdad, porque no tenían a nadie que les explicara su historia, su cultura o las mareas.' },
      { titulo: 'Nacen los paseos en español', texto: 'Marcos empezó con un auto alquilado, una idea y un sueño. Llevaba a los turistas a las playas y a las piscinas naturales, entraba al agua con ellos y les enseñaba a bucear y a entender la marea, la historia y la cultura del lugar.' },
      { titulo: 'Dream Tours vuelve a nacer, en Brasil', texto: 'Las familias empezaron a recomendarlo y a preguntar también dónde hospedarse, en qué época venir y cómo organizar todo el viaje. Los hospedajes eran el área de Flor, que dejó todo para sumarse. Al principio eran solo dos y sin oficina. Hubo ideas que no funcionaron, pero siempre volvieron a intentarlo juntos.' },
      { cuando: 'Hoy', titulo: 'De dos hermanos a un equipo', texto: 'Cada familia que viajó se lo contó a sus amigos, y lo que empezó de a dos se convirtió en un equipo de guías bilingües, choferes, sector comercial y anfitrionas. Hoy ofrecemos pasajes aéreos, hospedajes de todas las categorías y nuestros propios paseos en la región.' },
    ],
    cierre: 'Seguimos sumando destinos con el mismo objetivo del primer día: que cada viaje sea único y que cada familia que nos elige viva el viaje que soñó.',
  },
  pt: {
    titulo: 'Nossa história',
    bajada: 'A Dream Tours é um projeto de irmãos. Foi assim que tudo começou.',
    etapas: [
      { cuando: '2018', titulo: 'Tudo começou em Cartagena', texto: 'Marcos morou cinco anos em Cartagena, na Colômbia. Em 2018, abriu ali sua primeira agência, com escritório físico, e criou seu próprio passeio: um percurso noturno entre as ilhas para ver o plâncton.' },
      { cuando: '2019', titulo: 'Flor chega a Porto de Galinhas', texto: 'Veio por recomendação de Marcos, seu irmão. Ao chegar, entendeu por que o lugar era tão especial para ele: sentiu a energia única de Porto e decidiu ficar um tempo para conhecê-lo melhor.' },
      { titulo: 'Dois caminhos em paralelo', texto: 'Enquanto Marcos fazia a Dream Tours crescer na Colômbia, Flor trabalhava no setor comercial dos resorts de Porto. Essa foi sua escola: aprendeu como um hotel funciona por dentro e mergulhou na cultura brasileira.' },
      { cuando: 'Depois da pandemia', titulo: 'O reencontro em Porto', texto: 'Marcos fechou a agência na Colômbia e veio visitar Flor. Lembrou por que este lugar era tão especial, mas também viu que muitos turistas iam embora sem tê-lo vivido de verdade, porque não tinham ninguém que lhes explicasse sua história, sua cultura ou as marés.' },
      { titulo: 'Nascem os passeios em espanhol', texto: 'Marcos começou com um carro alugado, uma ideia e um sonho. Levava os turistas às praias e às piscinas naturais, entrava na água com eles e os ensinava a mergulhar e a entender a maré, a história e a cultura do lugar.' },
      { titulo: 'A Dream Tours renasce, no Brasil', texto: 'As famílias começaram a recomendá-lo e a perguntar também onde se hospedar, em que época vir e como organizar a viagem inteira. As hospedagens eram a área de Flor, que largou tudo para participar do projeto. No começo eram só os dois, sem escritório. Algumas ideias não deram certo, mas eles sempre voltaram a tentar juntos.' },
      { cuando: 'Hoje', titulo: 'De dois irmãos a uma equipe', texto: 'Cada família que viajou contou aos amigos, e o que começou a dois virou uma equipe de guias bilíngues, motoristas, setor comercial e anfitriãs. Hoje oferecemos passagens aéreas, hospedagens de todas as categorias e nossos próprios passeios na região.' },
    ],
    cierre: 'Continuamos incluindo novos destinos com o mesmo objetivo do primeiro dia: que cada viagem seja única e que cada família que nos escolhe viva a viagem que sonhou.',
  },
  en: {
    titulo: 'Our story',
    bajada: 'Dream Tours is a project built by siblings. Here’s how it began.',
    etapas: [
      { cuando: '2018', titulo: 'It all began in Cartagena', texto: 'Marcos lived in Cartagena, Colombia, for five years. In 2018 he opened his first agency there, with its own office, and created his own tour: a night trip among the islands to see the plankton.' },
      { cuando: '2019', titulo: 'Flor arrives in Porto de Galinhas', texto: 'The trip was recommended by Marcos, Flor’s brother. On arrival, it became clear why the place meant so much to him: Flor felt Porto’s unique energy and decided to stay for a while to get to know it better.' },
      { titulo: 'Two parallel paths', texto: 'While Marcos was growing Dream Tours in Colombia, Flor worked in sales at Porto’s resorts. It was the best possible training: learning how a hotel works from the inside and diving into Brazilian culture.' },
      { cuando: 'After the pandemic', titulo: 'Reunited in Porto', texto: 'Marcos closed the agency in Colombia and came to visit Flor. He remembered why this place was so special, but he also saw many tourists leave without having truly experienced it, because they had no one to explain its history, its culture or the tides.' },
      { titulo: 'Our tours in Spanish are born', texto: 'Marcos started out with a rental car, an idea and a dream. He took travelers to the beaches and natural pools, got in the water with them, and taught them to dive and to understand the tides, the history and the local culture.' },
      { titulo: 'Dream Tours is reborn, in Brazil', texto: 'Families began to recommend him, and to ask where to stay, when to come and how to plan the whole trip. Accommodation was Flor’s field, and Flor left everything behind to join him. At first it was just the two of them, with no office. Some ideas didn’t work out, but they always tried again, together.' },
      { cuando: 'Today', titulo: 'From two siblings to a team', texto: 'Each family that traveled with us told their friends, and what began with two people became a team of bilingual guides, drivers, sales staff and hosts. Today we offer flights, accommodation in every category and our own tours in the region.' },
    ],
    cierre: 'We keep adding destinations with the same goal we had on day one: to make every trip unique and help every family that chooses us live the trip they dreamed of.',
  },
}

export default function Nosotros() {
  const tx = useTextos(TEXTOS)
  useSeo({ titulo: 'Quiénes somos', descripcion: 'DreamTours es una agencia especializada en viajes al Nordeste de Brasil, con atención en español de principio a fin.' })
  const { t } = useLang()
  const { config } = useSiteConfig()

  return (
    <div className="bg-surface min-h-screen">
      {/* ── HERO ─────────────────────────────────────────────── */}
      <section className="bg-hero-navy pt-32 pb-16 md:pb-20">
        <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto md:grid md:grid-cols-[1.25fr_1fr] md:gap-12 lg:gap-16 md:items-center">
          <div>
            <h1 className="font-display-hero uppercase text-hero-yellow leading-none"
              style={{ fontSize: 'clamp(2.25rem, 5vw, 3.5rem)', letterSpacing: '0.01em' }}>
              {t('about_heading')}
            </h1>
            <p className="font-body-md text-body-lg text-hero-cream/90 max-w-2xl mt-4">
              {t('about_text')}
            </p>
          </div>
          <div aria-hidden="true" className="hidden md:block rounded-3xl overflow-hidden h-80 lg:h-[360px]">
            <img src="/equipo.png" alt="" className="w-full h-full object-cover" style={{ objectPosition: '50% 30%' }} />
          </div>
        </div>
      </section>

      <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto py-14 md:py-20">
        {/* Nuestra historia: seis etapas en tarjetas y la última ("Hoy") a todo el ancho */}
        <section className="mb-16 md:mb-20">
          <h2 className="font-display-hero uppercase text-hero-navy mb-2"
            style={{ fontSize: 'clamp(2rem, 4vw, 3rem)', letterSpacing: '0.01em' }}>
            {tx.titulo}
          </h2>
          <p className="font-body-md text-body-lg text-on-surface-variant mb-8">{tx.bajada}</p>
          <ol className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-gutter">
            {tx.etapas.map(({ cuando, titulo, texto }, i) => {
              const ultima = i === tx.etapas.length - 1
              return (
                <li key={titulo} className={ultima
                  ? 'md:col-span-2 lg:col-span-3 bg-hero-navy rounded-2xl p-7 md:p-10'
                  : 'bg-hero-cream rounded-2xl p-7'}>
                  <div className="flex items-center gap-3 mb-4">
                    <span className={`w-10 h-10 rounded-full font-display-hero text-2xl flex items-center justify-center flex-shrink-0 ${
                      ultima ? 'bg-hero-yellow text-hero-navy' : 'bg-hero-navy text-hero-yellow'}`}>
                      {i + 1}
                    </span>
                    {cuando && (
                      <span className={`font-label-lg text-label-sm uppercase ${ultima ? 'text-hero-cream/80' : 'text-hero-navy/75'}`}>{cuando}</span>
                    )}
                  </div>
                  <h3 className={`font-display-hero uppercase text-2xl tracking-wide leading-tight mb-2 ${ultima ? 'text-hero-yellow' : 'text-hero-navy'}`}>{titulo}</h3>
                  <p className={`font-body-md leading-relaxed ${ultima ? 'text-body-md text-hero-cream/90' : 'text-[15px] text-on-surface-variant'}`}>{texto}</p>
                  {ultima && <p className="font-body-md text-body-md font-semibold text-hero-cream leading-relaxed mt-4">{tx.cierre}</p>}
                </li>
              )
            })}
          </ol>
        </section>

        {/* Valores */}
        <div className="grid md:grid-cols-3 gap-4 md:gap-gutter mb-12">
          {VALORES.map(({ icono, n }) => (
            <div key={n} className="flex flex-col items-center text-center p-8 bg-white rounded-2xl border border-hero-navy/10">
              <div className="w-16 h-16 rounded-full bg-hero-cream flex items-center justify-center mb-4">
                <span aria-hidden="true" className="material-symbols-outlined text-hero-navy text-[32px]">{icono}</span>
              </div>
              <h3 className="font-display-hero uppercase text-hero-navy text-2xl tracking-wide mb-2">{t(`about_v${n}_title`)}</h3>
              <p className="font-body-md text-[15px] leading-relaxed text-on-surface-variant">{t(`about_v${n}_text`)}</p>
            </div>
          ))}
        </div>

        {/* Destinos */}
        <div className="bg-hero-cream rounded-2xl p-8 mb-6">
          <h2 className="font-display-hero uppercase text-hero-navy mb-5"
            style={{ fontSize: 'clamp(1.75rem, 3.5vw, 2.5rem)', letterSpacing: '0.01em' }}>
            {t('about_destinations')}
          </h2>
          <div className="flex flex-wrap gap-3">
            {DESTINOS.map(d => (
              <span key={d} className="bg-white border border-hero-navy/20 text-hero-navy font-label-lg text-[14px] px-5 py-2 rounded-full">
                {d}
              </span>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="bg-hero-navy rounded-2xl px-8 py-12 text-center">
          <h2 className="font-display-hero uppercase text-hero-cream mb-3"
            style={{ fontSize: 'clamp(2rem, 4vw, 3rem)', letterSpacing: '0.01em' }}>
            {t('about_cta_title')}
          </h2>
          <p className="font-body-md text-body-md text-hero-cream/80 mb-8">
            {t('about_cta_text')}
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <a
              href={`https://wa.me/${config?.whatsapp || ''}?text=${encodeURIComponent(t('about_wa_message'))}`}
              target="_blank"
              rel="noopener noreferrer"
              className={BTN_PRINCIPAL}
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[20px]">chat</span>
              WhatsApp
            </a>
            <a
              href={config?.instagram_url || 'https://www.instagram.com/dreamtours_esp/'}
              target="_blank"
              rel="noopener noreferrer"
              className={BTN_SECUNDARIO_OSCURO}
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[20px]">photo_camera</span>
              Instagram
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
