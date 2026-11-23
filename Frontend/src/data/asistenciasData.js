/**
 * ============================================================
 *  MÓDULO DE ASISTENCIAS Y DESPACHOS (BASE DE DATOS REAL)
 * ============================================================
 *  Centraliza catálogos bomberiles de Chile, formateo del parte
 *  oficial y cálculo de KPIs.
 *  Todas las entidades (personal, material mayor, asistencias,
 *  emergencias) se consultan directamente vía fetch a la base
 *  de datos de Django / Supabase sin archivos de roles estáticos.
 * ============================================================
 */

export const TIPOS_ACTIVIDAD = [
  {
    id: 'Emergencia',
    nombre: 'Emergencia',
    descripcion: 'Llamados 10-X, incendios, rescates, HazMat y despachos operativos',
    icono: 'fuego',
    color: 'var(--rojo)',
  },
  {
    id: 'Academia',
    nombre: 'Academia',
    descripcion: 'Instrucción técnica teórica y práctica para voluntarios y aspirantes',
    icono: 'curso',
    color: 'var(--verde)',
  },
  {
    id: 'Acto de Servicio',
    nombre: 'Acto de Servicio',
    descripcion: 'Guardias de honor, coberturas de cuartel, desfiles y ceremonias',
    icono: 'escudo',
    color: 'var(--servicio)',
  },
  {
    id: 'Citación de Compañía',
    nombre: 'Citación de Compañía',
    descripcion: 'Asambleas ordinarias, extraordinarias, juntas y citaciones oficiales',
    icono: 'documentos',
    color: '#3b82f6',
  },
]

// Catálogo clasificado de emergencias: Categoría general + código específico 10-X
export const CATEGORIAS_EMERGENCIA = [
  {
    categoria: 'Incendios',
    claves: [
      { clave: '10-0', nombre: 'Incendio Estructural', detalle: 'Fuego en estructura no clasificada' },
      { clave: '10-0-1', nombre: 'Incendio en Casa Habitación', detalle: 'Vivienda unifamiliar o departamento' },
      { clave: '10-0-2', nombre: 'Incendio en Edificio en Altura', detalle: 'Construcción de 3 pisos o más' },
      { clave: '10-0-3', nombre: 'Incendio Comercial o Industrial', detalle: 'Bodegas, locales comerciales o fábricas' },
      { clave: '10-1', nombre: 'Fuego en Vehículo', detalle: 'Automóviles, camiones o maquinaria' },
      { clave: '10-2', nombre: 'Quema de Pastizal o Basura', detalle: 'Pastizales, microbasurales o sitios eriazos' },
      { clave: '10-2-1', nombre: 'Incendio Forestal o Agreste', detalle: 'Propagación en vegetación o interface' },
    ],
  },
  {
    categoria: 'Rescates',
    claves: [
      { clave: '10-3', nombre: 'Rescate de Personas', detalle: 'Personas atrapadas, encerradas o en riesgo' },
      { clave: '10-3-1', nombre: 'Rescate en Altura o Desnivel', detalle: 'Barrancos, pozos o estructuras elevadas' },
      { clave: '10-4', nombre: 'Rescate Vehicular', detalle: 'Colisión simple o choque con personas lesionadas' },
      { clave: '10-4-1', nombre: 'Rescate Vehicular de Alta Energía', detalle: 'Volcamiento o choque a alta velocidad con atrapados' },
      { clave: '10-4-2', nombre: 'Colisión Múltiple', detalle: 'Accidente de tránsito masivo o transporte público' },
    ],
  },
  {
    categoria: 'Materiales Peligrosos (HazMat)',
    claves: [
      { clave: '10-5', nombre: 'Materiales Peligrosos', detalle: 'Sustancias químicas corrosivas, tóxicas o inflamables' },
      { clave: '10-5-1', nombre: 'Derrame de Combustible', detalle: 'Fuga de hidrocarburos en vía pública o faena' },
      { clave: '10-6', nombre: 'Emanación de Gas', detalle: 'Fugas de gas licuado (GLP), gas natural o vapores' },
    ],
  },
  {
    categoria: 'Otros Servicios',
    claves: [
      { clave: '10-7', nombre: 'Incendio Eléctrico', detalle: 'Transformadores, cableado o cámaras subterráneas' },
      { clave: '10-8', nombre: 'Servicio Especial', detalle: 'Apertura forzada, auxilio comunitario o no tipificado' },
      { clave: '10-12', nombre: 'Apoyo a otra Compañía / Cuerpo', detalle: 'Cooperación inter-compañías o comisiones foráneas' },
    ],
  },
]

// Funciones operativas de bomberos dentro del despacho
export const ROLES_SERVICIO = ['Bombero', 'Maquinista', 'OBAC']

// Etiquetas de ubicación / estado según el diagrama del usuario
export const ETIQUETAS_ESTADO = [
  { id: 'Al Lugar', etiqueta: '[Al Lugar]', desc: 'Llegó directo al lugar de la emergencia' },
  { id: 'En La Compañía', etiqueta: '[En La Compañía]', desc: 'Quedó en el cuartel de la compañía' },
  { id: 'En Acto de Servicio', etiqueta: '[En Acto de Servicio]', desc: 'Estaba en comisión o acto de servicio' },
  { id: 'En Junta de Oficiales', etiqueta: '[En Junta de Oficiales]', desc: 'Estaba en junta de oficiales' },
  { id: 'En Junta de Comandancia', etiqueta: '[En Junta de Comandancia]', desc: 'Estaba en junta de comandancia' },
  { id: 'En Carro', etiqueta: '[En Carro]', desc: 'A bordo de la unidad despachada' },
  { id: 'En Central', etiqueta: '[En Central]', desc: 'En guardia u operación de central radial' },
]

/**
 * Verifica si el usuario conectado tiene privilegios de mando para crear,
 * editar o eliminar asistencias y emergencias.
 */
export function puedeGestionarAsistencias(rango = '', tipo = '') {
  const r = String(rango || '').toLowerCase().trim()
  const t = String(tipo || '').toLowerCase().trim()

  // Solo Capitanes y Tenientes (y Director / Directora de Compañía) tienen privilegios de mando
  const tieneMando =
    r.includes('capit') ||
    r.includes('teniente') ||
    r.includes('director') ||
    r.includes('directora') ||
    t.includes('capit') ||
    t.includes('teniente') ||
    t.includes('director') ||
    t.includes('directora')

  // Personal de fila (bombero, aspirante, voluntario, maquinista, etc.) nunca puede gestionar
  if (!tieneMando) {
    return false
  }

  return true
}

/**
 * Calcula el KPI de Asistencia Personal (Individual / Propia)
 * en base a las asistencias reales devueltas por la base de datos.
 */
export function calcularKpiPersonal(asistencias = [], rutONombre = '') {
  const totalActividades = (asistencias || []).length

  if (totalActividades === 0) {
    return {
      totalActividades: 0,
      asistidas: 0,
      porcentaje: 0,
      cumpleMeta: true,
      metaRequerida: 60,
      emergencias: { asistidas: 0, total: 0, porcentaje: 0 },
      academias: { asistidas: 0, total: 0, porcentaje: 0 },
      actos: { asistidas: 0, total: 0, porcentaje: 0 },
      citaciones: { asistidas: 0, total: 0, porcentaje: 0 },
      roles: { maquinista: 0, obac: 0, bombero: 0 },
    }
  }

  let totalEmergencias = 0
  let totalAcademias = 0
  let totalActos = 0
  let totalCitaciones = 0

  let asistidasTotal = 0
  let asistidasEmergencias = 0
  let asistidasAcademias = 0
  let asistidasActos = 0
  let asistidasCitaciones = 0

  let countMaquinista = 0
  let countObac = 0
  let countBombero = 0

  const terminoRaw = String(rutONombre || '').toLowerCase().trim()
  const terminoSinParentesis = terminoRaw.replace(/\(.*?\)/g, '').trim()
  const rutLimpioTermino = terminoRaw.replace(/\./g, '').replace(/-/g, '').replace(/\s+/g, '').trim()
  const palabrasTermino = terminoSinParentesis.split(/\s+/).filter((w) => w.length > 2)

  asistencias.forEach((asis) => {
    const tipos = asis.tipos || []
    const esEmergencia = tipos.includes('Emergencia')
    const esAcademia = tipos.includes('Academia')
    const esActo = tipos.includes('Acto de Servicio')
    const esCitacion = tipos.includes('Citación de Compañía')

    if (esEmergencia) totalEmergencias++
    if (esAcademia) totalAcademias++
    if (esActo) totalActos++
    if (esCitacion) totalCitaciones++

    const registro = (asis.personal || []).find((p) => {
      if (!terminoRaw) return false
      const rutP = String(p.rut || '').toLowerCase().trim()
      const rutPLimpio = rutP.replace(/\./g, '').replace(/-/g, '').replace(/\s+/g, '').trim()
      const nomP = String(p.nombre || '').toLowerCase().trim()

      // 1. Coincidencia por RUT (directa o sin puntos/guión)
      if (rutPLimpio && rutLimpioTermino && (rutPLimpio === rutLimpioTermino || rutP === terminoRaw)) {
        return true
      }

      // 2. Coincidencia por nombre completo o parcial
      if (nomP) {
        if (nomP === terminoRaw || nomP === terminoSinParentesis) return true
        if (terminoSinParentesis && (nomP.includes(terminoSinParentesis) || terminoSinParentesis.includes(nomP))) return true
        if (palabrasTermino.length >= 2 && palabrasTermino.every((w) => nomP.includes(w))) return true
      }

      return false
    })

    if (registro) {
      asistidasTotal++
      if (esEmergencia) asistidasEmergencias++
      if (esAcademia) asistidasAcademias++
      if (esActo) asistidasActos++
      if (esCitacion) asistidasCitaciones++

      const rol = String(registro.rol || '').toLowerCase()
      if (rol === 'maquinista') countMaquinista++
      else if (rol === 'obac') countObac++
      else countBombero++
    }
  })

  const porcentaje = totalActividades > 0 ? Math.round((asistidasTotal / totalActividades) * 100) : 0
  const metaRequerida = 60

  return {
    totalActividades,
    asistidas: asistidasTotal,
    porcentaje,
    cumpleMeta: porcentaje >= metaRequerida,
    metaRequerida,
    emergencias: {
      asistidas: asistidasEmergencias,
      total: totalEmergencias,
      porcentaje: totalEmergencias > 0 ? Math.round((asistidasEmergencias / totalEmergencias) * 100) : 0,
    },
    academias: {
      asistidas: asistidasAcademias,
      total: totalAcademias,
      porcentaje: totalAcademias > 0 ? Math.round((asistidasAcademias / totalAcademias) * 100) : 0,
    },
    actos: {
      asistidas: asistidasActos,
      total: totalActos,
      porcentaje: totalActos > 0 ? Math.round((asistidasActos / totalActos) * 100) : 0,
    },
    citaciones: {
      asistidas: asistidasCitaciones,
      total: totalCitaciones,
      porcentaje: totalCitaciones > 0 ? Math.round((asistidasCitaciones / totalCitaciones) * 100) : 0,
    },
    roles: {
      maquinista: countMaquinista,
      obac: countObac,
      bombero: countBombero,
    },
  }
}

/**
 * Genera el parte oficial formateado idéntico a la imagen:
 * [Fecha] [Dirección] [Llamado] [Unidad]
 * [Maquinista]
 * [OBAC]
 * [Bomberos]
 * [Al Lugar]
 * [En La Compañía]
 * [En Acto de Servicio]
 * [En Junta de Oficiales]
 * [En Junta de Comandancia]
 * [En Carro]
 * [En Central]
 */
export function formatearParteOficial(asistencia) {
  if (!asistencia) return ''

  const fechaStr = `${asistencia.fecha || 'Sin fecha'} · ${asistencia.hora || '--:--'} hrs`
  const dirStr = asistencia.sector || 'Sin dirección especificada'
  const llamadoStr = asistencia.clave
    ? `${asistencia.clave} ${asistencia.nombreClave || ''}`.trim()
    : (asistencia.nombreClave || (asistencia.tipos || []).join(' / '))
  const unidadesStr = (asistencia.unidades || []).map((u) => u.id || u.nombre).join(', ') || 'Sin unidades'

  const linea1 = `[${fechaStr}] [${dirStr}] [${llamadoStr}] [${unidadesStr}]`

  const personal = asistencia.personal || []

  const maquinistas = personal
    .filter((p) => p.rol === 'Maquinista')
    .map((p) => `${p.nombre}${p.unidad && p.unidad !== 'Sin carro' ? ` (${p.unidad})` : ''}`)

  const obacs = personal
    .filter((p) => p.rol === 'OBAC')
    .map((p) => `${p.nombre}${p.rango ? ` (${p.rango})` : ''}${p.unidad && p.unidad !== 'Sin carro' ? ` - ${p.unidad}` : ''}`)

  const bomberos = personal
    .filter((p) => p.rol === 'Bombero' || (!p.rol && p.rol !== 'Maquinista' && p.rol !== 'OBAC'))
    .map((p) => p.nombre)

  const alLugar = personal
    .filter((p) => (p.etiquetas || []).includes('Al Lugar'))
    .map((p) => p.nombre)

  const enCompania = personal
    .filter((p) => (p.etiquetas || []).includes('En La Compañía'))
    .map((p) => p.nombre)

  const enActo = personal
    .filter((p) => (p.etiquetas || []).includes('En Acto de Servicio'))
    .map((p) => p.nombre)

  const enJuntaOficiales = personal
    .filter((p) => (p.etiquetas || []).includes('En Junta de Oficiales'))
    .map((p) => p.nombre)

  const enJuntaComandancia = personal
    .filter((p) => (p.etiquetas || []).includes('En Junta de Comandancia'))
    .map((p) => p.nombre)

  const enCarro = personal
    .filter((p) => (p.etiquetas || []).includes('En Carro'))
    .map((p) => `${p.nombre}${p.unidad && p.unidad !== 'Sin carro' ? ` (${p.unidad})` : ''}`)

  const enCentral = personal
    .filter((p) => (p.etiquetas || []).includes('En Central'))
    .map((p) => p.nombre)

  const lineas = [linea1]

  lineas.push(`[Maquinista]: ${maquinistas.length > 0 ? maquinistas.join(', ') : '—'}`)
  lineas.push(`[OBAC]: ${obacs.length > 0 ? obacs.join(', ') : '—'}`)
  lineas.push(`[Bomberos]: ${bomberos.length > 0 ? bomberos.join(', ') : '—'}`)

  if (alLugar.length > 0) lineas.push(`[Al Lugar]: ${alLugar.join(', ')}`)
  if (enCompania.length > 0) lineas.push(`[En La Compañía]: ${enCompania.join(', ')}`)
  if (enActo.length > 0) lineas.push(`[En Acto de Servicio]: ${enActo.join(', ')}`)
  if (enJuntaOficiales.length > 0) lineas.push(`[En Junta de Oficiales]: ${enJuntaOficiales.join(', ')}`)
  if (enJuntaComandancia.length > 0) lineas.push(`[En Junta de Comandancia]: ${enJuntaComandancia.join(', ')}`)
  if (enCarro.length > 0) lineas.push(`[En Carro]: ${enCarro.join(', ')}`)
  if (enCentral.length > 0) lineas.push(`[En Central]: ${enCentral.join(', ')}`)

  return lineas.join('\n')
}
