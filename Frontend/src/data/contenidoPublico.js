/**
 * ============================================================
 *  DATOS · Contenido de la cara pública (mock)
 * ============================================================
 *  Datos de ejemplo que alimentan las vistas públicas.
 *
 *  ¿Por qué un archivo de datos separado?
 *  Hoy son arreglos fijos ("mock"), pero mañana vendrán de la
 *  API REST del backend. Al tenerlos aislados aquí, conectar el
 *  backend será cambiar SOLO este archivo por llamadas fetch,
 *  sin tocar ninguna vista. Cada export mapea a una Historia de
 *  Usuario (HU) del informe de gestión del proyecto.
 * ============================================================
 */

// HU-02 — Catálogo de Material Mayor
export const unidades = [
  {
    id: 'B-3',
    nombre: 'B-3',
    tipo: 'Combate de incendios estructurales',
    marca: 'Spartan Metro Star',
    anio: 2019,
    estado: 'disponible',
    descripcion:
      'Unidad principal de combate de incendios estructurales. Estanque de 4.000 L y Bomba Darley con 1250 GPM',
  },
  {
    id: 'BX-3',
    nombre: 'BX-3',
    tipo: 'Incendios',
    marca: 'Renault Camiva',
    anio: 2003,
    estado: 'disponible',
    descripcion:
      'Maquina de segunda intervencion para incendios, y principal para incendios en lugares de dificil acceso',
  },
  {
    id: 'RH-3',
    nombre: 'RH-3',
    tipo: 'Materiales Peligrosos (HazMat) y Rescate Vehicular',
    marca: 'Ferrara Cindinder',
    anio: 2016,
    estado: 'servicio',
    descripcion:
      'Respuesta a incidentes con materiales peligrosos y equipada con material de rescate vehicular',
  },
  {
    id: 'BT-3',
    nombre: 'BT-3',
    tipo: 'Abastecimiento',
    marca: 'Iveco Trakker',
    anio: 2019,
    estado: 'taller',
    descripcion:
      'Abastecimiento de agua en incendios. Capacidad de estanque de 12.000 L y una bomba Magirus 750 GPM',
  },
  {
    id: 'J-3',
    nombre: 'J-3',
    tipo: 'Transporte de Personal',
    marca: 'Nissan xtrail',
    anio: 2017,
    estado: 'emergencia',
    descripcion:
      'Traslado de voluntarios y equipamiento menor a la zona de operaciones.',
  },
]

// HU-05 — Portal de Noticias
export const noticias = [
  {
    id: 1,
    titulo: 'Nueva academia de Materiales Peligrosos para voluntarios 2026',
    resumen:
      'Durante el mes de julio se dictará la academia HazMat nivel operativo, abierta a todo el personal activo de la compañía.',
    fecha: '2026-06-20',
    categoria: 'Capacitación',
  },
  {
    id: 2,
    titulo: 'La 3ra Compañía incorpora nuevo sistema digital de gestión',
    resumen:
      'FireHouse Platform centralizará turnos, material mayor y postulaciones en un solo sistema seguro y en tiempo real.',
    fecha: '2026-06-12',
    categoria: 'Institucional',
  },
  {
    id: 3,
    titulo: 'Conmemoración del 68° aniversario de la compañía',
    resumen:
      'Con una ceremonia en el cuartel, la 3ra Compañía celebró un nuevo aniversario de servicio a la comunidad de Calama.',
    fecha: '2026-05-18',
    categoria: 'Comunidad',
  },
]

// HU-06 — Registro automático de emergencias recientes
// (Sin direcciones exactas por seguridad, según criterio de aceptación)

// Catálogo de tipos de emergencia según los códigos de llamado
// usados por la compañía (claves 10-X). Se usa en el selector al
// registrar una nueva emergencia.
export const tiposEmergencia = [
  { clave: '10-0', nombre: 'Incendio Estructural' },
  { clave: '10-1', nombre: 'Fuego en Vehículos' },
  { clave: '10-2', nombre: 'Pastizales o Basura' },
  { clave: '10-3', nombre: 'Rescate de Personas' },
  { clave: '10-4', nombre: 'Rescate Vehicular' },
  { clave: '10-5', nombre: 'Materiales Peligrosos' },
  { clave: '10-6', nombre: 'Emanación de Gases' },
  { clave: '10-7', nombre: 'Accidentes Eléctricos' },
  { clave: 'OTRO', nombre: 'Otros llamados' },
]

export const emergencias = [
  {
    id: 'A-1042',
    fecha: '2026-06-27',
    hora: '03:14',
    clave: '10-0-1 · Incendio Estructural',
    sector: 'Sector Norte',
  },
  {
    id: 'A-1041',
    fecha: '2026-06-26',
    hora: '18:47',
    clave: '10-2-1 · Quema de Pastizal',
    sector: 'Av. Circunvalación',
  },
  {
    id: 'A-1040',
    fecha: '2026-06-25',
    hora: '11:02',
    clave: '10-5-0 · Material Peligroso',
    sector: 'Zona Industrial',
  },
  {
    id: 'A-1039',
    fecha: '2026-06-24',
    hora: '22:30',
    clave: '10-0-2 · Incendio en construccion de 3 pisos o mas',
    sector: 'Sector Centro',
  },
]

// Etiquetas legibles para cada estado operativo (HU-13)
// Colores: Disponible (verde), En Emergencia (rojo), Acto de Servicio (amarillo), Fuera de Servicio (gris).
export const ESTADOS_OPERATIVOS = {
  disponible: { etiqueta: 'Disponible', color: 'var(--disponible)' },
  emergencia: { etiqueta: 'En Emergencia', color: 'var(--emergencia)' },
  servicio: { etiqueta: 'Acto de Servicio', color: 'var(--servicio)' },
  taller: { etiqueta: 'Fuera de Servicio', color: 'var(--taller)' },
}

// Fotos oficiales de las unidades de Material Mayor (en public/unidades/)
// posicion ajusta el encuadre object-position para que el carro quede centrado.
export const FOTOS_UNIDADES = {
  'B-3': { src: '/unidades/b-3.png', posicion: '60% 55%' },
  'BT-3': { src: '/unidades/BT-3.jpg', posicion: '44% 48%' },
  'BX-3': { src: '/unidades/bx-3.png', posicion: '50% 50%' },
  'J-3': { src: '/unidades/j-3.png', posicion: '45% 55%' },
  'RH-3': { src: '/unidades/rh-3.png', posicion: '52% 52%' },
}

export function obtenerFotoUnidad(unidad) {
  if (!unidad) return null
  const clave = String(
    unidad.id_material || unidad.codigo || unidad.id || unidad.nombre || ''
  )
    .trim()
    .toUpperCase()
  if (FOTOS_UNIDADES[clave]) return FOTOS_UNIDADES[clave]
  const coincidencia = Object.keys(FOTOS_UNIDADES).find((k) => clave.includes(k))
  return coincidencia ? FOTOS_UNIDADES[coincidencia] : null
}

// Total de emergencias atendidas en el año, con desglose por tipo.
// Se muestra en NÚMEROS (no porcentajes), tanto en la cara pública
// como en el panel interno. La suma del desglose da el total.
export const emergenciasAnuales = {
  anio: 2026,
  corteAl: '30 de junio de 2026',
  total: 233,
  desglose: [
    { tipo: 'Incendios', cantidad: 98, icono: 'fuego' },
    { tipo: 'Rescate', cantidad: 64, icono: 'rescate' },
    { tipo: 'HazMat', cantidad: 39, icono: 'hazmat' },
    { tipo: 'Abastecimiento', cantidad: 32, icono: 'agua' },
  ],
}


// HU-08 — Estado de turno actual (banner del home)
export const turnoActual = {
  tipo: 'Guardia Nocturna',
  horario: '20:00 — 08:00 hrs',
  oficial: 'Tte. de turno asignado',
}

// Redes sociales oficiales (HU-01)
export const redes = [
  { nombre: 'Instagram', url: 'https://instagram.com', icono: 'instagram' },
  { nombre: 'Facebook', url: 'https://facebook.com', icono: 'facebook' },
  { nombre: 'YouTube', url: 'https://youtube.com', icono: 'youtube' },
]
