// ── Paquetes / Excursiones ─────────────────────────────────────────────────────
export const excursiones = [
  {
    id: '1',
    nombre: 'Paquete Porto de Galinhas Completo',
    descripcion: 'Vuelo + 7 noches en Porto de Galinhas con desayuno incluido. Traslados aeropuerto y excursión a las piscinas naturales.',
    duracion: '7 noches',
    precio: 1850,
    cupos: 12,
    cuposDisponibles: 5,
    imagen: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&q=80',
    categoria: 'paquetes',
    destino: 'Porto de Galinhas',
    fechas: ['2024-09-07', '2024-09-14', '2024-09-21'],
    incluye: ['Vuelo ida y vuelta', 'Hotel 4★ con desayuno', 'Traslados', 'Excursión piscinas naturales', 'Seguro de viaje'],
    dificultad: 'Paquete completo',
    moneda: 'USD',
  },
  {
    id: '2',
    nombre: 'Maragogi & Galés de Maragogi',
    descripcion: 'Paquete completo a las piscinas naturales más famosas del Caribe Brasilero. Aguas cristalinas y arrecifes de coral únicos.',
    duracion: '6 noches',
    precio: 1650,
    cupos: 10,
    cuposDisponibles: 3,
    imagen: 'https://images.unsplash.com/photo-1559494007-9f5847c49d94?w=800&q=80',
    categoria: 'paquetes',
    destino: 'Maragogi',
    fechas: ['2024-09-08', '2024-09-15', '2024-09-22'],
    incluye: ['Vuelo ida y vuelta', 'Pousada frente al mar', 'Traslados', 'Excursión Galés de Maragogi', 'Seguro de viaje'],
    dificultad: 'Paquete completo',
    moneda: 'USD',
  },
  {
    id: '3',
    nombre: 'Maceió & Playas del Sur',
    descripcion: 'Conocé Maceió, la capital de Alagoas. Playas urbanas, piscinas naturales y el famoso Gunga. Paquete con vuelo incluido.',
    duracion: '7 noches',
    precio: 1750,
    cupos: 15,
    cuposDisponibles: 8,
    imagen: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&q=80',
    categoria: 'paquetes',
    destino: 'Maceió',
    fechas: ['2024-09-10', '2024-09-17', '2024-09-24'],
    incluye: ['Vuelo ida y vuelta', 'Hotel en Ponta Verde', 'Traslados', 'City tour', 'Seguro de viaje'],
    dificultad: 'Paquete completo',
    moneda: 'USD',
  },
  {
    id: '4',
    nombre: 'Pipa & Natal Combinado',
    descripcion: 'Lo mejor del Rio Grande do Norte: las dunas de Natal y el encanto hippie de Pipa. Surf, buggy y atardeceres únicos.',
    duracion: '8 noches',
    precio: 1950,
    cupos: 10,
    cuposDisponibles: 6,
    imagen: 'https://images.unsplash.com/photo-1501854140801-50d01698950b?w=800&q=80',
    categoria: 'paquetes',
    destino: 'Pipa',
    fechas: ['2024-09-12', '2024-09-19', '2024-09-26'],
    incluye: ['Vuelo ida y vuelta', 'Hotel en Pipa + Natal', 'Traslados', 'Paseo en buggy', 'Seguro de viaje'],
    dificultad: 'Paquete completo',
    moneda: 'USD',
  },
  {
    id: '5',
    nombre: 'Fernando de Noronha Premium',
    descripcion: 'El paraíso del Atlántico. Buceo, snorkel y avistaje de delfines en el archipiélago más exclusivo de Brasil.',
    duracion: '5 noches',
    precio: 3200,
    cupos: 8,
    cuposDisponibles: 2,
    imagen: 'https://images.unsplash.com/photo-1439066615861-d1af74d74000?w=800&q=80',
    categoria: 'paquetes',
    destino: 'Fernando de Noronha',
    fechas: ['2024-09-14', '2024-09-21', '2024-09-28'],
    incluye: ['Vuelo + conexión', 'Pousada premium', 'Traslados', 'Buceo certificado', 'Taxa de preservación', 'Seguro de viaje'],
    dificultad: 'Exclusivo',
    moneda: 'USD',
  },
  {
    id: '6',
    nombre: 'Excursión Piscinas Naturales Porto de Galinhas',
    descripcion: 'Navegación en jangada hasta las piscinas naturales más famosas de Brasil. Guía local incluido.',
    duracion: '1 día',
    precio: 85,
    cupos: 20,
    cuposDisponibles: 12,
    imagen: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=800&q=80',
    categoria: 'excursiones',
    destino: 'Porto de Galinhas',
    fechas: ['2024-09-07', '2024-09-08', '2024-09-09', '2024-09-10'],
    incluye: ['Jangada', 'Guía local', 'Snorkel'],
    dificultad: 'Baja',
    moneda: 'USD',
  },
  {
    id: '7',
    nombre: 'Buggy por las Dunas de Natal',
    descripcion: 'Recorrido en buggy por las dunas de Genipabu y las playas del norte de Natal. Adrenalina y paisajes únicos.',
    duracion: '1 día',
    precio: 95,
    cupos: 12,
    cuposDisponibles: 8,
    imagen: 'https://images.unsplash.com/photo-1553284965-83fd3e82fa5a?w=800&q=80',
    categoria: 'excursiones',
    destino: 'Natal',
    fechas: ['2024-09-08', '2024-09-10', '2024-09-12', '2024-09-14'],
    incluye: ['Buggy con conductor', 'Guía', 'Almuerzo'],
    dificultad: 'Media',
    moneda: 'USD',
  },
]

// ── Destinos ───────────────────────────────────────────────────────────────────
export const destinos = [
  {
    id: 'porto',
    nombre: 'Porto de Galinhas',
    estado: 'Pernambuco',
    descripcion: 'Famosa por sus piscinas naturales y aguas cristalinas. Una de las mejores playas de Brasil.',
    imagen: '/porto-de-galinhas.jpeg',
    icono: '🐠',
    contenido: {
      intro: 'Porto de Galinhas es la playa más visitada de Pernambuco, en el municipio de Ipojuca, a unos 50 km de Recife. Debe su fama a un arrecife de coral de casi 700 metros que corre paralelo a la costa: cuando baja la marea, el agua que queda atrapada entre la arena y el arrecife forma piscinas naturales de aguas cálidas y transparentes.',
      pullQuote: 'El arrecife hace de pared, la marea baja hace el resto: aparece una piscina que no construyó nadie.',
      datos: [
        { icono: 'directions_car', titulo: 'Cómo llegar', texto: 'A unos 50 km del Aeropuerto de Recife, aproximadamente una hora en auto por la ruta PE-009.' },
        { icono: 'waves', titulo: 'Piscinas naturales', texto: 'Se forman entre la arena y un arrecife de coral de casi 700 metros. Se ven mejor con marea media o baja.' },
        { icono: 'sailing', titulo: 'Cómo se llega', texto: 'En jangada, el bote de vela típico de la zona — no hace falta saber nadar. Ir por tu cuenta nadando requiere buen estado físico.' },
        { icono: 'wb_sunny', titulo: 'Mejor época', texto: 'Todo el año, con un clima caribeño. La temporada de lluvias es en junio y julio.' },
        { icono: 'eco', titulo: 'Cuidá el arrecife', texto: 'Pisar el coral está prohibido: es frágil y muere al contacto. Se recomienda usar calzado de agua por los erizos.' },
        { icono: 'history_edu', titulo: 'Un nombre con historia', texto: 'Viene de la época colonial: tras prohibirse el tráfico de personas esclavizadas, quienes lo seguían haciendo en secreto usaban la frase en código "hay gallinas nuevas en el puerto" para avisar a los compradores.' },
      ],
      fotoSecundaria: {
        titulo: 'La feirinha, de noche',
        texto: 'Cuando cae el sol, la calle principal del pueblo se llena de puestos de artesanías, ropa y comida — el paseo clásico después de un día de playa, con las sombrillas de colores como sello del lugar.',
        imagen: '/porto-feirinha.jpeg',
      },
      epoca: {
        temporadas: [
          { titulo: 'Todo el año', subtitulo: 'La mejor época', texto: 'Porto de Galinhas tiene un clima caribeño: hace calor todo el año, así que cualquier momento es bueno para disfrutar de la playa.' },
          { titulo: 'Junio y julio', subtitulo: 'Temporada de lluvias', texto: 'Las lluvias suelen ser cortas e intercaladas con sol. El mar sigue apto para las piscinas naturales, pero con menos días soleados.' },
        ],
      },
      actividad: {
        titulo: 'Las piscinas naturales',
        texto: 'Son la postal de Porto de Galinhas: el arrecife corta el oleaje y deja un espejo de agua tibia y transparente, con cientos de peces de colores nadando junto a los bañistas. Se llega en jangada —el bote de vela artesanal que manejan los jangadeiros locales—, un paseo de unos 40 minutos que no requiere saber nadar. Antes de bajar, muchos operadores muestran un video breve de concientización ambiental: caminar sobre el coral está prohibido porque lo daña, así que conviene entrar con cuidado y, si es posible, con calzado de agua.',
        checklist: [
          'Agua cálida todo el año, alrededor de 29°.',
          'No hace falta saber nadar: la jangada te lleva y te trae.',
          'Cientos de peces de arrecife nadando junto a vos.',
        ],
        imagen: '/porto-piscinas-peces.jpeg',
      },
      banner: {
        texto: 'Porto de Galinhas fue elegida varias veces "Mejor Playa de Brasil" por los lectores de la revista Viagem & Turismo — y las jangadas de colores frente a la orilla son parte de por qué.',
        imagen: '/porto-praia-principal.jpeg',
      },
      // Videos de la agencia (se muestran debajo de la foto de las piscinas).
      videos: [
        { titulo: 'Las piscinas naturales', video: '/porto-piscinas-video.mp4' },
        { titulo: 'Porto de Galinhas desde el aire', video: '/porto-paramotor-video.mp4' },
        { titulo: 'Desayuno con vista en Porto', video: '/porto-desayuno-video.mp4' },
      ],
      // Fotos sueltas del destino, además de las de cada sección — pensada
      // para ir sumando más con el tiempo (no hay límite de cantidad).
      galeria: [
        { imagen: '/porto-galeria-1.jpeg', alt: 'Botes sobre el arrecife en Porto de Galinhas' },
        { imagen: '/porto-arrecife.jpeg', alt: 'Piscina natural entre el arrecife en Porto de Galinhas' },
        { imagen: '/porto-jangadeiro.jpeg', alt: 'Jangadeiro con su bote en el agua transparente' },
        { imagen: '/porto-agua-calma.jpeg', alt: 'Agua calma y transparente en Porto de Galinhas' },
        { imagen: '/porto-piscinas.jpeg', alt: 'Piscinas naturales de Porto de Galinhas' },
      ],
      cierre: [
        { icono: 'directions_car', titulo: 'Cómo moverse', texto: 'Además de las jangadas a las piscinas, los paseos en buggy son un clásico para conocer la costa: en una misma salida se puede recorrer Maracaípe, Cupe, Muro Alto y las piscinas naturales.' },
        { icono: 'beach_access', titulo: 'Un destino accesible', texto: 'A diferencia de otros destinos del nordeste, Porto de Galinhas no tiene cupos ni tasas de ingreso: se llega en auto desde Recife el mismo día, y hay alojamiento para todos los presupuestos.' },
      ],
      cierreTexto: 'Entre el arrecife, la arena y la feirinha de la noche, Porto de Galinhas tiene el ritmo perfecto para desconectar sin complicaciones de logística.',
      playasDestacadas: [
        { nombre: 'Praia de Porto de Galinhas', imagen: '/porto-galeria-2.jpeg', texto: 'El corazón del pueblo: acá arrancan los paseos en jangada hacia las piscinas naturales, con la arena llena de sombrillas de colores. Es la base ideal para el resto de los paseos.' },
        { nombre: 'Muro Alto', imagen: '/porto-muroalto.jpeg', texto: 'Su piscina natural, protegida por un arrecife a unos 150 metros de la costa, está entre las más grandes de Latinoamérica (más de 2 km). Aguas calmas y tibias, ideales para ir con chicos.' },
        { nombre: 'Praia dos Carneiros', imagen: '/porto-carneiros.jpeg', texto: 'Ya en el municipio vecino de Tamandaré, con aguas tranquilas protegidas por arrecifes y una pequeña capilla blanca frente al mar como postal. Se visita en una excursión de un día, combinando playa, río y manglar.' },
      ],
      playasMas: [
        { nombre: 'Cupe', texto: 'Con olas más fuertes que el resto de la zona, es una de las playas preferidas por los surfistas. Pontal do Cupe, un sector más resguardado, también tiene sus propias piscinas naturales en marea baja.' },
        { nombre: 'Maracaípe', texto: 'La más agreste y menos concurrida del circuito, con el oleaje más fuerte — el mejor lugar para surfear cerca de Porto de Galinhas.' },
      ],
    },
  },
  {
    id: 'maragogi',
    nombre: 'Maragogi',
    estado: 'Alagoas',
    descripcion: 'El "Caribe Brasilero". Arrecifes de coral y piscinas naturales de aguas turquesas.',
    imagen: '/Maragogi.jpeg',
    icono: '🪸',
    // Texto de Flor ("Maragogi desde nuestros ojos", nov-2026), armado con las
    // mismas secciones que Noronha.
    contenido: {
      bajada: 'Todo lo que tenés que saber de Maragogi, contado por quienes lo recorremos cada semana: sus playas, sus piscinas naturales y cómo combinarlo con Porto de Galinhas.',
      intro: 'Maragogi está en el estado de Alagoas, al sur de Pernambuco. Es un destino estratégico para combinar: en un mismo viaje conocés dos paraísos, los dos que forman el famoso "Caribe brasilero". Y al igual que en Porto, en Maragogi vas a encontrar varias playas a lo largo del litoral, cada una con su encanto.',
      pullQuote: 'Un Caribe sin olas: el mar es calmo, como el Caribe mismo.',
      datos: [
        { icono: 'directions_car', titulo: 'Desde Porto de Galinhas', texto: 'Entre 1 h 45 min y 2 horas en auto, según el tránsito.' },
        { icono: 'flight_land', titulo: 'Cómo llegar', texto: 'Volando al aeropuerto de Recife o al de Maceió. Si llegás por Recife, Porto de Galinhas te queda literalmente de paso en el camino a Maragogi.' },
        { icono: 'waves', titulo: 'El mar', texto: 'Verde turquesa y sin olas. Igual que en Porto, el agua se mantiene cálida todo el año.' },
        { icono: 'wb_sunny', titulo: 'Mejor época', texto: 'Todo el año, con un clima caribeño. La temporada de lluvias es en junio y julio, pero siempre con días a disposición para disfrutar de la playa.' },
      ],
      fotoSecundaria: {
        titulo: 'Las playas del norte',
        texto: 'Son cuatro: Peroba, Ponta do Mangue, Antunes y Barra Grande. A lo largo de estas playas están los principales hospedajes de Maragogi, y son ideales para recorrer a pie, caminando por la orilla y visitando las piscinas naturales que tiene cada una. Barra Grande es la que tiene más barracas y restaurantes: ahí está el famoso Camino de Moisés, y de ahí salen los catamaranes y las lanchas hacia las piscinas naturales.',
        video: '/maragogi-drone-video.mp4',
      },
      actividad: {
        titulo: 'Las piscinas naturales en catamarán',
        texto: 'En nuestro paseo a Maragogi tenemos punto de apoyo en uno de los paradores frente al mar en Barra Grande. Nuestro catamarán nos busca en la puerta del restaurante: un embarque privado que nos lleva a recorrer lo más lindo que el mar de Maragogi tiene para mostrarnos.',
        checklist: [
          'Una piscina natural a kilómetros mar adentro, con el agua hasta la cintura.',
          'Ideal para viajar en familia y con niños.',
          'Un contacto cercano y respetuoso con los pececitos.',
        ],
        niveles: 'Es algo distinto a nuestro día a día, que te recuerda lo lindo que es ese otro mundo marino.',
        video: '/maragogi-piscinas-video.mp4',
      },
      secciones: [
        {
          titulo: 'El Camino de Moisés',
          imagen: '/maragogi-camino-moises.jpeg',
          bloques: [
            { p: 'Otro imperdible es el Camino de Moisés, un fenómeno natural famoso por "dividir las aguas" con una línea extensa de arena. Este banco de arena puede alcanzar entre 2 y 3 km de extensión cuando la marea está muy baja.' },
            { dato: { titulo: 'Las mejores condiciones', texto: 'mareas de 0,0 a 0,2 metros, cuando el camino queda más descubierto.' } },
            { p: 'Por eso repetimos la importancia de revisar la tabla de mareas y entender el horario de cada día antes de ir. Como anfitriones, siempre te orientamos sobre el mejor momento.' },
          ],
        },
        {
          titulo: 'Paseo de buggy Ponta a Ponta',
          subtitulo: 'Donde empieza la magia',
          video: '/maragogi-playa-video.mp4',
          bloques: [
            { p: 'Además de las playas del norte, estando en Alagoas podés conocer muchas más. Para eso está el famoso paseo de buggy, con opciones de 4, 6 u 8 horas, que recorre todas las playas del norte y también las del sur, pasando por Japaratinga.' },
            { p: 'Ahí empieza la verdadera magia de Maragogi. Vas a pasar por playas desiertas, sin hospedajes ni restaurantes, y por otras que sí los tienen. Vas a descubrir playas poco exploradas, transparentes y sin gente, para estar cara a cara con la naturaleza.' },
            { subtitulo: 'Recorrido Ponta a Ponta (norte + sur)' },
            { pasos: [
              { texto: 'Burgalhau' },
              { texto: 'Barra Grande' },
              { texto: 'Antunes' },
              { texto: 'Xaréu' },
              { texto: 'São Bento' },
              { texto: 'Praia do Salgado' },
              { texto: 'Orla y centro de Japaratinga' },
              { texto: 'Praia de Bitigui' },
              { texto: 'Praia da Barreira do Boqueirão' },
            ] },
            { dato: { titulo: 'Nuestra recomendación', texto: 'si te hospedás en Maragogi, reservá al menos un día para este paseo.' } },
          ],
        },
      ],
      banner: {
        texto: 'El recorrido también pasa por miradores donde se ve el mar desde lo alto: parece un cuadro, con las piscinas y los corales reflejados en el agua.',
        imagen: '/maragogi-mirador.jpeg',
      },
      galeria: [
        { imagen: '/maragogi-corazon.jpeg', alt: 'Mirador con un corazón de piedra frente al mar de Maragogi' },
        { imagen: '/maragogi-mirador.jpeg', alt: 'El mar turquesa de Maragogi visto desde un mirador' },
        { imagen: '/maragogi-camino-moises.jpeg', alt: 'El Camino de Moisés con la marea baja, Maragogi' },
      ],
      cierre: [
        { icono: 'cottage', titulo: 'Dónde hospedarse', texto: 'En Maragogi hay variedad: hoteles y resorts frente al mar, posadas con desayuno, y casas, chalés o bungalós. Nuestra recomendación es optar por una posada o un hotel frente al mar: son estructuras cómodas que te permiten disfrutar del lugar y de las playas sin preocuparte por ir al súper a comprar comida. En Porto, en cambio, hay más opciones de departamentos y casas, que te dan la autonomía de cocinar y comprar de todo, además de resorts y complejos.', whatsappMensaje: 'Hola! Quiero cotizar hospedaje en Maragogi', boton: 'Cotizá tu hospedaje' },
        { icono: 'route', titulo: 'Nuestro consejo: combiná Maragogi con Porto', texto: 'Maragogi tiene playas increíbles y un centro muy pintoresco, pero no tan estructurado como el de Porto. Los dos destinos son familiares y se disfrutan más de día, pero Porto ofrece más restaurantes, más variedad de estructura y una ubicación más accesible; en Maragogi, las playas quedan un poco más alejadas del centro. Si viajás 7 días, te recomendamos 3 en Maragogi y 4 en Porto, o al revés: es una combinación súper viable y la recomendamos siempre.', whatsappMensaje: 'Hola! Quiero armar un viaje a Maragogi y Porto de Galinhas', boton: 'Armá tu viaje' },
      ],
      cierreTexto: '¿Querés conocer los dos paraísos del Caribe brasilero en un mismo viaje? Escribinos y lo armamos juntos.',
    },
  },
  {
    id: 'maceio',
    nombre: 'Maceió',
    estado: 'Alagoas',
    descripcion: 'Capital de Alagoas. Playas urbanas, cocoteros y las famosas piscinas naturales de Pajuçara.',
    imagen: '/Maceio.jpeg',
    icono: '🌴',
    // Por ahora solo la mejor época (pedido de Abril, 2026-11-30); falta el resto del contenido.
    contenido: {
      epoca: {
        temporadas: [
          { titulo: 'Todo el año', subtitulo: 'La mejor época', texto: 'Maceió tiene un clima caribeño: hace calor todo el año, así que cualquier momento es bueno para disfrutar de la playa.' },
          { titulo: 'Junio y julio', subtitulo: 'Temporada de lluvias', texto: 'Son los meses en los que más llueve.' },
        ],
      },
    },
  },
  {
    id: 'pipa',
    nombre: 'Pipa',
    estado: 'Rio Grande do Norte',
    descripcion: 'Pueblo bohemio con acantilados, delfines y el mejor surf del nordeste.',
    imagen: '/Pipa.jpeg',
    icono: '🏄',
    // Texto de Flor ("Pipa desde nuestros ojos", nov-2026), armado con las
    // mismas secciones que Noronha.
    contenido: {
      bajada: 'Un destino exótico, puro y aventurero: así vivimos Pipa como anfitriones, y así te lo contamos para que lo disfrutes como se merece.',
      intro: 'Pipa es un destino increíble. Acá hay playas donde podés nadar con delfines a pocos metros, morros y falesias con vistas impresionantes desde lo alto, y algunos de los atardeceres más naranjas y coloridos que vas a ver.',
      pullQuote: 'Dicen que en Rio Grande do Norte hay un sol para cada habitante. Y algo de eso hay.',
      datos: [
        { icono: 'location_on', titulo: 'Dónde queda', texto: 'En el estado de Rio Grande do Norte, en el nordeste de Brasil.' },
        { icono: 'flight_land', titulo: 'Desde Natal', texto: 'Unas 2 horas en auto desde el aeropuerto de Natal.' },
        { icono: 'directions_car', titulo: 'Desde Recife', texto: 'Un poco más: casi 3 horas y media desde el aeropuerto de Recife.' },
        { icono: 'wb_sunny', titulo: 'Mejor época', texto: 'Todo el año, con un clima caribeño. La temporada de lluvias es en junio y julio. Eso sí, es un poco más caluroso que Porto.' },
      ],
      fotoSecundaria: {
        titulo: 'Pipa de día y de noche',
        texto: 'A diferencia de Porto y Maragogi, Pipa se vive de día y también de noche. Hay fiestas, bares abiertos hasta tarde y boliches con música latina y electrónica, en un ambiente con mucho turismo internacional. Como anfitriones, queremos pasarte todo lo que sabemos para que lo vivas tal cual lo merece: Pipa es exótico, puro y muy aventurero.',
        video: '/pipa-atardecer-video.mp4',
      },
      actividad: {
        titulo: 'Llegar a la playa: parte de la aventura',
        texto: 'En Porto y Maragogi todo es llano: caminás en línea recta y llegás a la playa. En Pipa es distinto. Para llegar a las playas hay que caminar y bajar por laderas, acantilados y morros. Y esa es la mejor parte: el mismo camino te regala vistas increíbles del mar desde lo alto mientras vas bajando. Lo que a algunos les cuesta es la vuelta, porque hay que hacer el mismo recorrido, pero subiendo.',
        niveles: '¿Para quién es Pipa? Para quienes buscan un destino diferente, la aventura no es un obstáculo. Eso sí, en general no es el destino ideal para viajar con niños pequeños si no están acostumbrados a ese ritmo.',
        imagen: '/pipa-mirador.jpeg',
      },
      secciones: [
        {
          titulo: 'El centro de Pipa',
          imagen: '/pipa-centro.jpeg',
          bloques: [
            { p: 'El centro es uno de los grandes atractivos de Pipa: un pueblito costero con ambiente bohemio, calles coloridas, tiendas, artesanías, cafeterías y una gran variedad de restaurantes.' },
            { p: 'El movimiento se concentra en la Avenida Baía dos Golfinhos, la calle principal: de día es ideal para pasear y recorrer comercios, y de noche se llena de bares, música y mucha vida. Muy cerca están la Rua da Grécia, con sus fachadas blancas y detalles azules inspirados en Grecia, y la Rua do Céu, con sus adoquines de colores, perfecta para sacar fotos.' },
            { p: 'Alojarte cerca del centro te permite disfrutar de las playas durante el día y salir a pasear o cenar a la noche caminando, sin depender del auto.' },
          ],
        },
      ],
      banner: {
        texto: 'Pipa es pequeño y, al mismo tiempo, inmenso. Lo importante es saber cómo llegar a cada una de sus playas principales.',
        imagen: '/pipa-falesias.jpeg',
      },
      playasTitulo: 'Las playas de Pipa y cómo llegar a cada una',
      playasDestacadas: [
        {
          nombre: 'Baía dos Golfinhos',
          subtitulo: 'Delfines en libertad',
          imagen: '/pipa-delfines.jpeg',
          bloques: [
            { p: 'Es una de las playas más especiales de Pipa: una bahía rodeada de enormes falesias, vegetación tropical y un mar que suele estar tranquilo en sus sectores más protegidos.' },
            { p: 'Lo más increíble es que podés ver delfines nadando libremente muy cerca de la costa, incluso desde la arena. No es un espectáculo organizado: ellos visitan la bahía de forma natural. Por eso es importante no perseguirlos, tocarlos ni alimentarlos.' },
            { p: 'El ambiente es natural y sencillo, con algunas barracas, pero sin la estructura de grandes paradores.' },
            { subtitulo: '¿Cómo llegar?' },
            { p: 'No tiene acceso desde la calle ni escaleras propias: se llega caminando por la arena con la marea baja. Hay dos caminos:' },
            { pasos: [
              { titulo: 'Desde Praia do Centro (el más sencillo)', texto: 'bajás a la playa principal y caminás hacia la izquierda, mirando al mar. En unos 10 a 15 minutos llegás, si la marea lo permite.' },
              { titulo: 'Desde Praia do Madeiro (para combinar las dos playas)', texto: 'bajás las escaleras de Madeiro y caminás por la costa hasta la bahía. Es hermoso para conocer ambas en una misma salida, pero también depende de la marea baja.' },
            ] },
            { dato: { titulo: 'La marea es fundamental', texto: 'acá no alcanza con llegar a cualquier hora: cuando sube la marea, el agua puede cubrir el paso entre las playas y dejarte sin salida segura por la arena. Nuestra recomendación es llegar antes de la bajamar y empezar a volver con tiempo, sin esperar a que el agua cierre el camino.' } },
          ],
        },
        {
          nombre: 'Praia do Madeiro',
          subtitulo: 'Selva, arena blanca y delfines',
          bloques: [
            { p: 'A Madeiro no se llega en vehículo hasta la arena, porque la playa está debajo de las falesias. Tenés tres formas de llegar:' },
            { pasos: [
              { titulo: 'En auto o taxi', texto: 'desde el centro de Pipa hasta la entrada de la playa. Hay estacionamientos cerca del acceso y, desde ahí, se baja por una escalinata bastante larga.' },
              { titulo: 'En van local', texto: 'une el centro de Pipa con Tibau do Sul y te deja cerca de la entrada a Madeiro.' },
              { titulo: 'Caminando por la playa', texto: 'desde Baía dos Golfinhos o Cacimbinhas, solo cuando la marea está lo suficientemente baja.' },
            ] },
            { dato: { titulo: 'Nuestra recomendación', texto: 'ir en auto o taxi y bajar por las escaleras. La escalinata principal tiene unos 160 escalones, con algunos puntos para frenar a mirar la playa. La bajada suele ser sencilla, pero la subida puede cansar, sobre todo a personas mayores o con movilidad reducida.' } },
            { p: 'Lo más lindo es cómo las escaleras atraviesan la vegetación de los acantilados: a medida que bajás, el mar empieza a aparecer entre los árboles.' },
            { p: 'Una vez abajo, hay paradores, restaurantes y alquiler de tablas de surf y kayaks. Es normal cruzarse con delfines y tortugas. Y desde adentro del mar, Madeiro regala su mejor vista: el agua, la arena blanca y una falesia cubierta de selva. Te recuerda que estás en un país verdaderamente tropical.' },
          ],
        },
        {
          nombre: 'Praia do Amor',
          subtitulo: 'La playa con forma de corazón',
          bloques: [
            { p: 'Es una de las playas más fotogénicas de Pipa. Vista desde lo alto de los acantilados, su costa dibuja algo parecido a un corazón, y de ahí viene su nombre.' },
            { subtitulo: '¿Cómo llegar?' },
            { p: 'Está muy cerca del centro y tiene dos accesos:' },
            { pasos: [
              { titulo: 'Por las escaleras de los acantilados', texto: 'caminás desde el centro por la Avenida Baía dos Golfinhos hasta la Rua Praia do Amor, donde una escalinata baja directo a la arena. La bajada es preciosa, con vista al mar y a las falesias; la subida pide algo de esfuerzo.' },
              { titulo: 'Caminando desde Praia do Centro', texto: 'con marea baja, caminás por la arena hacia la derecha, mirando al mar. Son unos 5 a 10 minutos desde el extremo sur de Praia do Centro. Con marea alta, el paso puede quedar bloqueado.' },
            ] },
            { subtitulo: '¿Cómo es la playa?' },
            { lista: [
              'Mar con olas: es uno de los principales lugares para surfear en Pipa, sin el mar tan calmo de otras playas de la región.',
              'Piscinas naturales: con la marea baja, entre las rocas cerca del Chapadão, se forman pequeñas piscinas para disfrutar con precaución.',
              'Paradores: hay restaurantes, sombrillas, reposeras y servicios de playa.',
            ] },
          ],
        },
        {
          nombre: 'Chapadão',
          subtitulo: 'El mirador de Pipa',
          bloques: [
            { p: 'El Chapadão es un enorme mirador natural sobre los acantilados, desde donde se ve toda la costa de Praia do Amor. Es uno de los mejores lugares de Pipa para sacar fotos y contemplar el paisaje.' },
            { dato: { titulo: 'Nuestro dato', texto: 'si te toca luna llena durante tu viaje, andá a verla salir del mar desde ahí.' } },
          ],
        },
      ],
      galeria: [
        { imagen: '/pipa-atardecer.jpeg', alt: 'Atardecer entre palmeras en Pipa' },
        { imagen: '/pipa-falesias.jpeg', alt: 'Playa al pie de las falesias de Pipa' },
        { imagen: '/pipa-delfines.jpeg', alt: 'Delfines frente a las falesias de Pipa' },
        { imagen: '/pipa-mirador.jpeg', alt: 'Vista desde lo alto de las falesias de Pipa' },
        { imagen: '/pipa-centro.jpeg', alt: 'Calle del centro de Pipa de noche' },
      ],
      cierre: [
        { icono: 'cottage', titulo: 'Dónde hospedarse', texto: 'En Pipa vas a encontrar pocos hospedajes con salida directa al mar, porque su geografía casi no permite construir frente a la playa. Algunos hay, pero lo que más se ve son posadas construidas en lo alto del morro, con vistas al mar. Lo más común son las posadas céntricas, cerca de las bajadas a la playa. Y eso es un punto a favor: el centro de Pipa está muy cerca del mar y todo queda a pocos pasos.', whatsappMensaje: 'Hola! Quiero cotizar hospedaje en Pipa', boton: 'Cotizá tu hospedaje' },
        { icono: 'route', titulo: '¿Se puede combinar con Porto de Galinhas?', texto: 'Sí, y es una combinación hermosa: la calma y las piscinas naturales de Porto, con la aventura, las falesias y la noche de Pipa. Como la distancia entre los dos destinos es más larga, te recomendamos sumar más días al viaje para disfrutar cada lugar sin apuro. Y no te preocupes por cómo moverte: nosotros nos encargamos del traslado entre Porto y Pipa.', whatsappMensaje: 'Hola! Quiero armar un viaje a Pipa y Porto de Galinhas', boton: 'Armá tu viaje' },
      ],
      cierreTexto: '¿Querés vivir Pipa como se merece? Escribinos y armamos juntos tu viaje.',
    },
  },
  {
    id: 'noronha',
    nombre: 'Fernando de Noronha',
    estado: 'Pernambuco',
    descripcion: 'Archipiélago protegido. El mejor buceo y snorkel de Brasil, con delfines y tortugas.',
    imagen: '/fernando-de-noronha.jpeg',
    icono: '',
    // Contenido editorial extra para la ficha de destino (/destinos/:id) — es
    // opcional: si un destino no tiene `contenido`, esas secciones no se
    // muestran (ver DestinoDetalle.jsx). Se arma acá porque hoy no hay un
    // modelo en Supabase para esto; cuando haya contenido real para más
    // destinos, agregar el mismo objeto siguiendo esta forma.
    contenido: {
      intro: 'Fernando de Noronha es un archipiélago volcánico frente a la costa de Pernambuco, declarado Patrimonio Natural de la Humanidad por la UNESCO. Se llega en poco más de una hora de vuelo desde Recife o Natal, pero ahí el ritmo cambia por completo: la isla limita la cantidad de visitantes por día, así que sus playas y arrecifes se mantienen casi intactos.',
      pullQuote: 'En Noronha no somos visitantes: somos invitados de la naturaleza.',
      datos: [
        { icono: 'flight_takeoff', titulo: 'Cómo llegar', texto: 'No hay vuelos directos: se llega con una conexión interna dentro de Brasil, vía Recife o Natal, hasta la isla.' },
        { icono: 'eco', titulo: 'Tasa de preservación (TPA)', texto: 'Se paga por día de estadía, online o al llegar al aeropuerto, y financia la conservación de la isla.' },
        { icono: 'park', titulo: 'Parque Nacional Marinho', texto: 'Un pase aparte —con código QR— habilita el ingreso a playas y zonas protegidas, como Baía do Sancho.' },
        { icono: 'wb_sunny', titulo: 'Mejor época', texto: 'Jun-nov: mar calmo y máxima transparencia, ideal para buceo. Nov-may: llegan las olas grandes y el surf.' },
        { icono: 'payments', titulo: '¿Es un destino caro?', texto: 'Sí, y vale saberlo antes de viajar: es una isla aislada, casi todo llega en barco o avión, y eso encarece la estadía.' },
        { icono: 'confirmation_number', titulo: 'Acceso limitado', texto: 'La isla controla la cantidad de turistas y de vuelos diarios, así que conviene reservar con anticipación.' },
      ],
      // Sección propia de "¿Noronha es caro?" (además de la tarjeta corta en
      // `datos`) con el detalle completo de por qué cuesta más, tal como
      // estaba en el material de referencia.
      caro: {
        intro: 'Noronha no es un destino económico, y es importante saberlo antes de viajar. Pero también vale cada centavo: no es un lugar como cualquier otro.',
        porQue: 'Es una isla aislada, de acceso controlado, y casi todo lo que se consume llega en barco o avión. Eso encarece productos, servicios y toda la logística —la misma razón por la que este paraíso está tan bien conservado. A eso se suman la tasa ambiental obligatoria (por día de estadía) y el pase del Parque Nacional, necesario para varias de las playas más famosas.',
        cierre: 'Entender esto desde el principio ayuda a viajar con expectativas realistas y a valorar aún más la experiencia que ofrece la isla.',
        video: '/noronha-caro-video.mp4',
      },
      // Sección propia de "Ingreso y tasas" (además de las tarjetas cortas en
      // `datos`) con el detalle de cómo se paga cada una, tal como estaba en
      // el material de referencia. El botón lleva al portal oficial de venta
      // de entradas del Parque Nacional Marinho (ICMBio).
      tasas: {
        items: [
          { titulo: '1) TPA — Tasa de preservación ambiental diaria', texto: 'Es obligatoria para todos los visitantes y se paga por día de permanencia en la isla. Se puede pagar online, a través del sitio oficial del gobierno del archipiélago, o directamente en el aeropuerto al ingresar.' },
          { titulo: '2) Ingreso al Parque Nacional Marinho (tasa ICMBio)', texto: 'Esta entrada es necesaria para visitar playas, senderos y zonas protegidas dentro del Parque Nacional Marinho. Se compra online y se recibe un código QR para presentar durante las visitas.' },
        ],
        boton: { texto: 'Ver ingreso y tasa', url: 'https://tickets.parnanoronha.com.br/' },
      },
      // Foto de apoyo para "Cómo llegar" — vista desde el avión al aterrizar.
      fotoSecundaria: {
        titulo: 'Llegando a Noronha',
        texto: 'Llegar ya es parte de la experiencia: en la aproximación final, la vista desde la ventanilla muestra el Morro Dois Irmãos y las primeras playas de la isla.',
        imagen: '/noronha-vuelo.jpeg',
      },
      // Sección propia de "mejor época" (además de la tarjeta corta en `datos`)
      // con las dos temporadas contrastadas, tal como la pregunta se
      // presentaba en el material de referencia.
      epoca: {
        temporadas: [
          { titulo: 'Junio a noviembre', subtitulo: 'La época que recomendamos', texto: 'El mar está más calmo y alcanza una transparencia impresionante, el escenario perfecto para el buceo, el snorkel y para contemplar la naturaleza de la isla sin el oleaje de fondo.' },
          { titulo: 'Noviembre a mayo', subtitulo: 'Temporada de olas y surf', texto: 'El mar cambia de comportamiento y llegan olas grandes, con campeonatos que atraen a surfistas de distintas partes del mundo. No es la época ideal si tu prioridad es el mar tranquilo y cristalino que caracteriza a Noronha.' },
        ],
      },
      actividad: {
        titulo: 'Un paraíso para el buceo',
        texto: 'Noronha es reconocida mundialmente como uno de los mejores destinos de buceo del planeta. Bajo el agua conviven tortugas gigantes, rayas, cardúmenes de colores, morenas, langostas, barracudas, tiburones (lija, limón, nodriza) y delfines, además de naufragios convertidos en arrecifes artificiales, cavernas, túneles y otras formaciones rocosas submarinas. Y no hace falta ser un buzo experimentado: las agencias de la isla acompañan cada paso para que, aunque sea tu primera vez, la experiencia sea segura, guiada e inolvidable.',
        checklist: [
          'Visibilidad inigualable: hasta 50 metros de claridad en algunos puntos.',
          'Aguas cálidas todo el año: no se necesita traje de neopreno.',
          'Biodiversidad impresionante: vida marina exótica y abundante.',
        ],
        niveles: 'Hay opciones para todos los niveles: bautismo de buceo para quienes nunca lo hicieron (con instructor desde el primer minuto, en puntos seguros y poco profundos), inmersiones recreativas para buzos certificados, y salidas técnicas y avanzadas para quienes buscan más profundidad, como el naufragio de la Corveta Ipiranga, a 62 metros. Y si no te animás con el cilindro, algunos de los mejores puntos de snorkel del mundo muestran casi la misma vida marina desde la superficie.',
        imagen: '/noronha-buceo.jpeg',
      },
      banner: {
        texto: 'Nadar cerca de delfines rotadores es una de las experiencias más buscadas de la isla: llegan en manada todas las mañanas a descansar en la Baía dos Golfinhos.',
        imagen: '/noronha-delfines.jpeg',
      },
      // Fotos sueltas de la isla, además de las de cada sección — pensada para
      // ir sumando más con el tiempo (no hay límite de cantidad).
      galeria: [
        { imagen: '/noronha-real-sancho.jpeg', alt: 'Baía do Sancho, Fernando de Noronha' },
        { imagen: '/noronha-real-flor-1.jpeg', alt: 'Atardecer junto al Morro Dois Irmãos, Fernando de Noronha' },
        { imagen: '/noronha-real-fn.jpeg', alt: 'Vista elevada de una playa en Fernando de Noronha' },
        { imagen: '/noronha-real-buda.jpeg', alt: 'El Morro do Pico visto desde la playa, Fernando de Noronha' },
        { imagen: '/noronha-real-buraco.jpeg', alt: 'Piscina natural en las rocas de Fernando de Noronha' },
        { imagen: '/noronha-real-flor-2.jpeg', alt: 'Vista de la costa de Fernando de Noronha' },
      ],
      // Videos de la agencia — array para poder sumar varios (bautismo de
      // buceo, drone de las playas, testimonios, etc.). Mientras esté vacío
      // no se muestra nada (ver DestinoDetalle.jsx).
      videos: [
        { titulo: 'Buceando en Noronha', video: '/noronha-buceo-video-1.mp4' },
        { titulo: 'Buceando en Noronha', video: '/noronha-buceo-video-2.mp4' },
        { titulo: 'Buceando en Noronha', video: '/noronha-buceo-video-3.mp4' },
      ],
      cierre: [
        { icono: 'cottage', titulo: 'Dónde te alojás', texto: 'A diferencia de otros destinos del nordeste, en Noronha no hay grandes resorts frente al mar: la isla prioriza la conservación por sobre el desarrollo hotelero. La mayoría son posadas familiares, armadas a partir de casas adaptadas, desde opciones boutique más exclusivas hasta alternativas intermedias cerca del centro (ideal para salir de noche) y otras más simples y tranquilas. Llegar a algunas playas implica una caminata corta, y eso también forma parte de la experiencia.', whatsappMensaje: 'Hola! Quiero cotizar hospedaje en Fernando de Noronha', boton: 'Cotizá tu hospedaje' },
        { icono: 'event_available', titulo: 'Un destino que pide planificación', texto: 'Noronha no es un destino masivo: tiene cupos de visitantes limitados, pocos vuelos por día y trámites propios (tasa ambiental, pase del parque). Llegar desde fuera de Brasil implica al menos dos vuelos internos —por ejemplo, con conexión en São Paulo o Recife—, así que conviene armar bien el itinerario y reservar con tiempo.' },
      ],
      cierreTexto: 'Entender todo esto antes de viajar no es un detalle menor: es lo que convierte a Noronha en mucho más que un destino de playa — una experiencia transformadora.',
      playasDestacadas: [
        { nombre: 'Baía do Sancho', imagen: '/noronha-sancho.jpeg', texto: 'Elegida 7 veces como la mejor playa del mundo. El verde esmeralda de los acantilados se mezcla con el azul turquesa del mar y la arena dorada — un paisaje que cuesta creer que sea real. Se llega bajando escaleras talladas en la roca o en paseos en barco, y forma parte del Parque Nacional Marinho: para visitarla hace falta el pase del parque.' },
        { nombre: 'Praia da Conceição', imagen: '/noronha-conceicao.jpeg', texto: 'A pocos minutos del centro, con el Morro do Pico —la formación rocosa más alta de la isla— dominando el paisaje de fondo. Uno de los mejores lugares de Noronha para ver el atardecer, con piscinas naturales cuando baja la marea (el acceso a pie solo es posible con marea baja).' },
        { nombre: 'Cacimba do Padre', imagen: '/noronha-cacimba.jpeg', texto: 'Con el Morro Dois Irmãos —símbolo absoluto de Noronha— como telón de fondo, es el paraíso de los surfistas: entre diciembre y marzo llegan olas grandes que atraen tablistas de todo el mundo. El resto del año el mar se calma y es ideal para nadar o simplemente caminar por la orilla. Sus atardeceres, con el cielo pintado de naranjas, rosas y violetas detrás de los morros, están entre los más lindos de la isla.' },
        { nombre: 'Praia do Cachorro', imagen: '/noronha-cachorro.jpeg', texto: 'La más cercana al centro histórico — para muchos viajeros, el primer contacto con el mar de Noronha. Su nombre viene de una antigua fuente de piedra con forma de cabeza de perro. Tiene piscinas naturales entre las rocas cuando baja la marea, la más famosa la del Buraco do Galego: un rincón escondido de agua tan clara que se ve cada detalle del fondo.' },
      ],
      playasMas: [
        { nombre: 'Praia do Meio', texto: 'Entre Praia do Cachorro y Praia da Conceição, es la más pequeña y tranquila de ese tramo de costa: rodeada de formaciones rocosas, con aire de playa escondida para quienes buscan calma lejos del movimiento.' },
        { nombre: 'Praia do Porto', texto: 'Uno de los puntos de buceo y snorkel más buscados de la isla: un acuario natural a cielo abierto donde es común cruzarse con tortugas, rayas y hasta algún tiburón. Ahí descansan los restos del Navío Elefante, un naufragio convertido en arrecife, y también es el punto de partida de la mayoría de los paseos en barco.' },
      ],
    },
  },
]

// ── Clientes ───────────────────────────────────────────────────────────────────
export const clientes = [
  {
    id: 'c1',
    nombre: 'Laura Pérez',
    email: 'laura.perez@gmail.com',
    whatsapp: '1145678901',
    origen: 'Instagram',
    estado: 'activo',
    reservas: 2,
    ultimaActividad: '2024-07-28',
    notas: 'Viaja en pareja. Le interesa Fernando de Noronha.',
  },
  {
    id: 'c2',
    nombre: 'Marcos Rodríguez',
    email: 'marcos.r@hotmail.com',
    whatsapp: '1167890123',
    origen: 'Web',
    estado: 'activo',
    reservas: 1,
    ultimaActividad: '2024-07-30',
    notas: 'Familia con 2 chicos. Prefiere Porto de Galinhas.',
  },
  {
    id: 'c3',
    nombre: 'Valentina Suárez',
    email: 'valen.suarez@gmail.com',
    whatsapp: '1189012345',
    origen: 'Referido',
    estado: 'vip',
    reservas: 5,
    ultimaActividad: '2024-07-25',
    notas: 'Cliente frecuente. Ya viajó a Maragogi y Porto.',
  },
  {
    id: 'c4',
    nombre: 'Diego Morales',
    email: 'diegom@empresa.com',
    whatsapp: '1134567890',
    origen: 'WhatsApp',
    estado: 'inactivo',
    reservas: 0,
    ultimaActividad: '2024-06-10',
    notas: 'Consultó por grupos corporativos. Sin avance.',
  },
]

// ── Leads ──────────────────────────────────────────────────────────────────────
export const leads = [
  {
    id: 'l1',
    nombre: 'Ana García',
    whatsapp: '1156789012',
    email: 'ana.garcia@gmail.com',
    excursionInteres: 'Fernando de Noronha Premium',
    excursionId: '5',
    fecha: '2024-07-31',
    estado: 'nuevo',
    origen: 'Instagram',
    notas: '',
  },
  {
    id: 'l2',
    nombre: 'Carlos Méndez',
    whatsapp: '1178901234',
    email: '',
    excursionInteres: 'Paquete Porto de Galinhas Completo',
    excursionId: '1',
    fecha: '2024-07-30',
    estado: 'contactado',
    origen: 'Web',
    notas: 'Interesado para septiembre. Espera confirmación de fechas.',
  },
  {
    id: 'l3',
    nombre: 'Sofía Torres',
    whatsapp: '1190123456',
    email: 'sofia.t@gmail.com',
    excursionInteres: 'Maragogi & Galés de Maragogi',
    excursionId: '2',
    fecha: '2024-07-29',
    estado: 'reservado',
    origen: 'Referido',
    notas: 'Reservó para el 15/9. Abonó seña.',
  },
  {
    id: 'l4',
    nombre: 'Javier Romero',
    whatsapp: '1112345678',
    email: 'javier.romero@outlook.com',
    excursionInteres: 'Pipa & Natal Combinado',
    excursionId: '4',
    fecha: '2024-07-28',
    estado: 'perdido',
    origen: 'WhatsApp',
    notas: 'No respondió más mensajes.',
  },
  {
    id: 'l5',
    nombre: 'Marina Flores',
    whatsapp: '1123456789',
    email: '',
    excursionInteres: 'Maceió & Playas del Sur',
    excursionId: '3',
    fecha: '2024-08-01',
    estado: 'nuevo',
    origen: 'Instagram',
    notas: '',
  },
]

// ── Reservas ───────────────────────────────────────────────────────────────────
export const reservas = [
  {
    id: 'r1',
    clienteId: 'c3',
    clienteNombre: 'Valentina Suárez',
    clienteWhatsapp: '5491189012345',
    hospedaje: 'Pousada Sol e Mar',
    excursionId: '2',
    excursionNombre: 'Maragogi & Galés de Maragogi',
    fecha: '2024-09-15',
    personas: 2,
    total: 3300,
    estado: 'confirmada',
    pagado: 1000,
    creadaEn: '2024-07-25',
    moneda: 'USD',
  },
  {
    id: 'r2',
    clienteId: 'c1',
    clienteNombre: 'Laura Pérez',
    clienteWhatsapp: '5491145678901',
    hospedaje: 'Hotel Brisa Marina',
    excursionId: '1',
    excursionNombre: 'Paquete Porto de Galinhas Completo',
    fecha: '2024-09-14',
    personas: 2,
    total: 3700,
    estado: 'confirmada',
    pagado: 3700,
    creadaEn: '2024-07-28',
    moneda: 'USD',
  },
  {
    id: 'r3',
    clienteId: 'c2',
    clienteNombre: 'Marcos Rodríguez',
    clienteWhatsapp: '5491167890123',
    hospedaje: 'Pousada do Mar',
    excursionId: '3',
    excursionNombre: 'Maceió & Playas del Sur',
    fecha: '2024-09-24',
    personas: 4,
    total: 7000,
    estado: 'pendiente',
    pagado: 0,
    creadaEn: '2024-07-30',
    moneda: 'USD',
  },
  // Sep 7 — Paquete Porto de Galinhas
  {
    id: 'r4',
    clienteNombre: 'Cristian García',
    clienteWhatsapp: '5491123456789',
    hospedaje: 'Hotel Brisa Marina',
    excursionId: '1',
    excursionNombre: 'Paquete Porto de Galinhas Completo',
    fecha: '2024-09-07',
    personas: 1,
    total: 1850,
    estado: 'confirmada',
    pagado: 1850,
    moneda: 'USD',
  },
  {
    id: 'r5',
    clienteNombre: 'Abril Fernández',
    clienteWhatsapp: '5491134567890',
    hospedaje: 'Pousada Recanto',
    excursionId: '1',
    excursionNombre: 'Paquete Porto de Galinhas Completo',
    fecha: '2024-09-07',
    personas: 2,
    total: 3700,
    estado: 'confirmada',
    pagado: 1850,
    moneda: 'USD',
  },
  {
    id: 'r6',
    clienteNombre: 'Joaquin Torres',
    clienteWhatsapp: '5491145678902',
    hospedaje: 'Hotel Brisa Marina',
    excursionId: '1',
    excursionNombre: 'Paquete Porto de Galinhas Completo',
    fecha: '2024-09-07',
    personas: 1,
    total: 1850,
    estado: 'confirmada',
    pagado: 1850,
    moneda: 'USD',
  },
  {
    id: 'r7',
    clienteNombre: 'Facundo López',
    clienteWhatsapp: '5491156789012',
    hospedaje: 'Pousada Sol e Mar',
    excursionId: '1',
    excursionNombre: 'Paquete Porto de Galinhas Completo',
    fecha: '2024-09-07',
    personas: 1,
    total: 1850,
    estado: 'confirmada',
    pagado: 925,
    moneda: 'USD',
  },
]

// ── Helpers ────────────────────────────────────────────────────────────────────
export const categorias = ['paquetes', 'excursiones', 'hoteles']

export const estadosLead = {
  nuevo:       { label: 'Nuevo',       color: 'bg-blue-100 text-blue-700' },
  contactado:  { label: 'Contactado',  color: 'bg-yellow-100 text-yellow-700' },
  reservado:   { label: 'Reservado',   color: 'bg-green-100 text-green-700' },
  perdido:     { label: 'Perdido',     color: 'bg-red-100 text-red-700' },
}

export const estadosReserva = {
  pendiente:   { label: 'Pendiente',   color: 'bg-yellow-100 text-yellow-700' },
  confirmada:  { label: 'Confirmada',  color: 'bg-green-100 text-green-700' },
  cancelada:   { label: 'Cancelada',   color: 'bg-red-100 text-red-700' },
}

export const formatPrecio = (n, moneda = 'BRL') => {
  if (moneda === 'BRL' || moneda === 'USD') return `R$ ${new Intl.NumberFormat('pt-BR').format(n)}`
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n)
}
