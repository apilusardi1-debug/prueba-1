import { useState, useEffect, useRef } from 'react'
import { Link, Outlet, ScrollRestoration, useLocation, useSearchParams } from 'react-router-dom'
import { useLang, useTextos } from '../../context/LanguageContext.jsx'
import { useSiteConfig } from '../../context/SiteConfigContext.jsx'
import { languages } from '../../lib/i18n.js'
import { SeleccionPaseosProvider } from '../../context/SeleccionPaseosContext.jsx'
import SeleccionPaseos from '../public/SeleccionPaseos.jsx'

const NAV_LINKS = [
  { to: '/paquetes',    clave: 'paquetes',  icon: 'flight' },
  { to: '/excursiones', clave: 'paseos',    icon: 'explore' },
  { to: '/hoteles',     clave: 'hoteles',   icon: 'hotel' },
  { to: '/traslados',   clave: 'traslados', icon: 'directions_car' },
  { to: '/destinos',    clave: 'destinos',  icon: 'map' },
  { to: '/marea',       clave: 'marea',     icon: 'waves' },
  { to: '/nosotros',    clave: 'nosotros',  icon: 'group' },
]

const FOOTER_LINKS = [
  { to: '/',            clave: 'inicio' },
  { to: '/paquetes',    clave: 'paquetesCorto' },
  { to: '/excursiones', clave: 'paseos' },
  { to: '/nosotros',    clave: 'quienesSomos' },
]

const TEXTOS = {
  es: {
    paquetes: 'Paquetes aéreos', paquetesCorto: 'Paquetes', paseos: 'Paseos', hoteles: 'Dónde alojarte',
    traslados: 'Traslados', destinos: 'Destinos', marea: 'Tabla de marea', nosotros: 'Nosotros',
    inicio: 'Inicio', quienesSomos: '¿Quiénes somos?', contacto: 'Contacto', contactanos: 'Contactanos',
    menu: 'Menú', cerrarMenu: 'Cerrar menú', idioma: 'Idioma',
    lema1: 'Hacé realidad el viaje', lema2: 'de tus sueños',
    pie: 'Tu agencia especializada en el Nordeste de Brasil.', privacidad: 'Política de privacidad',
    waContacto: '¡Hola! Me interesa viajar al Nordeste Brasilero', waInfo: '¡Hola! Quiero info',
  },
  pt: {
    paquetes: 'Pacotes aéreos', paquetesCorto: 'Pacotes', paseos: 'Passeios', hoteles: 'Onde se hospedar',
    traslados: 'Traslados', destinos: 'Destinos', marea: 'Tábua de marés', nosotros: 'Sobre nós',
    inicio: 'Início', quienesSomos: 'Quem somos?', contacto: 'Contato', contactanos: 'Fale conosco',
    menu: 'Menu', cerrarMenu: 'Fechar menu', idioma: 'Idioma',
    lema1: 'Realize a viagem', lema2: 'dos seus sonhos',
    pie: 'Sua agência especializada no Nordeste do Brasil.', privacidad: 'Política de privacidade',
    waContacto: 'Olá! Tenho interesse em viajar para o Nordeste brasileiro', waInfo: 'Olá! Quero informações',
  },
  en: {
    paquetes: 'Flight packages', paquetesCorto: 'Packages', paseos: 'Tours', hoteles: 'Where to stay',
    traslados: 'Transfers', destinos: 'Destinations', marea: 'Tide table', nosotros: 'About us',
    inicio: 'Home', quienesSomos: 'Who are we?', contacto: 'Contact', contactanos: 'Contact us',
    menu: 'Menu', cerrarMenu: 'Close menu', idioma: 'Language',
    lema1: 'Make the trip', lema2: 'of your dreams',
    pie: 'Your agency specialized in Northeast Brazil.', privacidad: 'Privacy policy',
    waContacto: "Hi! I'm interested in traveling to Northeast Brazil", waInfo: "Hi! I'd like some info",
  },
}

export default function PublicLayout() {
  const { lang, changeLang } = useLang()
  const tx = useTextos(TEXTOS)
  const { config } = useSiteConfig()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [scrolledPorScroll, setScrolledPorScroll] = useState(false)
  const [langDropdownOpen, setLangDropdownOpen] = useState(false)
  const langDropdownRef = useRef(null)
  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()
  // Links del generador de propuestas agregan ?standalone=1 a la ficha de un
  // hospedaje puntual, para que el cliente la vea como una landing sola —
  // sin poder navegar al resto del sitio desde el menú, footer o nav mobile.
  const standalone = searchParams.get('standalone') === '1'

  useEffect(() => {
    const onScroll = () => setScrolledPorScroll(window.scrollY > 60)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // El header transparente + logo blanco está pensado para flotar sobre una
  // foto/video oscuro (como el hero del Home). En páginas sin ese fondo
  // oscuro arriba, el logo blanco queda invisible -- así que en esas
  // páginas el header arranca directamente "sólido" (blanco + logo a color).
  const PAGINAS_CON_HERO_OSCURO = ['/', '/hoteles']
  const scrolled = !PAGINAS_CON_HERO_OSCURO.includes(pathname) || scrolledPorScroll

  useEffect(() => { setDrawerOpen(false) }, [pathname])

  useEffect(() => {
    function handleClickOutside(e) {
      if (langDropdownRef.current && !langDropdownRef.current.contains(e.target)) {
        setLangDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const iconColor = scrolled ? '#072e40' : 'white'

  return (
    <SeleccionPaseosProvider>
    {/* Cada página nueva se abre arriba de todo; con "atrás" se vuelve a la altura donde se estaba */}
    <ScrollRestoration />
    <div className="min-h-screen bg-surface overflow-x-hidden">

      {/* Header */}
      <header className={`fixed top-0 w-full z-50 transition-all duration-300 ${scrolled ? 'bg-white/95 shadow-md backdrop-blur-md' : 'bg-transparent'}`}>
        <div className="flex justify-between items-center px-margin-mobile md:px-margin-desktop py-5">
          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            {standalone ? (
              <span style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "4px", lineHeight: 0 }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={iconColor} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9.5z"/>
                  <path d="M9 21V12h6v9"/>
                </svg>
              </span>
            ) : (
              <Link to="/" aria-label={tx.inicio} style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "4px", lineHeight: 0 }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={iconColor} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9.5z"/>
                  <path d="M9 21V12h6v9"/>
                </svg>
              </Link>
            )}
            {!standalone && (
              <button onClick={() => setDrawerOpen(true)} aria-label={tx.menu} style={{ display: "flex", alignItems: "center", padding: "4px", background: "none", border: "none", cursor: "pointer" }}>
                <span aria-hidden="true" className="material-symbols-outlined" style={{ color: iconColor, fontSize: "22px", lineHeight: 1 }}>menu</span>
              </button>
            )}
          </div>
          {standalone ? (
            <span className="flex-shrink-0">
              <img src="/logo.png" alt="DreamTours" className="h-16 w-auto object-contain"
                style={{ filter: scrolled ? 'none' : 'brightness(0) invert(1)' }}
                onError={e => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'block' }} />
              <span style={{ display: 'none', fontFamily: '"Bebas Neue", sans-serif', fontSize: '1.75rem', color: scrolled ? '#072e40' : 'white' }}>
                DreamTours
              </span>
            </span>
          ) : (
            <Link to="/" aria-label={tx.inicio} className="flex-shrink-0">
              <img src="/logo.png" alt="DreamTours" className="h-16 w-auto object-contain"
                style={{ filter: scrolled ? 'none' : 'brightness(0) invert(1)' }}
                onError={e => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'block' }} />
              <span style={{ display: 'none', fontFamily: '"Bebas Neue", sans-serif', fontSize: '1.75rem', color: scrolled ? '#072e40' : 'white' }}>
                DreamTours
              </span>
            </Link>
          )}
          <div className="flex items-center gap-2">
            {/* Language selector */}
            <div className="relative" ref={langDropdownRef}>
              <button
                onClick={() => setLangDropdownOpen(v => !v)} aria-label={tx.idioma} aria-expanded={langDropdownOpen}
                className="flex items-center gap-1.5 px-3 py-2 rounded-full font-label-lg text-label-lg text-white transition-all duration-200 hover:opacity-90"
                style={{ backgroundColor: scrolled ? '#072e40' : 'rgba(26, 56, 90, 0.85)' }}
              >
                <span>{languages.find(l => l.code === lang)?.flag}</span>
                <span className="hidden sm:inline">{languages.find(l => l.code === lang)?.label}</span>
                <span style={{ fontSize: "10px", lineHeight: 1, marginLeft: "2px", opacity: 0.8 }}>▾</span>
              </button>
              {langDropdownOpen && (
                <div className="absolute right-0 mt-2 bg-white rounded-xl shadow-lg border border-surface-variant/30 overflow-hidden z-50 min-w-[140px]">
                  {languages.map(l => (
                    <button key={l.code}
                      onClick={() => { changeLang(l.code); setLangDropdownOpen(false) }}
                      className="w-full flex items-center gap-2 px-4 py-3 text-deep-ocean font-label-lg text-label-lg hover:bg-surface-container-low transition-colors">
                      <span>{l.flag}</span> {l.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {/* Contactanos */}
            <a href={`https://wa.me/${config?.whatsapp || ''}?text=${encodeURIComponent(tx.waContacto)}`}
              target="_blank" rel="noopener noreferrer"
              className="hidden md:flex items-center px-4 py-2 rounded-full font-label-lg text-label-lg text-white whitespace-nowrap transition-all duration-200 hover:opacity-90"
              style={{ backgroundColor: scrolled ? '#072e40' : 'rgba(32, 67, 97, 0.9)' }}>
              {tx.contactanos}
            </a>
          </div>
        </div>
      </header>

      {/* Drawer */}
      {drawerOpen && !standalone && (
        <div className="fixed inset-0 z-[100] flex">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-72 bg-white shadow-2xl flex flex-col h-full">
            <div className="flex items-center justify-between px-6 py-5 border-b border-surface-variant">
              <img src="/logo.png" alt="DreamTours" className="h-14 w-auto object-contain"
                onError={e => { e.target.style.display = 'none' }} />
              <button onClick={() => setDrawerOpen(false)} aria-label={tx.cerrarMenu} className="p-1">
                <span aria-hidden="true" className="material-symbols-outlined text-on-surface-variant">close</span>
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto py-2">
              {NAV_LINKS.map(({ to, clave, icon }) => (
                <Link key={to} to={to}
                  className={`flex items-center gap-4 px-6 py-4 transition-colors ${pathname === to ? 'text-deep-ocean bg-surface-container-low font-semibold' : 'text-on-surface-variant hover:text-deep-ocean hover:bg-surface-container-low'}`}>
                  <span aria-hidden="true" className="material-symbols-outlined text-[20px]">{icon}</span>
                  <span className="font-label-lg text-label-lg">{tx[clave]}</span>
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px] ml-auto opacity-40">chevron_right</span>
                </Link>
              ))}
            </nav>
            <div className="px-6 py-5 border-t border-surface-variant">
              <select value={lang} onChange={e => changeLang(e.target.value)} aria-label={tx.idioma}
                className="w-full border border-surface-variant rounded-lg px-3 py-2 text-sm text-on-surface-variant bg-white">
                {languages.map(l => (
                  <option key={l.code} value={l.code}>{l.flag} {l.label}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      <main><Outlet /></main>

      {/* Footer */}
      {/* El Home termina en una sección de color a todo el ancho: sin margen arriba
          del footer, para que no quede una franja blanca entre las dos. El espacio
          para la barra inferior del celular va al final del footer (no entre el
          contenido y el footer, donde también dejaba una franja blanca). */}
      <footer className={`bg-deep-ocean w-full pt-16 pb-32 md:pb-16 ${pathname === '/' ? '' : 'mt-12'}`}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 items-center px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto">
          {/* Nav links */}
          <nav className="flex flex-col items-center md:items-start gap-4">
            {!standalone && FOOTER_LINKS.map(({ to, clave }) => {
              const active = pathname === to
              return (
                <Link key={to} to={to}
                  className={`font-label-lg text-label-lg uppercase tracking-wide pb-1 border-b-2 transition-colors ${active ? 'text-white border-hero-yellow' : 'text-sand-beige/80 border-transparent hover:text-white'}`}>
                  {tx[clave]}
                </Link>
              )
            })}
          </nav>

          {/* Tagline central */}
          <div className="flex flex-col items-center text-center">
            <h2 className="font-display-hero uppercase text-white leading-none"
              style={{ fontSize: 'clamp(1.5rem, 3.2vw, 2.25rem)', letterSpacing: '0.01em' }}>
              {tx.lema1}
            </h2>
            <p className="font-script-hero text-hero-sky"
              style={{ fontSize: 'clamp(2rem, 4.5vw, 3rem)', lineHeight: 1, marginTop: '-0.05em' }}>
              {tx.lema2}
            </p>
          </div>

          {/* Logo + redes */}
          <div className="flex flex-col items-center md:items-end gap-5">
            <img src="/logo.png" alt="DreamTours" className="h-24 md:h-28 w-auto object-contain"
              style={{ filter: 'brightness(0) invert(1)' }}
              onError={e => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'block' }} />
            <span style={{ display: 'none', fontFamily: '"Bebas Neue", sans-serif', fontSize: '1.75rem', color: 'white' }}>
              DreamTours
            </span>
            <div className="flex items-center gap-5">
              <a href={config?.instagram_url} target="_blank" rel="noopener noreferrer" aria-label="Instagram"
                className="text-sand-beige/80 hover:text-white transition-colors">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="4" y="4" width="16" height="16" rx="4" />
                  <circle cx="12" cy="12" r="3" />
                  <line x1="16.5" y1="7.5" x2="16.5" y2="7.501" />
                </svg>
              </a>
              <a href={config?.tiktok_url} target="_blank" rel="noopener noreferrer" aria-label="TikTok"
                className="text-sand-beige/80 hover:text-white transition-colors">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 7.917v4.034a9.948 9.948 0 0 1 -5 -1.951v6.5a6.5 6.5 0 1 1 -8 -6.326v4.326a2.5 2.5 0 1 0 4 2v-13.5h4.083a6.005 6.005 0 0 0 4.917 4.917z" />
                </svg>
              </a>
            </div>
          </div>
        </div>
        <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto mt-12 pt-6 border-t border-surface-variant/20">
          <p className="text-sm text-sand-beige/60 text-center">© {new Date().getFullYear()} DreamTours. {tx.pie}</p>
          <p className="text-sm text-center mt-2">
            <Link to="/privacidad" className="text-sand-beige/80 underline underline-offset-2 hover:text-white">{tx.privacidad}</Link>
          </p>
        </div>
      </footer>

      {/* Mobile Bottom Nav */}
      {!standalone && (
        <nav className="fixed bottom-0 w-full z-50 bg-white border-t border-surface-variant/30 md:hidden">
          <div className="flex justify-around items-center h-16 px-2">
            <Link to="/" className="flex flex-col items-center justify-center w-full h-full text-deep-ocean">
              <span aria-hidden="true" className="material-symbols-outlined mb-0.5 text-[22px]" style={{ fontVariationSettings: '"FILL" 1' }}>home</span>
              <span className="text-[11px] font-semibold">{tx.inicio}</span>
            </Link>
            <Link to="/destinos" className="flex flex-col items-center justify-center w-full h-full text-on-surface-variant hover:text-deep-ocean">
              <span aria-hidden="true" className="material-symbols-outlined mb-0.5 text-[22px]">explore</span>
              <span className="text-[11px]">{tx.destinos}</span>
            </Link>
            <Link to="/excursiones" className="flex flex-col items-center justify-center w-full h-full text-on-surface-variant hover:text-deep-ocean">
              <span aria-hidden="true" className="material-symbols-outlined mb-0.5 text-[22px]">directions_boat</span>
              <span className="text-[11px]">{tx.paseos}</span>
            </Link>
            <a href={`https://wa.me/${config?.whatsapp || ''}?text=${encodeURIComponent(tx.waInfo)}`}
              target="_blank" rel="noopener noreferrer"
              className="flex flex-col items-center justify-center w-full h-full text-on-surface-variant hover:text-deep-ocean">
              <span aria-hidden="true" className="material-symbols-outlined mb-0.5 text-[22px]">chat</span>
              <span className="text-[11px]">{tx.contacto}</span>
            </a>
          </div>
        </nav>
      )}

      {!standalone && <SeleccionPaseos />}
    </div>
    </SeleccionPaseosProvider>
  )
}
