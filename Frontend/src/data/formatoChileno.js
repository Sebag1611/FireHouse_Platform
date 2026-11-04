/**
 * ============================================================
 *  Utilidades de formato chileno (RUT y teléfono)
 * ============================================================
 *  Funciones compartidas para dar formato a RUT y teléfonos en
 *  el formato que usa la compañía (y que espera la base de datos).
 *  Se centralizan aquí para no duplicar la lógica entre el login
 *  y los formularios de alta de personal.
 * ============================================================
 */

/**
 * Limpia un RUT dejando solo dígitos y la letra K (verificador).
 * No agrega el guion (eso lo hace formatearRutConGuion).
 */
export function limpiarRut(valor) {
  let limpio = valor.replace(/[^0-9kK]/g, '')
  // La 'k' solo vale como último carácter (dígito verificador).
  limpio = limpio.replace(/[kK]/g, (match, offset) =>
    offset === limpio.length - 1 ? 'K' : ''
  )
  return limpio.toUpperCase()
}

/**
 * Formatea un RUT al formato de la base de datos: cuerpo + guion +
 * dígito verificador (ej. "12345678-9"). Sin puntos.
 */
export function formatearRutConGuion(valor) {
  if (!valor) return ''

  // 1. Quitar todo lo que no sea número o K/k
  let limpio = valor.replace(/[^0-9kK]/g, '').toUpperCase()

  // 2. Máximo 9 caracteres reales (cuerpo + verificador)
  limpio = limpio.slice(0, 9)

  // 3. La 'K' solo es válida como último carácter
  limpio = limpio.replace(/K/g, (match, offset) =>
    offset === limpio.length - 1 ? 'K' : ''
  )

  // 4. Si tiene 1 solo dígito, se muestra solo
  if (limpio.length <= 1) return limpio

  // 5. Separa siempre el último carácter con el guión
  const cuerpo = limpio.slice(0, -1)
  const dv = limpio.slice(-1)

  return `${cuerpo}-${dv}`
}

/**
 * Formatea un teléfono chileno al formato "+56 9 XXXX XXXX".
 * Toma los dígitos ingresados y los agrupa. Acepta que el usuario
 * escriba con o sin el +56; siempre normaliza a ese formato.
 */
export function formatearTelefono(valor) {
  if (!valor) return ''

  // 1. Tomar únicamente números
  let d = valor.replace(/\D/g, '')

  // 2. Si el usuario escribe o pega el código de país "56", lo removemos
  if (d.startsWith('56')) {
    d = d.slice(2)
  }

  // 3. Forzar que el primer dígito sea 9 (móviles en Chile)
  if (d.length > 0 && !d.startsWith('9')) {
    d = '9' + d
  }

  // 4. Limitar a exactamente 9 dígitos (el 9 + 8 números)
  d = d.slice(0, 9)

  if (d.length === 0) return ''

  // 5. Construcción visual progresiva
  let out = '+56'
  if (d.length >= 1) out += ' ' + d[0]           // "+56 9"
  if (d.length >= 2) out += ' ' + d.slice(1, 5)   // "+56 9 XXXX"
  if (d.length >= 6) out += ' ' + d.slice(5, 9)   // "+56 9 XXXX XXXX"

  return out
}
