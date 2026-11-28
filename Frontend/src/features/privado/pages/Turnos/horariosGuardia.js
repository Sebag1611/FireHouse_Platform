/**
 * Utilidades compartidas de horarios, detección de superposición
 * y verificación de fechas límite para guardias y bloques.
 */

export function formatearISO(fecha) {
  const y = fecha.getFullYear()
  const m = String(fecha.getMonth() + 1).padStart(2, '0')
  const d = String(fecha.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function hoyISO(ahora = new Date()) {
  return formatearISO(ahora)
}

export function sumarDiasISO(iso, dias) {
  const base = new Date(`${String(iso || '').slice(0, 10)}T00:00:00`)
  if (Number.isNaN(base.getTime())) return hoyISO()
  base.setDate(base.getDate() + dias)
  return formatearISO(base)
}

function parsearFechaLocal(iso) {
  if (!iso) return null
  const partes = String(iso).slice(0, 10).split('-').map(Number)
  if (partes.length !== 3 || partes.some(Number.isNaN)) return null
  const [anio, mes, dia] = partes
  return { anio, mes, dia }
}

function parsearHoraLocal(hhmm) {
  if (!hhmm) return null
  const partes = String(hhmm).trim().split(':').map(Number)
  if (partes.length < 2 || Number.isNaN(partes[0]) || Number.isNaN(partes[1])) return null
  return { hora: partes[0], minuto: partes[1] }
}

export function obtenerRangoBloque(bloque) {
  if (!bloque) return null
  const f = parsearFechaLocal(bloque.fecha)
  const hi = parsearHoraLocal(bloque.hora_inicio)
  const hf = parsearHoraLocal(bloque.hora_fin)
  if (!f || !hi || !hf) return null

  const inicio = new Date(f.anio, f.mes - 1, f.dia, hi.hora, hi.minuto, 0, 0)
  const minInicio = hi.hora * 60 + hi.minuto
  const minFin = hf.hora * 60 + hf.minuto
  const horasIguales = minInicio === minFin
  const diaExtra = minFin > minInicio ? 0 : 1
  const fin = new Date(f.anio, f.mes - 1, f.dia + diaExtra, hf.hora, hf.minuto, 0, 0)

  return {
    inicioMs: inicio.getTime(),
    finMs: fin.getTime(),
    horasIguales,
  }
}

export function bloquesSeSuperponen(b1, b2) {
  const r1 = obtenerRangoBloque(b1)
  const r2 = obtenerRangoBloque(b2)
  if (!r1 || !r2) return false
  return r1.inicioMs < r2.finMs && r2.inicioMs < r1.finMs
}

export function encontrarIndicesSuperpuestos(bloques = []) {
  const solapados = new Set()
  const horasIguales = new Set()

  for (let i = 0; i < bloques.length; i++) {
    const ri = obtenerRangoBloque(bloques[i])
    if (ri?.horasIguales) {
      horasIguales.add(i)
    }
    for (let j = i + 1; j < bloques.length; j++) {
      if (bloquesSeSuperponen(bloques[i], bloques[j])) {
        solapados.add(i)
        solapados.add(j)
      }
    }
  }

  return { solapados, horasIguales }
}

export function esPlanillaVencida(planilla, ahora = new Date()) {
  if (!planilla) return false
  if (planilla.vencida) return true
  if (!planilla.fecha_fin) return false
  return hoyISO(ahora) > String(planilla.fecha_fin).slice(0, 10)
}

export function esPlanillaBloqueada(planilla, ahora = new Date()) {
  if (!planilla) return false
  return Boolean(
    planilla.bloqueada ||
    planilla.estado === 'CERRADA' ||
    esPlanillaVencida(planilla, ahora)
  )
}

export function esBloqueVencido(bloque, planilla, ahora = new Date()) {
  if (!bloque) return false
  if (esPlanillaBloqueada(planilla, ahora)) return true
  if (bloque.vencido || bloque.estado === 'CERRADA') return true
  const rango = obtenerRangoBloque(bloque)
  if (!rango) return false
  return ahora.getTime() >= rango.finMs
}

export function bloqueSeSuperponeConMisTurnos(bloque, planillas = [], rutUsuario) {
  if (!bloque || !rutUsuario) return false
  for (const pl of planillas) {
    for (const otro of pl.bloques || []) {
      if (otro.id === bloque.id) continue
      const inscrito = (otro.anotados || []).some((a) => a.rut === rutUsuario)
      if (inscrito && bloquesSeSuperponen(bloque, otro)) {
        return true
      }
    }
  }
  return false
}
