/* ============================================================
   ROLES Y PERMISOS · Área privada
   ------------------------------------------------------------
   Define los rangos de la 3ra Compañía, su agrupación en
   niveles de permiso y qué puede hacer cada uno.

   Requisitos del cliente:
   - Capitán y Director        -> permiso máximo (administradores).
   - Tenientes 1/2/3           -> operativos.
   - Ayudantes 1/2             -> operativos, pero SÍ marcan turno.
   - Secretaria                -> administrativa: edita bomberos.
   - Tesorera                  -> lectura ("que figure como oficial").
   - Bombero                   -> base: todo voluntario sin cargo.

   Turnos (asistencia): TODOS pueden ver la sección de turnos,
   pero solo requieren marcar asistencia los que no son mando:
   Bomberos, Ayudantes, Secretaria y Tesorera. Director, Capitán
   y Tenientes la ven en modo consulta (no se inscriben).

   Cada rango tiene un número identificador oficial (ej. 302),
   que forma parte de su identidad dentro de la compañía.
   ============================================================ */

// Lista de permisos posibles del sistema (llaves internas)
export const PERMISOS = {
  VER_PANEL: 'ver_panel',
  VER_BOMBEROS: 'ver_bomberos',       // ver la ficha/info del personal
  EDITAR_BOMBEROS: 'editar_bomberos',
  CREAR_PERSONAL: 'crear_personal',   // dar de alta bombero/aspirante
  CAMBIAR_RANGOS: 'cambiar_rangos',
  VER_UNIDADES: 'ver_unidades',       // ver ubicación y estado (TODOS)
  MOVER_MATERIAL: 'mover_material',   // mover material mayor (solo mando)
  CAMBIAR_ESTADO_UNIDAD: 'cambiar_estado_unidad', // cambiar estado (solo mando)
  VER_COMUNICADOS: 'ver_comunicados',        // ver y DESCARGAR documentos
  GESTIONAR_COMUNICADOS: 'gestionar_comunicados', // además SUBIR documentos
  VER_TURNOS: 'ver_turnos',              // ver la planilla de turnos
  MARCAR_ASISTENCIA_TURNO: 'marcar_turno', // inscribirse en un bloque (TODOS)
  // Configurar turnos: crear guardia con plantilla, cambiar encargado,
  // cupos y horarios. Base para Directora y Capitán; el teniente
  // ENCARGADO de la semana también puede (se resuelve según quién sea
  // el encargado de la planilla).
  CONFIGURAR_TURNOS: 'configurar_turnos',
  // Cursos / capacitaciones:
  VER_CURSOS: 'ver_cursos',              // ver los cursos (TODOS)
  INSCRIBIRSE_CURSO: 'inscribirse_curso', // anotarse a un curso (bomberos+)
  GESTIONAR_CURSOS: 'gestionar_cursos',  // crear/editar/eliminar (oficiales)
  VER_INSCRITOS_CURSO: 'ver_inscritos_curso', // ver anotados aunque esté abierto (oficiales)
  VER_POSTULACIONES: 'ver_postulaciones',
}

// Niveles de permiso (agrupan varios rangos)
export const NIVELES = {
  // Directora y Capitán: permiso máximo.
  ADMIN: {
    id: 'admin',
    etiqueta: 'Administrador',
    color: 'var(--emergencia)',
    permisos: [
      PERMISOS.VER_PANEL,
      PERMISOS.VER_CURSOS,
      PERMISOS.INSCRIBIRSE_CURSO,
      PERMISOS.VER_BOMBEROS,
      PERMISOS.EDITAR_BOMBEROS,
      PERMISOS.CREAR_PERSONAL, // crear bombero / aspirante
      PERMISOS.CAMBIAR_RANGOS,
      PERMISOS.VER_UNIDADES,
      PERMISOS.MOVER_MATERIAL,
      PERMISOS.CAMBIAR_ESTADO_UNIDAD,
      PERMISOS.VER_COMUNICADOS,
      PERMISOS.GESTIONAR_COMUNICADOS,
      PERMISOS.VER_TURNOS,
      PERMISOS.MARCAR_ASISTENCIA_TURNO, // todos toman turnos
      PERMISOS.CONFIGURAR_TURNOS,
      PERMISOS.GESTIONAR_CURSOS,
      PERMISOS.VER_INSCRITOS_CURSO,
      PERMISOS.VER_POSTULACIONES,
    ],
  },
  // Tenientes: mando operativo. Mueven y cambian estados de unidades,
  // y también toman turnos (como todos).
  OPERATIVO_MANDO: {
    id: 'operativo_mando',
    etiqueta: 'Oficial operativo',
    color: 'var(--servicio)',
    permisos: [
      PERMISOS.VER_PANEL,
      PERMISOS.VER_CURSOS,
      PERMISOS.INSCRIBIRSE_CURSO,
      PERMISOS.GESTIONAR_CURSOS,
      PERMISOS.VER_INSCRITOS_CURSO,
      PERMISOS.VER_BOMBEROS,
      PERMISOS.VER_UNIDADES,
      PERMISOS.MOVER_MATERIAL,
      PERMISOS.CAMBIAR_ESTADO_UNIDAD,
      PERMISOS.VER_COMUNICADOS,
      PERMISOS.GESTIONAR_COMUNICADOS,
      PERMISOS.VER_TURNOS,
      PERMISOS.MARCAR_ASISTENCIA_TURNO,
      PERMISOS.VER_POSTULACIONES,
    ],
  },
  // Ayudantes: operativos. VEN unidades pero ya NO las mueven ni
  // cambian su estado (eso quedó solo para tenientes y mando).
  OPERATIVO: {
    id: 'operativo',
    etiqueta: 'Oficial operativo',
    color: 'var(--servicio)',
    permisos: [
      PERMISOS.VER_PANEL,
      PERMISOS.VER_CURSOS,
      PERMISOS.INSCRIBIRSE_CURSO,
      PERMISOS.VER_BOMBEROS,
      PERMISOS.VER_UNIDADES,
      PERMISOS.VER_COMUNICADOS,
      PERMISOS.GESTIONAR_COMUNICADOS,
      PERMISOS.VER_TURNOS,
      PERMISOS.MARCAR_ASISTENCIA_TURNO,
      PERMISOS.VER_POSTULACIONES,
    ],
  },
  // Secretaria: administrativa. Edita bomberos, gestiona documentos.
  ADMINISTRATIVO: {
    id: 'administrativo',
    etiqueta: 'Oficial administrativo',
    color: 'var(--verde-claro)',
    permisos: [
      PERMISOS.VER_PANEL,
      PERMISOS.VER_CURSOS,
      PERMISOS.INSCRIBIRSE_CURSO,
      PERMISOS.VER_BOMBEROS,
      PERMISOS.EDITAR_BOMBEROS, // la secretaria SÍ edita
      PERMISOS.VER_UNIDADES,
      PERMISOS.VER_COMUNICADOS,
      PERMISOS.GESTIONAR_COMUNICADOS,
      PERMISOS.VER_TURNOS,
      PERMISOS.MARCAR_ASISTENCIA_TURNO,
      PERMISOS.VER_POSTULACIONES,
    ],
  },
  // Tesorera: oficial de lectura. Ve info de bomberos y unidades,
  // y toma turnos, pero no gestiona nada.
  LECTURA: {
    id: 'lectura',
    etiqueta: 'Oficial (solo lectura)',
    color: 'var(--gris-tenue)',
    permisos: [
      PERMISOS.VER_PANEL,
      PERMISOS.VER_CURSOS,
      PERMISOS.INSCRIBIRSE_CURSO,
      PERMISOS.VER_BOMBEROS,
      PERMISOS.VER_UNIDADES,
      PERMISOS.VER_COMUNICADOS,
      PERMISOS.VER_TURNOS,
      PERMISOS.MARCAR_ASISTENCIA_TURNO,
    ],
  },
  // Bombero base: voluntario sin cargo. NO ve la info del personal
  // (eso quedó solo para oficiales y Directora), pero ve unidades,
  // documentos y toma turnos.
  BOMBERO: {
    id: 'bombero',
    etiqueta: 'Bombero',
    color: 'var(--verde-claro)',
    permisos: [
      PERMISOS.VER_PANEL,
      PERMISOS.VER_CURSOS,
      PERMISOS.INSCRIBIRSE_CURSO,
      PERMISOS.VER_UNIDADES,     // ve ubicación y estado (no cambia)
      PERMISOS.VER_COMUNICADOS,  // ve y descarga documentos
      PERMISOS.VER_TURNOS,
      PERMISOS.MARCAR_ASISTENCIA_TURNO,
    ],
  },
}

// Rangos oficiales, con su número identificador y nombre real.
// El "orden" respeta la jerarquía de la compañía.
export const RANGOS = [
  { id: 'director', numero: 73, nombre: 'Director', persona: 'Evelyn Cruz Cruz', nivel: 'ADMIN', orden: 1 },
  { id: 'capitan', numero: 43, nombre: 'Capitán', persona: 'Ivan Villagra Pacan', nivel: 'ADMIN', orden: 2 },
  { id: 'teniente1', numero: 301, nombre: 'Teniente Primero', persona: 'Jeferson Araya', nivel: 'OPERATIVO_MANDO', orden: 3 },
  { id: 'teniente2', numero: 302, nombre: 'Teniente Segundo', persona: 'Omar Cruz', nivel: 'OPERATIVO_MANDO', orden: 4 },
  { id: 'teniente3', numero: 303, nombre: 'Teniente Tercero', persona: 'Pablo Valdes', nivel: 'OPERATIVO_MANDO', orden: 5 },
  { id: 'ayudante1', numero: 305, nombre: 'Ayudante Primero', persona: 'Juan Pacheco', nivel: 'OPERATIVO', orden: 6 },
  { id: 'ayudante2', numero: 306, nombre: 'Ayudante Segundo', persona: 'Lissete Perez de Arce', nivel: 'OPERATIVO', orden: 7 },
  { id: 'secretario', numero: 307, nombre: 'Secretaria', persona: 'Natalia Anza', nivel: 'ADMINISTRATIVO', orden: 8 },
  { id: 'tesorero', numero: 308, nombre: 'Tesorera', persona: 'Allison Maulen', nivel: 'LECTURA', orden: 9 },
  // Rango base para todo voluntario sin cargo asignado.
  { id: 'bombero', numero: null, nombre: 'Bombero', persona: 'Voluntario de base', nivel: 'BOMBERO', orden: 10 },
  // Aspirante: voluntario en formación, aún no es bombero de pleno
  // derecho. Mismos permisos de visualización que el bombero base.
  { id: 'aspirante', numero: null, nombre: 'Aspirante', persona: 'Voluntario en formación', nivel: 'BOMBERO', orden: 11 },
]

// Opciones canónicas de rango para formularios de personal (deben coincidir con el backend)
export const OPCIONES_RANGOS = [
  { clave: 'Bombero', nombre: 'Bombero' },
  { clave: 'Teniente', nombre: 'Teniente' },
  { clave: 'Capitán', nombre: 'Capitán' },
  { clave: 'Director', nombre: 'Director/a' },
]

const RANGO_TENIENTE_GENERICO = {
  id: 'teniente',
  numero: null,
  nombre: 'Teniente',
  persona: 'Oficial operativo',
  nivel: 'OPERATIVO_MANDO',
  orden: 3,
}

const RANGO_BOMBERO_BASE = RANGOS.find((r) => r.id === 'bombero')

const MAPA_CANONICO = {
  bombero: 'Bombero',
  bomberos: 'Bombero',
  voluntario: 'Bombero',
  aspirante: 'Aspirante',
  teniente: 'Teniente',
  'teniente 1': 'Teniente 1',
  teniente1: 'Teniente 1',
  'teniente primero': 'Teniente 1',
  'teniente 1°': 'Teniente 1',
  'teniente 1º': 'Teniente 1',
  'teniente 2': 'Teniente 2',
  teniente2: 'Teniente 2',
  'teniente segundo': 'Teniente 2',
  'teniente 2°': 'Teniente 2',
  'teniente 2º': 'Teniente 2',
  'teniente 3': 'Teniente 3',
  teniente3: 'Teniente 3',
  'teniente tercero': 'Teniente 3',
  'teniente 3°': 'Teniente 3',
  'teniente 3º': 'Teniente 3',
  'ayudante 1': 'Ayudante 1',
  ayudante1: 'Ayudante 1',
  'ayudante primero': 'Ayudante 1',
  'ayudante 2': 'Ayudante 2',
  ayudante2: 'Ayudante 2',
  'ayudante segundo': 'Ayudante 2',
  secretario: 'Secretario',
  secretaria: 'Secretaria',
  tesorero: 'Tesorero',
  tesorera: 'Tesorera',
  capitan: 'Capitán',
  director: 'Director',
  directora: 'Director',
}

const ALIAS_ID_RANGO = {
  bombero: 'bombero',
  bomberos: 'bombero',
  voluntario: 'bombero',
  aspirante: 'aspirante',
  'teniente 1': 'teniente1',
  teniente1: 'teniente1',
  'teniente primero': 'teniente1',
  'teniente 1°': 'teniente1',
  'teniente 1º': 'teniente1',
  'teniente 2': 'teniente2',
  teniente2: 'teniente2',
  'teniente segundo': 'teniente2',
  'teniente 2°': 'teniente2',
  'teniente 2º': 'teniente2',
  'teniente 3': 'teniente3',
  teniente3: 'teniente3',
  'teniente tercero': 'teniente3',
  'teniente 3°': 'teniente3',
  'teniente 3º': 'teniente3',
  'ayudante 1': 'ayudante1',
  ayudante1: 'ayudante1',
  'ayudante primero': 'ayudante1',
  'ayudante 2': 'ayudante2',
  ayudante2: 'ayudante2',
  'ayudante segundo': 'ayudante2',
  secretario: 'secretario',
  secretaria: 'secretario',
  tesorero: 'tesorero',
  tesorera: 'tesorero',
  capitan: 'capitan',
  director: 'director',
  directora: 'director',
}

function limpiarClaveRango(valor) {
  return String(valor || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
}

export function normalizarRango(valor, fallback = 'Bombero') {
  const texto = String(valor || '').trim()
  if (!texto) return fallback
  const clave = limpiarClaveRango(texto)
  return MAPA_CANONICO[clave] ?? texto
}

// --- Helpers ---

// Devuelve el objeto de rango a partir de su id o nombre registrado en BD
export function getRango(idRango) {
  const clave = limpiarClaveRango(idRango)
  if (!clave) return RANGO_BOMBERO_BASE
  if (clave === 'teniente') return RANGO_TENIENTE_GENERICO

  const idNormalizado = ALIAS_ID_RANGO[clave] ?? clave
  const encontrado = RANGOS.find((r) => r.id === idNormalizado)
  if (encontrado) return encontrado

  return {
    ...RANGO_BOMBERO_BASE,
    nombre: String(idRango).trim() || RANGO_BOMBERO_BASE.nombre,
  }
}

// Devuelve el nivel de permiso de un rango
export function getNivel(idRango) {
  const rango = getRango(idRango)
  return NIVELES[rango.nivel]
}

// Pregunta si un rango tiene un permiso concreto
export function puede(idRango, permiso) {
  return getNivel(idRango).permisos.includes(permiso)
}

// Descripción legible del nivel para mostrar en pantalla
export function etiquetaNivel(idRango) {
  return getNivel(idRango).etiqueta
}

// Nombre completo con número identificador (ej. "302 · Omar Cruz").
// Si el rango no tiene número (Bombero base), devuelve solo el nombre.
export function nombreConNumero(idRango) {
  const r = getRango(idRango)
  return r.numero ? `${r.numero} · ${r.persona}` : r.persona
}

// Lista de rangos que son Teniente (candidatos a encargado de turno).
export const TENIENTES = RANGOS.filter((r) => r.id.startsWith('teniente'))

// ¿El rango es uno de los tenientes?
export function esTeniente(idRango) {
  return limpiarClaveRango(idRango).includes('teniente')
}
