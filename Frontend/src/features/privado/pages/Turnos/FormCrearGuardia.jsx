import { useState, useEffect } from 'react'
import { IconoCerrar, IconoCheck, IconoCalendario } from '../../../../components/ui/Icono'
import {
  formatearISO,
  hoyISO,
  sumarDiasISO,
  bloquesSeSuperponen,
  encontrarIndicesSuperpuestos,
} from './horariosGuardia'

const TAREAS_SUGERIDAS = [
  'Revisión de material mayor y menor',
  'Control de equipos de respiración autónoma',
  'Limpieza y orden del cuartel',
  'Verificación de combustible de unidades',
]

const FRANJAS_DIURNO = [
  { hora_inicio: '09:30', hora_fin: '13:30', cupos: 4 },
  { hora_inicio: '13:30', hora_fin: '17:30', cupos: 4 },
  { hora_inicio: '17:30', hora_fin: '21:30', cupos: 4 },
]

export default function FormCrearGuardia({ rutActual, encargados = [], onCrear, onCerrar }) {
  const inicioInicial = hoyISO()
  const finInicial = sumarDiasISO(inicioInicial, 4)

  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [fechaInicio, setFechaInicio] = useState(inicioInicial)
  const [fechaFin, setFechaFin] = useState(finInicial)
  const [tipo, setTipo] = useState('nocturno')

  const [encargadoRut, setEncargadoRut] = useState(() => {
    if (!encargados.length) return ''
    const yo = encargados.find((e) => e.rut === rutActual)
    return yo?.rut || encargados[0]?.rut || ''
  })

  useEffect(() => {
    if (!encargadoRut && encargados.length > 0) {
      const yo = encargados.find((e) => e.rut === rutActual)
      setEncargadoRut(yo?.rut || encargados[0]?.rut || '')
    }
  }, [encargados, encargadoRut, rutActual])

  const crearBloqueVacio = (fechaRef, tipoRef) => ({
    fecha: fechaRef || fechaInicio || hoyISO(),
    hora_inicio: tipoRef === 'nocturno' ? '21:30' : '09:30',
    hora_fin: tipoRef === 'nocturno' ? '09:30' : '13:30',
    cupos: tipoRef === 'nocturno' ? 6 : 4,
  })

  const [bloques, setBloques] = useState(() => [crearBloqueVacio(inicioInicial, 'nocturno')])

  const [tareas, setTareas] = useState(
    TAREAS_SUGERIDAS.map((t) => ({ texto: t, incluida: true }))
  )
  const [tareaNueva, setTareaNueva] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  const cambiarFechaInicio = (nuevaFecha) => {
    setFechaInicio(nuevaFecha)
    if (nuevaFecha && (!fechaFin || fechaFin < nuevaFecha)) {
      setFechaFin(sumarDiasISO(nuevaFecha, 4))
    }
    setError('')
  }

  const cambiarTipo = (nuevoTipo) => {
    setTipo(nuevoTipo)
    // Si solo hay un bloque con los horarios por defecto, adaptarlo al nuevo tipo
    setBloques((prev) =>
      prev.map((b) => {
        if (nuevoTipo === 'nocturno' && b.hora_inicio === '09:30' && b.hora_fin === '13:30') {
          return { ...b, hora_inicio: '21:30', hora_fin: '09:30', cupos: 6 }
        }
        if (nuevoTipo === 'diurno' && b.hora_inicio === '21:30' && b.hora_fin === '09:30') {
          return { ...b, hora_inicio: '09:30', hora_fin: '13:30', cupos: 4 }
        }
        return b
      })
    )
    setError('')
  }

  const generarBloquesRango = () => {
    if (!fechaInicio || !fechaFin) {
      setError('Selecciona la fecha de inicio y término antes de generar bloques.')
      return
    }
    if (fechaFin < fechaInicio) {
      setError('La fecha de término no puede ser anterior a la de inicio.')
      return
    }

    const inicio = new Date(`${fechaInicio}T00:00:00`)
    const fin = new Date(`${fechaFin}T00:00:00`)
    const diffDias = Math.floor((fin - inicio) / 86400000) + 1

    if (diffDias > 14) {
      setError('Para generar bloques automáticamente el rango máximo es de 14 días.')
      return
    }

    const generados = []
    for (let i = 0; i < diffDias; i++) {
      const f = new Date(inicio)
      f.setDate(inicio.getDate() + i)
      const iso = formatearISO(f)
      if (tipo === 'nocturno') {
        generados.push({
          fecha: iso,
          hora_inicio: '21:30',
          hora_fin: '09:30',
          cupos: 6,
        })
      } else {
        for (const franja of FRANJAS_DIURNO) {
          generados.push({
            fecha: iso,
            hora_inicio: franja.hora_inicio,
            hora_fin: franja.hora_fin,
            cupos: franja.cupos,
          })
        }
      }
    }

    setBloques(generados)
    setError('')
  }

  // --- Bloques ---
  const cambiarBloque = (i, campo, valor) => {
    setBloques((prev) =>
      prev.map((b, idx) => (idx === i ? { ...b, [campo]: valor } : b))
    )
    setError('')
  }

  const buscarSiguienteBloqueLibre = () => {
    const inicioStr = fechaInicio || hoyISO()
    const finStr = fechaFin && fechaFin >= inicioStr ? fechaFin : inicioStr
    const inicioDate = new Date(`${inicioStr}T00:00:00`)
    const finDate = new Date(`${finStr}T00:00:00`)
    const totalDias = Math.min(Math.max(Math.floor((finDate - inicioDate) / 86400000) + 1, 1), 31)

    const ultimaFecha = bloques.length > 0 ? bloques[bloques.length - 1].fecha : inicioStr
    const fechasOrdenadas = []
    for (let i = 0; i < totalDias; i++) {
      fechasOrdenadas.push(sumarDiasISO(inicioStr, i))
    }
    const idxUltima = fechasOrdenadas.indexOf(ultimaFecha)
    const ordenBusqueda = idxUltima >= 0
      ? [...fechasOrdenadas.slice(idxUltima), ...fechasOrdenadas.slice(0, idxUltima)]
      : fechasOrdenadas

    for (const fIso of ordenBusqueda) {
      const opciones = tipo === 'nocturno'
        ? [{ hora_inicio: '21:30', hora_fin: '09:30', cupos: 6 }]
        : FRANJAS_DIURNO

      for (const op of opciones) {
        const candidato = { fecha: fIso, ...op }
        const choca = bloques.some((b) => bloquesSeSuperponen(b, candidato))
        if (!choca) return candidato
      }
    }
    return null
  }

  const agregarBloque = () => {
    const libre = buscarSiguienteBloqueLibre()
    if (libre) {
      setBloques((prev) => [...prev, libre])
      setError('')
      return
    }
    const baseFecha = fechaFin || fechaInicio || hoyISO()
    setBloques((prev) => [...prev, crearBloqueVacio(baseFecha, tipo)])
    setError('No quedan horarios sugeridos libres en el rango. Ajusta la fecha o el horario del bloque.')
  }

  const quitarBloque = (i) => {
    setBloques((prev) => prev.filter((_, idx) => idx !== i))
    setError('')
  }

  const { solapados, horasIguales } = encontrarIndicesSuperpuestos(bloques)

  // --- Tareas ---
  const alternarTarea = (i) =>
    setTareas((prev) =>
      prev.map((t, idx) => (idx === i ? { ...t, incluida: !t.incluida } : t))
    )

  const agregarTarea = () => {
    const txt = tareaNueva.trim()
    if (!txt) return
    setTareas((prev) => [...prev, { texto: txt, incluida: true }])
    setTareaNueva('')
  }

  const crear = async () => {
    if (!titulo.trim() || !fechaInicio || !fechaFin) {
      setError('Completa el título, la fecha de inicio y la fecha de término.')
      return
    }
    if (fechaFin < fechaInicio) {
      setError('La fecha de término no puede ser anterior a la fecha de inicio.')
      return
    }
    if (bloques.length === 0) {
      setError('Agrega al menos un bloque de guardia.')
      return
    }
    if (bloques.some((b) => !b.fecha || !b.hora_inicio || !b.hora_fin || Number(b.cupos) < 1)) {
      setError('Cada bloque necesita fecha, hora de inicio, hora de término y al menos 1 cupo.')
      return
    }
    if (bloques.some((b) => b.fecha < fechaInicio || b.fecha > fechaFin)) {
      setError('Todos los bloques deben estar dentro del rango de fechas de la guardia.')
      return
    }
    if (horasIguales.size > 0) {
      setError('La hora de inicio y término de un bloque no pueden ser iguales.')
      return
    }
    if (solapados.size > 0) {
      setError('Los bloques no pueden superponerse en fecha y horario. Ajusta los bloques marcados.')
      return
    }

    const payload = {
      titulo: titulo.trim(),
      descripcion: descripcion.trim(),
      fecha_inicio: fechaInicio,
      fecha_fin: fechaFin,
      tipo,
      encargado_rut: encargadoRut || null,
      rut_creador: rutActual,
      tareas: tareas.filter((t) => t.incluida).map((t) => t.texto),
      bloques: bloques.map((b) => ({
        fecha: b.fecha,
        hora_inicio: b.hora_inicio,
        hora_fin: b.hora_fin,
        cupos: Number(b.cupos) || 1,
      })),
    }

    setEnviando(true)
    setError('')
    const resultado = await onCrear(payload)
    setEnviando(false)

    if (resultado && !resultado.ok) {
      setError(resultado.error || 'No se pudo crear la guardia en la base de datos.')
    }
  }

  return (
    <div className="modal-fondo" onClick={onCerrar}>
      <div
        className="form-guardia"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="form-guardia__head">
          <h2><IconoCalendario width={20} /> Nueva guardia</h2>
          <button className="form-guardia__cerrar" onClick={onCerrar} aria-label="Cerrar">
            <IconoCerrar width={20} />
          </button>
        </div>

        <div className="form-guardia__body">
          {/* Datos generales */}
          <div className="form-guardia__grid">
            <label className="campo-form campo-form--ancho">
              Título de la guardia *
              <input
                value={titulo}
                onChange={(e) => { setTitulo(e.target.value); setError('') }}
                placeholder="Ej: Guardia Nocturna · Semana 48"
              />
            </label>

            <label className="campo-form">
              Fecha de inicio *
              <input
                type="date"
                value={fechaInicio}
                onChange={(e) => cambiarFechaInicio(e.target.value)}
              />
            </label>

            <label className="campo-form">
              Fecha de término *
              <input
                type="date"
                min={fechaInicio || undefined}
                value={fechaFin}
                onChange={(e) => { setFechaFin(e.target.value); setError('') }}
              />
            </label>

            <label className="campo-form">
              Tipo
              <select value={tipo} onChange={(e) => cambiarTipo(e.target.value)}>
                <option value="nocturno">Nocturno</option>
                <option value="diurno">Diurno</option>
              </select>
            </label>

            <label className="campo-form">
              Encargado de turno (Teniente)
              <select value={encargadoRut} onChange={(e) => setEncargadoRut(e.target.value)}>
                {encargados.length > 0 ? (
                  encargados.map((enc) => (
                    <option key={enc.rut} value={enc.rut}>
                      {enc.rango} · {enc.nombre}
                    </option>
                  ))
                ) : (
                  <option value="">Sin tenientes activos</option>
                )}
              </select>
            </label>

            <label className="campo-form campo-form--ancho">
              Indicaciones / descripción (opcional)
              <input
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Ej: Guardia ordinaria con revisión de unidades"
              />
            </label>
          </div>

          {/* Bloques */}
          <div className="form-guardia__seccion">
            <div className="form-guardia__seccion-head">
              <h3>Bloques de la guardia</h3>
              <div className="form-guardia__seccion-btns">
                <button type="button" className="btn-mini" onClick={generarBloquesRango}>
                  Generar del rango
                </button>
                <button type="button" className="btn-mini" onClick={agregarBloque}>
                  + Agregar bloque
                </button>
              </div>
            </div>

            <div className="guardia-bloque guardia-bloque--header">
              <span>Fecha *</span>
              <span>Inicio *</span>
              <span>Término *</span>
              <span>Cupos</span>
              <span />
            </div>

            {bloques.map((b, i) => {
              const conError = solapados.has(i) || horasIguales.has(i)
              return (
                <div className={`guardia-bloque ${conError ? 'guardia-bloque--solapado' : ''}`} key={i}>
                  <input
                    className="guardia-bloque__fecha"
                    type="date"
                    min={fechaInicio || undefined}
                    max={fechaFin || undefined}
                    value={b.fecha}
                    onChange={(e) => cambiarBloque(i, 'fecha', e.target.value)}
                    aria-label="Fecha del bloque"
                  />
                  <input
                    className="guardia-bloque__hora"
                    type="time"
                    value={b.hora_inicio}
                    onChange={(e) => cambiarBloque(i, 'hora_inicio', e.target.value)}
                    aria-label="Hora de inicio"
                  />
                  <input
                    className="guardia-bloque__hora"
                    type="time"
                    value={b.hora_fin}
                    onChange={(e) => cambiarBloque(i, 'hora_fin', e.target.value)}
                    aria-label="Hora de término"
                  />
                  <input
                    className="guardia-bloque__cupos"
                    type="number"
                    min={1}
                    value={b.cupos}
                    onChange={(e) => cambiarBloque(i, 'cupos', e.target.value)}
                    aria-label="Cupos"
                  />
                  {bloques.length > 1 ? (
                    <button
                      type="button"
                      className="guardia-bloque__quitar"
                      onClick={() => quitarBloque(i)}
                      aria-label="Quitar bloque"
                    >
                      <IconoCerrar width={15} />
                    </button>
                  ) : (
                    <span />
                  )}
                </div>
              )
            })}

            {(solapados.size > 0 || horasIguales.size > 0) && (
              <p className="guardia-bloque__aviso">
                {horasIguales.size > 0
                  ? 'Hay bloques con la misma hora de inicio y término.'
                  : 'Hay bloques que se superponen en fecha y horario. Ajusta los marcados en rojo.'}
              </p>
            )}
          </div>

          {/* Tareas correspondientes */}
          <div className="form-guardia__seccion">
            <div className="form-guardia__seccion-head">
              <h3>Tareas correspondientes</h3>
            </div>
            <ul className="guardia-tareas">
              {tareas.map((t, i) => (
                <li key={i} className={t.incluida ? 'guardia-tarea--on' : ''}>
                  <button
                    type="button"
                    className="guardia-tarea__check"
                    onClick={() => alternarTarea(i)}
                    aria-label={t.incluida ? 'Quitar tarea' : 'Incluir tarea'}
                  >
                    {t.incluida ? <IconoCheck width={14} /> : <i />}
                  </button>
                  <span>{t.texto}</span>
                </li>
              ))}
            </ul>
            <div className="guardia-tarea-nueva">
              <input
                value={tareaNueva}
                onChange={(e) => setTareaNueva(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    agregarTarea()
                  }
                }}
                placeholder="Agregar otra tarea..."
              />
              <button type="button" className="btn-mini" onClick={agregarTarea}>Agregar</button>
            </div>
          </div>

          {error && <p className="form-guardia__error">{error}</p>}
        </div>

        <div className="form-guardia__acciones">
          <button type="button" className="btn btn-fantasma" onClick={onCerrar} disabled={enviando}>
            Cancelar
          </button>
          <button type="button" className="btn btn-primario" onClick={crear} disabled={enviando}>
            <IconoCheck width={16} /> {enviando ? 'Creando...' : 'Crear guardia'}
          </button>
        </div>
      </div>
    </div>
  )
}
