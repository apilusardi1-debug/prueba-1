import { useState, useEffect } from 'react'
import { excursionesApi, normalizarExcursion } from '../../lib/supabase.js'
import { formatPrecio } from '../../data/mockData.js'
import { useSiteConfig } from '../../context/SiteConfigContext.jsx'
import { BTN_PRINCIPAL } from '../../components/public/botones.js'
import { useSeo } from '../../lib/seo.js'
import { useTextos } from '../../context/LanguageContext.jsx'

// Página que explica cómo funcionan los traslados. Antes /traslados era el
// catálogo de paseos filtrado (buscador, "1 resultado encontrado", cupos),
// que no tiene sentido para un servicio a medida. El precio "desde" sale del
// producto de categoría "traslados" de la base, así se actualiza solo.

const ICONOS_TIPOS = ['directions_car', 'flight_land', 'door_front']
const ICONOS_DATOS = ['event', 'flight', 'location_on', 'group', 'luggage']

const TEXTOS = {
  es: {
    seoTitulo: 'Traslados privados',
    seoDescripcion: 'Traslados privados desde el aeropuerto de Recife a Porto de Galinhas, Maragogi y más destinos del Nordeste, con atención en español.',
    cotizar: 'Cotizar mi traslado', titulo: 'Traslados privados', bajada: 'Coordinados con tu vuelo y tu hospedaje',
    intro: 'Te buscamos en el aeropuerto, te llevamos a tu hospedaje y te conectamos entre los destinos del Nordeste. Viajás solo con tu grupo y con el horario armado a tu medida.',
    desde: 'Desde', porTraslado: 'por traslado',
    tiposTitulo: 'Qué traslados hacemos',
    tiposBajada: 'Aeropuertos · Hoteles · Entre destinos',
    tipos: ['Chofer particular', 'Te esperamos en el aeropuerto', 'Puerta a puerta'],
    rutas: [
      ['Aeropuerto de Recife', 'Porto de Galinhas'],
      ['Aeropuerto de Recife', 'Maragogi'],
      ['Aeropuerto de Maceió', 'Maragogi'],
      ['Porto de Galinhas', 'Maragogi'],
      ['Porto de Galinhas', 'Pipa / Natal'],
      ['Aeropuerto de Recife', 'Recife centro u Olinda'],
    ],
    nota: [
      ['El valor depende de la '], ['cantidad de personas, las valijas y el tipo de vehículo', true],
      ['. Escribinos con tu vuelo y tu hospedaje y te pasamos el precio. ¿Vas a otro destino? '],
      ['Armamos el traslado que necesites', true], [' dentro del Nordeste.'],
    ],
    comoTitulo: 'Cómo funciona',
    pasos: [
      { titulo: 'Escribinos tus datos', texto: 'Fecha y hora, número de vuelo, desde dónde y hasta dónde vas, cuántas personas viajan y qué equipaje llevan.' },
      { titulo: 'Te pasamos el precio', texto: 'Depende del trayecto, el horario, el vehículo y la cantidad de pasajeros.' },
      { titulo: 'Confirmamos tu traslado', texto: 'Dejamos todo coordinado y asignamos a tu chofer.' },
      { titulo: 'El día del viaje', texto: 'Tu chofer te busca en el horario acordado y te lleva directo a destino. Es un servicio privado: viajás solo con tu grupo.' },
    ],
    datosTitulo: 'Para cotizar, tené a mano', datosTexto: 'Con estos datos te pasamos el precio y dejamos tu traslado coordinado.',
    datos: ['Fecha y hora', 'Número de vuelo', 'Origen y destino', 'Cantidad de personas', 'Equipaje (valijas, caja de surf, bicicleta, cochecito)'],
    mensaje: 'Hola! Quiero cotizar un traslado.\nFecha y hora:\nVuelo:\nDesde:\nHasta:\nPersonas:\nEquipaje:',
  },
  pt: {
    seoTitulo: 'Traslados privativos',
    seoDescripcion: 'Traslados privativos do aeroporto do Recife para Porto de Galinhas, Maragogi e outros destinos do Nordeste, com atendimento em espanhol.',
    cotizar: 'Cotar meu traslado', titulo: 'Traslados privativos', bajada: 'Coordenados com seu voo e sua hospedagem',
    intro: 'Buscamos você no aeroporto, levamos até a sua hospedagem e fazemos a conexão entre os destinos do Nordeste. Você viaja só com o seu grupo, no horário que for melhor para você.',
    desde: 'A partir de', porTraslado: 'por traslado',
    tiposTitulo: 'Quais traslados fazemos',
    tiposBajada: 'Aeroportos · Hotéis · Entre destinos',
    tipos: ['Motorista particular', 'Esperamos você no aeroporto', 'Porta a porta'],
    rutas: [
      ['Aeroporto do Recife', 'Porto de Galinhas'],
      ['Aeroporto do Recife', 'Maragogi'],
      ['Aeroporto de Maceió', 'Maragogi'],
      ['Porto de Galinhas', 'Maragogi'],
      ['Porto de Galinhas', 'Pipa / Natal'],
      ['Aeroporto do Recife', 'Recife centro ou Olinda'],
    ],
    nota: [
      ['O valor depende do '], ['número de pessoas, das malas e do tipo de veículo', true],
      ['. Envie seu voo e sua hospedagem e passamos o preço. Vai para outro destino? '],
      ['Montamos o traslado que você precisar', true], [' no Nordeste.'],
    ],
    comoTitulo: 'Como funciona',
    pasos: [
      { titulo: 'Envie seus dados', texto: 'Data e hora, número do voo, de onde e para onde você vai, quantas pessoas viajam e qual bagagem levam.' },
      { titulo: 'Passamos o preço', texto: 'Depende do trajeto, do horário, do veículo e do número de passageiros.' },
      { titulo: 'Confirmamos seu traslado', texto: 'Deixamos tudo coordenado e designamos o seu motorista.' },
      { titulo: 'No dia da viagem', texto: 'Seu motorista te busca no horário combinado e te leva direto ao destino. É um serviço privativo: você viaja só com o seu grupo.' },
    ],
    datosTitulo: 'Para cotar, tenha em mãos', datosTexto: 'Com esses dados passamos o preço e deixamos seu traslado coordenado.',
    datos: ['Data e hora', 'Número do voo', 'Origem e destino', 'Número de pessoas', 'Bagagem (malas, capa de prancha, bicicleta, carrinho de bebê)'],
    mensaje: 'Olá! Quero cotar um traslado.\nData e hora:\nVoo:\nDe:\nPara:\nPessoas:\nBagagem:',
  },
  en: {
    seoTitulo: 'Private transfers',
    seoDescripcion: 'Private transfers from Recife airport to Porto de Galinhas, Maragogi and other destinations in Northeast Brazil, with Spanish-speaking support.',
    cotizar: 'Get a transfer quote', titulo: 'Private transfers', bajada: 'Coordinated with your flight and accommodation',
    intro: 'We pick you up at the airport, take you to your accommodation and connect you between destinations in Northeast Brazil. You travel only with your group, on a schedule that suits you.',
    desde: 'From', porTraslado: 'per transfer',
    tiposTitulo: 'Transfers we offer',
    tiposBajada: 'Airports · Hotels · Between destinations',
    tipos: ['Private driver', 'We meet you at the airport', 'Door to door'],
    rutas: [
      ['Recife Airport', 'Porto de Galinhas'],
      ['Recife Airport', 'Maragogi'],
      ['Maceió Airport', 'Maragogi'],
      ['Porto de Galinhas', 'Maragogi'],
      ['Porto de Galinhas', 'Pipa / Natal'],
      ['Recife Airport', 'Recife downtown or Olinda'],
    ],
    nota: [
      ['The price depends on the '], ['number of people, luggage and type of vehicle', true],
      ['. Send us your flight and accommodation and we’ll give you a quote. Going somewhere else? '],
      ['We’ll arrange the transfer you need', true], [' anywhere in Northeast Brazil.'],
    ],
    comoTitulo: 'How it works',
    pasos: [
      { titulo: 'Send us your details', texto: 'Date and time, flight number, where you’re going from and to, how many people are traveling and what luggage you have.' },
      { titulo: 'We send you the price', texto: 'It depends on the route, the time, the vehicle and the number of passengers.' },
      { titulo: 'We confirm your transfer', texto: 'We coordinate everything and assign your driver.' },
      { titulo: 'On the day', texto: 'Your driver picks you up at the agreed time and takes you straight to your destination. It’s a private service: you travel only with your group.' },
    ],
    datosTitulo: 'To get a quote, have ready', datosTexto: 'With these details we’ll send you the price and coordinate your transfer.',
    datos: ['Date and time', 'Flight number', 'Pick-up and drop-off', 'Number of people', 'Luggage (suitcases, surfboard bag, bike, stroller)'],
    mensaje: "Hi! I'd like a quote for a transfer.\nDate and time:\nFlight:\nFrom:\nTo:\nPeople:\nLuggage:",
  },
}

export default function TrasladosInfo() {
  const tx = useTextos(TEXTOS)
  useSeo({ titulo: tx.seoTitulo, descripcion: tx.seoDescripcion })
  const { config } = useSiteConfig()
  const [desde, setDesde] = useState(null)

  useEffect(() => {
    excursionesApi.getAll()?.then(({ data }) => {
      const precios = (data || []).map(normalizarExcursion)
        .filter(e => e.categoria === 'traslados' && Number(e.precio) > 0)
        .sort((a, b) => a.precio - b.precio)
      if (precios[0]) setDesde(formatPrecio(precios[0].precio, precios[0].moneda))
    }).catch(() => {})
  }, [])

  const waHref = `https://wa.me/${config?.whatsapp || ''}?text=${encodeURIComponent(tx.mensaje)}`

  const Boton = () => (
    <a href={waHref} target="_blank" rel="noopener noreferrer"
      className={BTN_PRINCIPAL}>
      <span aria-hidden="true" className="material-symbols-outlined text-[20px]">chat</span>
      {tx.cotizar}
    </a>
  )

  return (
    <div className="bg-surface min-h-screen">
      {/* ── HERO ─────────────────────────────────────────────── */}
      <section className="bg-hero-navy pt-32 pb-16 md:pb-20">
        <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto md:grid md:grid-cols-[1.25fr_1fr] md:gap-12 lg:gap-16 md:items-center">
          <div>
            <h1 className="font-display-hero uppercase text-hero-yellow leading-none"
              style={{ fontSize: 'clamp(2.25rem, 5vw, 3.5rem)', letterSpacing: '0.01em' }}>
              {tx.titulo}
            </h1>
            <p className="font-display-hero uppercase text-hero-cream mb-4"
              style={{ fontSize: 'clamp(1.1rem, 2.2vw, 1.5rem)', letterSpacing: '0.03em' }}>
              {tx.bajada}
            </p>
            <p className="font-body-md text-body-lg text-hero-cream/80 max-w-2xl mb-8">
              {tx.intro}
            </p>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
              <Boton claro />
              {desde && (
                <p className="font-display-hero uppercase text-hero-cream text-xl tracking-wide">
                  {tx.desde} <span className="text-hero-yellow">{desde}</span> {tx.porTraslado}
                </p>
              )}
            </div>
          </div>
          <div aria-hidden="true" className="hidden md:block rounded-3xl overflow-hidden h-80 lg:h-[360px]">
            <img src="/excursion-traslados.jpg" alt="" className="w-full h-full object-cover" style={{ objectPosition: '50% 50%' }} />
          </div>
        </div>
      </section>

      <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto py-14 md:py-20">
        {/* Qué traslados hacemos */}
        <h2 className="font-display-hero uppercase text-hero-navy mb-1"
          style={{ fontSize: 'clamp(1.75rem, 3.5vw, 2.5rem)', letterSpacing: '0.01em' }}>
          {tx.tiposTitulo}
        </h2>
        <p className="font-body-md text-sm uppercase tracking-[0.2em] text-on-surface-variant mb-6">{tx.tiposBajada}</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-gutter mb-6">
          {tx.tipos.map((titulo, i) => (
            <div key={i} className="p-5 bg-white rounded-2xl border border-hero-navy/10 flex items-center gap-4">
              <div className="w-12 h-12 shrink-0 rounded-full bg-hero-cream flex items-center justify-center">
                <span aria-hidden="true" className="material-symbols-outlined text-hero-navy text-[26px]">{ICONOS_TIPOS[i]}</span>
              </div>
              <h3 className="font-display-hero uppercase text-hero-navy text-xl tracking-wide leading-tight">{titulo}</h3>
            </div>
          ))}
        </div>
        <ul className="grid md:grid-cols-2 gap-3 mb-6">
          {tx.rutas.map(([origen, destino], i) => (
            <li key={i} className="px-5 py-4 bg-hero-navy rounded-xl flex items-center gap-3 text-hero-cream">
              <span aria-hidden="true" className="w-2.5 h-2.5 shrink-0 rounded-full bg-hero-yellow" />
              <span className="font-body-md text-body-md font-semibold">
                {origen} <span aria-hidden="true" className="text-hero-yellow mx-1">⇄</span> {destino}
              </span>
            </li>
          ))}
        </ul>
        <p className="font-body-md text-body-md leading-relaxed text-on-surface-variant bg-hero-cream rounded-2xl p-6 mb-14">
          {tx.nota.map(([texto, destacado], i) => destacado
            ? <strong key={i} className="text-hero-navy">{texto}</strong>
            : <span key={i}>{texto}</span>)}
        </p>

        {/* Cómo funciona */}
        <h2 className="font-display-hero uppercase text-hero-navy mb-6"
          style={{ fontSize: 'clamp(1.75rem, 3.5vw, 2.5rem)', letterSpacing: '0.01em' }}>
          {tx.comoTitulo}
        </h2>
        <ol className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-gutter mb-14">
          {tx.pasos.map(({ titulo, texto }, i) => (
            <li key={i} className="p-7 bg-hero-cream rounded-2xl">
              <span className="w-10 h-10 rounded-full bg-hero-navy text-hero-yellow font-display-hero text-2xl flex items-center justify-center mb-4">
                {i + 1}
              </span>
              <h3 className="font-display-hero uppercase text-hero-navy text-2xl tracking-wide mb-1">{titulo}</h3>
              <p className="font-body-md text-[15px] leading-relaxed text-on-surface-variant">{texto}</p>
            </li>
          ))}
        </ol>

        {/* Qué datos necesitamos + CTA */}
        <div className="bg-hero-navy rounded-2xl p-8 md:p-12 grid md:grid-cols-[1.2fr_1fr] gap-8 md:gap-12 items-center">
          <div>
            <h2 className="font-display-hero uppercase text-hero-cream mb-2"
              style={{ fontSize: 'clamp(1.75rem, 3.5vw, 2.5rem)', letterSpacing: '0.01em' }}>
              {tx.datosTitulo}
            </h2>
            <p className="font-body-md text-body-md text-hero-cream/80 mb-6">
              {tx.datosTexto}
            </p>
            {/* En el celular el botón va debajo de la lista */}
            <div className="hidden md:block"><Boton claro /></div>
          </div>
          <ul className="flex flex-col gap-3">
            {tx.datos.map((texto, i) => (
              <li key={i} className="flex items-center gap-3 text-hero-cream">
                <span aria-hidden="true" className="material-symbols-outlined text-hero-sky text-[22px]">{ICONOS_DATOS[i]}</span>
                <span className="font-body-md text-body-md">{texto}</span>
              </li>
            ))}
          </ul>
          <div className="md:hidden"><Boton claro /></div>
        </div>
      </div>
    </div>
  )
}
