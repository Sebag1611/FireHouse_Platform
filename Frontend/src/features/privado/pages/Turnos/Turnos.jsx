import { useState, useEffect, useCallback, useRef } from 'react'
import { useSesion } from '../../context/SesionContext'
import {
  IconoCalendario, IconoCheck, IconoOjo, IconoCandado,
  IconoLapiz, IconoPersona, IconoBasura, IconoDescargaPDF,
  IconoAlerta, IconoCerrar,
} from '../../../../components/ui/Icono'
import FormCrearGuardia from './FormCrearGuardia'
import ModalConfirmacionTurno from './ModalConfirmacionTurno'
import { descargarTurnoPDF } from './descargarTurnoPDF'
import {
  bloquesSeSuperponen,
  bloqueSeSuperponeConMisTurnos,
  esBloqueVencido,
  esPlanillaBloqueada,
  esPlanillaVencida,
  obtenerRangoBloque,
} from './horariosGuardia'
import '../../estilos-panel.css'
import './Turnos.css'

function formatearFechaBloque(iso) {
  if (!iso) return ''
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  const txt = d.toLocaleDateString('es-CL', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
  })
  return txt.charAt(0).toUpperCase() + txt.slice(1)
}

function formatearRangoFechas(inicio, fin) {
  if (!inicio || !fin) return ''
  const fmt = (iso) => {
    const d = new Date(`${iso.slice(0, 10)}T00:00:00`)
    if (Number.isNaN(d.getTime())) return iso
    return d.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' })
  }
  return `Del ${fmt(inicio)} al ${fmt(fin)}`
}

export default function Turnos() {
  const { rut, rango, tipo } = useSesion()
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

  const rangoActual = rango ? rango.toLowerCase() : ''
  const tipoActual = tipo ? tipo.toLowerCase() : ''

  const esMando = ['capitán', 'capitan', 'director', 'directora', 'teniente'].some(
    (rol) => rangoActual.includes(rol) || tipoActual.includes(rol)
  )

  const puedeCrearGuardia = esMando
  const puedeConfigurar = esMando
  const puedeMarcar = tipoActual !== 'aspirante'

  const [planillas, setPlanillas] = useState([])
  const [encargados, setEncargados] = useState([])
  const [cargando, setCargando] = useState(true)
  const [errorCarga, setErrorCarga] = useState('')
  const [editando, setEditando] = useState(null)
  const [creandoGuardia, setCreandoGuardia] = useState(false)
  const [procesandoBloque, setProcesandoBloque] = useState(null)
  const [confirmacion, setConfirmacion] = useState(null)
  const [procesandoModal, setProcesandoModal] = useState(false)
  const [toast, setToast] = useState(null)
  const [ahora, setAhora] = useState(() => new Date())
  const timerToastRef = useRef(null)

  const mostrarToast = useCallback((mensaje, tipoToast = 'exito') => {
    if (timerToastRef.current) clearTimeout(timerToastRef.current)
    setToast({ mensaje, tipo: tipoToast })
    timerToastRef.current = setTimeout(() => {
      setToast(null)
    }, 3500)
  }, [])

  useEffect(() => {
    const intervalo = setInterval(() => {
      setAhora(new Date())
    }, 30000)
    return () => {
      clearInterval(intervalo)
      if (timerToastRef.current) clearTimeout(timerToastRef.current)
    }
  }, [])

  const cargarDatos = useCallback(async () => {
    try {
      setCargando(true)
      setErrorCarga('')

      const [resGuardias, resPersonal] = await Promise.allSettled([
        fetch(`${API_URL}/api/Administracion/guardias/listar/`),
        fetch(`${API_URL}/api/Administracion/Personal/listar/`),
      ])

      if (resGuardias.status === 'fulfilled' && resGuardias.value.ok) {
        const dataGuardias = await resGuardias.value.json()
        setPlanillas(Array.isArray(dataGuardias) ? dataGuardias : [])
      } else {
        setErrorCarga('No se pudieron cargar las planillas de guardia desde el servidor.')
      }

      if (resPersonal.status === 'fulfilled' && resPersonal.value.ok) {
        const dataPersonal = await resPersonal.value.json()
        const tenientesActivos = (Array.isArray(dataPersonal) ? dataPersonal : [])
          .filter(
            (p) =>
              p.tipo_usuario === 'Bombero' &&
              p.estado !== 'inactivo' &&
              (p.rango || '').toLowerCase().includes('teniente')
          )
          .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''))
        setEncargados(tenientesActivos)
      }
    } catch (error) {
      console.error('Error al cargar turnos:', error)
      setErrorCarga('Error de conexión con el servidor.')
    } finally {
      setCargando(false)
    }
  }, [API_URL])

  useEffect(() => {
    cargarDatos()
  }, [cargarDatos])

  const crearGuardia = async (payload) => {
    try {
      const respuesta = await fetch(`${API_URL}/api/Administracion/guardias/crear/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await respuesta.json().catch(() => ({}))
      if (!respuesta.ok) {
        return { ok: false, error: data.error || 'No se pudo crear la guardia.' }
      }

      if (data.data) {
        setPlanillas((prev) => [data.data, ...prev])
      } else {
        await cargarDatos()
      }
      setCreandoGuardia(false)
      mostrarToast('Planilla de guardia creada correctamente.')
      return { ok: true }
    } catch (error) {
      console.error('Error al crear guardia:', error)
      return { ok: false, error: 'Error de conexión al guardar la guardia.' }
    }
  }

  const ejecutarDesinscripcion = async (idPlanilla, bloque) => {
    try {
      setProcesandoModal(true)
      setProcesandoBloque(bloque.id)
      const respuesta = await fetch(`${API_URL}/api/Administracion/guardias/desinscribir/`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_guardia: bloque.id,
          rut_bombero: rut,
        }),
      })
      const data = await respuesta.json().catch(() => ({}))
      if (!respuesta.ok) {
        mostrarToast(data.error || 'No se pudo anular la inscripción.', 'error')
        return
      }

      setPlanillas((prev) =>
        prev.map((pl) => {
          if (pl.id !== idPlanilla) return pl
          return {
            ...pl,
            bloques: pl.bloques.map((b) =>
              b.id === bloque.id
                ? { ...b, anotados: data.anotados || [], estado: data.estado || b.estado }
                : b
            ),
          }
        })
      )
      setConfirmacion(null)
      mostrarToast('Inscripción en el bloque anulada correctamente.')
    } catch (error) {
      console.error('Error al desinscribirse de guardia:', error)
      mostrarToast('Error de conexión al anular la inscripción.', 'error')
    } finally {
      setProcesandoBloque(null)
      setProcesandoModal(false)
    }
  }

  const alternarBloque = async (idPlanilla, bloque) => {
    if (!puedeMarcar || procesandoBloque === bloque.id) return

    const planilla = planillas.find((pl) => pl.id === idPlanilla)
    if (esPlanillaBloqueada(planilla, ahora)) {
      mostrarToast('Esta planilla superó su fecha límite y se encuentra bloqueada.', 'error')
      return
    }
    if (esBloqueVencido(bloque, planilla, ahora)) {
      mostrarToast('Este bloque ya finalizó y se encuentra bloqueado.', 'error')
      return
    }

    const anotados = bloque.anotados || []
    const inscritoYo = anotados.some((a) => a.rut === rut)
    const cerrado = bloque.estado === 'CERRADA' || anotados.length >= bloque.cupos

    if (inscritoYo) {
      setConfirmacion({
        variante: 'desinscribir',
        titulo: '¿Anular tu turno de guardia?',
        subtitulo: `${formatearFechaBloque(bloque.fecha)} · ${bloque.horario}`,
        detalle: 'Se liberará tu cupo en este bloque para que otro voluntario pueda cubrirlo.',
        textoConfirmar: 'Sí, anular turno',
        textoCancelar: 'Mantener turno',
        onConfirmar: () => ejecutarDesinscripcion(idPlanilla, bloque),
      })
      return
    }

    if (cerrado) return

    if (bloqueSeSuperponeConMisTurnos(bloque, planillas, rut)) {
      mostrarToast('Ya estás inscrito en otro bloque que se superpone con este horario.', 'error')
      return
    }

    try {
      setProcesandoBloque(bloque.id)
      const respuesta = await fetch(`${API_URL}/api/Administracion/guardias/inscribir/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_guardia: bloque.id,
          rut_bombero: rut,
        }),
      })
      const data = await respuesta.json().catch(() => ({}))
      if (!respuesta.ok) {
        mostrarToast(data.error || 'No se pudo registrar la inscripción.', 'error')
        return
      }

      setPlanillas((prev) =>
        prev.map((pl) => {
          if (pl.id !== idPlanilla) return pl
          return {
            ...pl,
            bloques: pl.bloques.map((b) =>
              b.id === bloque.id
                ? { ...b, anotados: data.anotados || [], estado: data.estado || b.estado }
                : b
            ),
          }
        })
      )
      mostrarToast(`Turno confirmado: ${formatearFechaBloque(bloque.fecha)} (${bloque.horario}).`)
    } catch (error) {
      console.error('Error al inscribirse en guardia:', error)
      mostrarToast('Error de conexión al registrar tu turno.', 'error')
    } finally {
      setProcesandoBloque(null)
    }
  }

  const cambiarEncargado = async (idPlanilla, nuevoEncargadoRut) => {
    try {
      const respuesta = await fetch(`${API_URL}/api/Administracion/guardias/${idPlanilla}/encargado/`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rut_solicitante: rut,
          encargado_rut: nuevoEncargadoRut,
        }),
      })
      const data = await respuesta.json().catch(() => ({}))
      if (!respuesta.ok) {
        mostrarToast(data.error || 'No se pudo actualizar el encargado.', 'error')
        return
      }

      setPlanillas((prev) =>
        prev.map((pl) =>
          pl.id === idPlanilla
            ? {
                ...pl,
                encargado_rut: nuevoEncargadoRut,
                encargado: data.encargado || pl.encargado,
              }
            : pl
        )
      )
      mostrarToast('Encargado de turno actualizado.')
    } catch (error) {
      console.error('Error al cambiar encargado:', error)
      mostrarToast('Error de conexión al actualizar el encargado.', 'error')
    }
  }

  const guardarBloque = async (idPlanilla, idBloque, cambios) => {
    try {
      const respuesta = await fetch(`${API_URL}/api/Administracion/guardias/bloque/${idBloque}/editar/`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rut_solicitante: rut,
          ...cambios,
        }),
      })
      const data = await respuesta.json().catch(() => ({}))
      if (!respuesta.ok) {
        const msg = data.error || 'No se pudo actualizar el bloque.'
        mostrarToast(msg, 'error')
        return { ok: false, error: msg }
      }

      setPlanillas((prev) =>
        prev.map((pl) => {
          if (pl.id !== idPlanilla) return pl
          return {
            ...pl,
            bloques: pl.bloques.map((b) =>
              b.id === idBloque
                ? {
                    ...b,
                    fecha: data.fecha || b.fecha,
                    hora_inicio: data.hora_inicio || b.hora_inicio,
                    hora_fin: data.hora_fin || b.hora_fin,
                    horario: data.horario || b.horario,
                    cupos: data.cupos ?? b.cupos,
                    estado: data.estado || b.estado,
                  }
                : b
            ),
          }
        })
      )
      setEditando(null)
      mostrarToast('Bloque actualizado correctamente.')
      return { ok: true }
    } catch (error) {
      console.error('Error al editar bloque:', error)
      const msg = 'Error de conexión al guardar cambios del bloque.'
      mostrarToast(msg, 'error')
      return { ok: false, error: msg }
    }
  }

  const ejecutarEliminarPlanilla = async (idPlanilla) => {
    try {
      setProcesandoModal(true)
      const respuesta = await fetch(
        `${API_URL}/api/Administracion/guardias/${idPlanilla}/eliminar/?rut=${encodeURIComponent(rut)}`,
        { method: 'DELETE' }
      )
      if (!respuesta.ok) {
        const data = await respuesta.json().catch(() => ({}))
        mostrarToast(data.error || 'No se pudo eliminar la planilla.', 'error')
        return
      }
      setPlanillas((prev) => prev.filter((pl) => pl.id !== idPlanilla))
      setConfirmacion(null)
      mostrarToast('Planilla de guardia eliminada.')
    } catch (error) {
      console.error('Error al eliminar planilla:', error)
      mostrarToast('Error de conexión al eliminar la planilla.', 'error')
    } finally {
      setProcesandoModal(false)
    }
  }

  const eliminarPlanilla = (planilla) => {
    setConfirmacion({
      variante: 'eliminar',
      titulo: '¿Eliminar planilla de guardia?',
      subtitulo: `${planilla.titulo} · ${formatearRangoFechas(planilla.fecha_inicio, planilla.fecha_fin)}`,
      detalle: 'Se eliminarán todos sus bloques, inscripciones y tareas de forma permanente.',
      textoConfirmar: 'Sí, eliminar turno',
      textoCancelar: 'Cancelar',
      onConfirmar: () => ejecutarEliminarPlanilla(planilla.id),
    })
  }

  const ejecutarEliminarBloque = async (idPlanilla, idBloque) => {
    try {
      setProcesandoModal(true)
      const respuesta = await fetch(
        `${API_URL}/api/Administracion/guardias/bloque/${idBloque}/eliminar/?rut=${encodeURIComponent(rut)}`,
        { method: 'DELETE' }
      )
      if (!respuesta.ok) {
        const data = await respuesta.json().catch(() => ({}))
        mostrarToast(data.error || 'No se pudo eliminar el bloque.', 'error')
        return
      }
      setPlanillas((prev) =>
        prev.map((pl) =>
          pl.id === idPlanilla
            ? { ...pl, bloques: pl.bloques.filter((b) => b.id !== idBloque) }
            : pl
        )
      )
      setConfirmacion(null)
      mostrarToast('Bloque eliminado correctamente.')
    } catch (error) {
      console.error('Error al eliminar bloque:', error)
      mostrarToast('Error de conexión al eliminar el bloque.', 'error')
    } finally {
      setProcesandoModal(false)
    }
  }

  const eliminarBloque = (idPlanilla, bloque) => {
    setConfirmacion({
      variante: 'eliminar',
      titulo: '¿Eliminar este bloque?',
      subtitulo: `${formatearFechaBloque(bloque.fecha)} · ${bloque.horario}`,
      detalle: 'Se quitará este bloque y las inscripciones asociadas de la planilla.',
      textoConfirmar: 'Sí, eliminar bloque',
      textoCancelar: 'Cancelar',
      onConfirmar: () => ejecutarEliminarBloque(idPlanilla, bloque.id),
    })
  }

  const eliminarTarea = async (idPlanilla, tarea) => {
    try {
      const respuesta = await fetch(
        `${API_URL}/api/Administracion/guardias/tarea/${tarea.id}/eliminar/?rut=${encodeURIComponent(rut)}`,
        { method: 'DELETE' }
      )
      if (!respuesta.ok) {
        const data = await respuesta.json().catch(() => ({}))
        mostrarToast(data.error || 'No se pudo eliminar la tarea.', 'error')
        return
      }
      setPlanillas((prev) =>
        prev.map((pl) =>
          pl.id === idPlanilla
            ? { ...pl, tareas: pl.tareas.filter((t) => t.id !== tarea.id) }
            : pl
        )
      )
      mostrarToast('Tarea eliminada.')
    } catch (error) {
      console.error('Error al eliminar tarea:', error)
      mostrarToast('Error de conexión al eliminar la tarea.', 'error')
    }
  }

  const descargarPDF = (planilla) => {
    if (!puedeConfigurar) return
    const abierta = descargarTurnoPDF(planilla, planilla.encargado)
    if (abierta === false) {
      mostrarToast('Habilita las ventanas emergentes en tu navegador para descargar el PDF.', 'error')
    }
  }

  return (
    <>
      <div className="vista-head">
        <h1>Turnos y Guardias</h1>
        <p>Planillas de toma de guardias conectadas en tiempo real. Selecciona los bloques disponibles para cubrir tu turno.</p>
      </div>

      {puedeCrearGuardia && (
        <div className="turnos-acciones">
          <button className="btn btn-primario" onClick={() => setCreandoGuardia(true)}>
            <IconoCalendario width={16} /> Crear nueva guardia
          </button>
        </div>
      )}

      {puedeMarcar ? (
        <div className="nota-info">
          <IconoCheck width={18} />
          Anótate en los bloques que puedas cubrir. Al completarse los cupos, el bloque se cierra y se muestran los seleccionados.
        </div>
      ) : (
        <div className="nota-info">
          <IconoOjo width={18} />
          Tu rango <strong>&nbsp;visualiza&nbsp;</strong> las planillas; no requiere marcar asistencia.
        </div>
      )}

      {errorCarga && (
        <div className="panel-box" style={{ color: 'var(--rojo-claro)' }}>
          {errorCarga}
        </div>
      )}

      {cargando ? (
        <div className="panel-box">Cargando planillas de guardia...</div>
      ) : planillas.length === 0 ? (
        <div className="panel-box">
          No hay planillas de guardia registradas en este momento.
        </div>
      ) : (
        planillas.map((pl) => {
          const subtitulo = formatearRangoFechas(pl.fecha_inicio, pl.fecha_fin)
          const encargadoRutActual = pl.encargado_rut || pl.encargado?.rut || ''
          const encargadoTexto = pl.encargado
            ? `${pl.encargado.rango ? `${pl.encargado.rango} · ` : ''}${pl.encargado.nombre}`
            : 'Sin asignar'
          const planillaVencida = esPlanillaVencida(pl, ahora)
          const planillaBloqueada = esPlanillaBloqueada(pl, ahora)

          return (
            <section className={`planilla ${planillaBloqueada ? 'planilla--bloqueada' : ''}`} key={pl.id}>
              <header className="planilla__head">
                <div>
                  <h2>{pl.titulo}</h2>
                  <span className="planilla__sub"><IconoCalendario width={14} /> {subtitulo}</span>
                </div>
                <div className="planilla__tags">
                  {planillaBloqueada && (
                    <span className="planilla__tag planilla__tag--bloqueada">
                      <IconoCandado width={12} /> {planillaVencida ? 'Plazo finalizado' : 'Cerrada'}
                    </span>
                  )}
                  <span className={`planilla__tag planilla__tag--${pl.tipo}`}>
                    {pl.tipo === 'nocturno' ? 'Nocturno' : 'Diurno'}
                  </span>
                </div>
              </header>

              {puedeConfigurar && (
                <div className="planilla__acciones">
                  <button className="btn-mini" onClick={() => descargarPDF(pl)} title="Descargar turno como PDF">
                    <IconoDescargaPDF width={14} /> Descargar PDF
                  </button>
                  <button className="btn-mini btn-mini--peligro" onClick={() => eliminarPlanilla(pl)} title="Eliminar turno">
                    <IconoBasura width={14} /> Eliminar turno
                  </button>
                </div>
              )}

              {planillaBloqueada && (
                <div className="planilla__bloqueada-aviso">
                  <IconoCandado width={15} />
                  <span>
                    {planillaVencida
                      ? 'Esta planilla superó su fecha límite y se encuentra bloqueada para nuevas inscripciones o cambios.'
                      : 'Esta planilla se encuentra cerrada.'}
                  </span>
                </div>
              )}

              {pl.descripcion && <p className="planilla__plazo">{pl.descripcion}</p>}

              <div className="planilla__encargado">
                <span className="planilla__encargado-rotulo"><IconoPersona width={15} /> Encargado de turno</span>
                {puedeConfigurar && !planillaBloqueada && encargados.length > 0 ? (
                  <select
                    value={encargados.some((enc) => enc.rut === encargadoRutActual) ? encargadoRutActual : ''}
                    onChange={(e) => e.target.value && cambiarEncargado(pl.id, e.target.value)}
                    className="planilla__encargado-select"
                  >
                    {!encargados.some((enc) => enc.rut === encargadoRutActual) && (
                      <option value="">Seleccionar teniente...</option>
                    )}
                    {encargados.map((enc) => (
                      <option key={enc.rut} value={enc.rut}>{enc.rango} · {enc.nombre}</option>
                    ))}
                  </select>
                ) : (
                  <strong className="planilla__encargado-nombre">{encargadoTexto}</strong>
                )}
              </div>

              {pl.tareas && pl.tareas.length > 0 && (
                <div className="planilla__tareas">
                  <span className="planilla__tareas-rotulo"><IconoCheck width={14} /> Tareas de la guardia</span>
                  <ul>
                    {pl.tareas.map((t) => (
                      <li key={t.id}>
                        <span>{t.texto}</span>
                        {puedeConfigurar && !planillaBloqueada && (
                          <button
                            className="planilla__tarea-quitar"
                            onClick={() => eliminarTarea(pl.id, t)}
                            aria-label="Eliminar tarea"
                          >
                            <IconoBasura width={13} />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <ul className="bloques">
                {(pl.bloques || []).map((b) => {
                  const listaAnotados = b.anotados || []
                  const anotados = listaAnotados.length
                  const inscritoYo = listaAnotados.some((a) => a.rut === rut)
                  const cerradoPorCupo = b.estado === 'CERRADA' || anotados >= b.cupos
                  const vencido = esBloqueVencido(b, pl, ahora)
                  const seSuperponeConMio =
                    !inscritoYo &&
                    !cerradoPorCupo &&
                    !vencido &&
                    bloqueSeSuperponeConMisTurnos(b, planillas, rut)
                  const cerrado = cerradoPorCupo || vencido
                  const porcentaje = b.cupos > 0 ? Math.min(Math.round((anotados / b.cupos) * 100), 100) : 0
                  const enEdicion = editando && editando.planillaId === pl.id && editando.bloqueId === b.id
                  const interactivo =
                    puedeMarcar &&
                    !planillaBloqueada &&
                    !vencido &&
                    ((!cerradoPorCupo && !seSuperponeConMio) || inscritoYo)

                  if (enEdicion) {
                    return (
                      <li key={b.id} className="bloque bloque--editando">
                        <FormEdicionBloque
                          bloque={b}
                          planilla={pl}
                          otrosBloques={(pl.bloques || []).filter((ob) => ob.id !== b.id)}
                          onGuardar={(cambios) => guardarBloque(pl.id, b.id, cambios)}
                          onCancelar={() => setEditando(null)}
                        />
                      </li>
                    )
                  }

                  return (
                    <li
                      key={b.id}
                      className={`bloque ${inscritoYo ? 'bloque--mio' : ''} ${cerrado ? 'bloque--cerrado' : ''} ${vencido ? 'bloque--vencido' : ''} ${seSuperponeConMio ? 'bloque--solapado' : ''} ${interactivo ? 'bloque--marcable' : ''}`}
                      onClick={() => interactivo && alternarBloque(pl.id, b)}
                      role={interactivo ? 'button' : undefined}
                      tabIndex={interactivo ? 0 : undefined}
                      onKeyDown={(e) => interactivo && e.key === 'Enter' && alternarBloque(pl.id, b)}
                      title={seSuperponeConMio ? 'Ya estás inscrito en un turno que se superpone con este horario' : undefined}
                    >
                      <span className="bloque__check">
                        {inscritoYo ? <IconoCheck width={15} /> : (cerrado || seSuperponeConMio) ? <IconoCandado width={14} /> : <i />}
                      </span>
                      <div className="bloque__info">
                        <div className="bloque__titulo">
                          <span className="bloque__dia">{formatearFechaBloque(b.fecha)}</span>
                          <span className="bloque__horario">{b.horario}</span>
                          {inscritoYo && <span className="bloque__mio-tag">Tu turno</span>}
                          {vencido ? (
                            <span className="bloque__bloqueado-tag"><IconoCandado width={11} /> Bloqueado</span>
                          ) : cerradoPorCupo ? (
                            <span className="bloque__cerrado-tag">Completo</span>
                          ) : seSuperponeConMio ? (
                            <span className="bloque__solapado-tag">Horario ocupado</span>
                          ) : null}
                        </div>
                        <div className="bloque__barra">
                          <div className={`bloque__relleno ${cerrado ? 'bloque__relleno--lleno' : ''}`} style={{ width: `${porcentaje}%` }} />
                        </div>
                        {cerrado && listaAnotados.length > 0 && (
                          <ul className="bloque__seleccionados">
                            {listaAnotados.slice(0, b.cupos).map((a) => (
                              <li key={a.rut}><IconoCheck width={12} /> {a.nombre}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                      <span className="bloque__conteo">{anotados}/{b.cupos}</span>
                      {puedeConfigurar && !planillaBloqueada && (
                        <span className="bloque__acciones">
                          <button
                            className="bloque__editar"
                            onClick={(e) => { e.stopPropagation(); setEditando({ planillaId: pl.id, bloqueId: b.id }) }}
                            aria-label="Editar bloque"
                            title="Editar fecha, horario y cupos"
                          >
                            <IconoLapiz width={15} />
                          </button>
                          <button
                            className="bloque__eliminar"
                            onClick={(e) => { e.stopPropagation(); eliminarBloque(pl.id, b) }}
                            aria-label="Eliminar bloque"
                            title="Eliminar este bloque"
                          >
                            <IconoBasura width={15} />
                          </button>
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })
      )}

      {creandoGuardia && (
        <FormCrearGuardia
          rutActual={rut}
          encargados={encargados}
          onCrear={crearGuardia}
          onCerrar={() => setCreandoGuardia(false)}
        />
      )}

      <ModalConfirmacionTurno
        abierta={Boolean(confirmacion)}
        variante={confirmacion?.variante}
        titulo={confirmacion?.titulo}
        subtitulo={confirmacion?.subtitulo}
        detalle={confirmacion?.detalle}
        textoConfirmar={confirmacion?.textoConfirmar}
        textoCancelar={confirmacion?.textoCancelar}
        procesando={procesandoModal}
        onConfirmar={confirmacion?.onConfirmar}
        onCancelar={() => !procesandoModal && setConfirmacion(null)}
      />

      {toast && (
        <div className={`turno-toast ${toast.tipo === 'error' ? 'turno-toast--error' : ''}`} role="status">
          <span className="turno-toast__icono">
            {toast.tipo === 'error' ? <IconoAlerta width={20} /> : <IconoCheck width={20} />}
          </span>
          <span className="turno-toast__texto">{toast.mensaje}</span>
          <button
            type="button"
            className="turno-toast__cerrar"
            onClick={() => setToast(null)}
            aria-label="Cerrar notificación"
          >
            <IconoCerrar width={15} />
          </button>
        </div>
      )}
    </>
  )
}

function FormEdicionBloque({ bloque, planilla, otrosBloques = [], onGuardar, onCancelar }) {
  const [fecha, setFecha] = useState(bloque.fecha || '')
  const [horaInicio, setHoraInicio] = useState(bloque.hora_inicio || '09:30')
  const [horaFin, setHoraFin] = useState(bloque.hora_fin || '13:30')
  const [cupos, setCupos] = useState(bloque.cupos)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const minCupos = Math.max(1, (bloque.anotados || []).length)

  const intentarGuardar = async () => {
    if (!fecha || !horaInicio || !horaFin || Number(cupos) < minCupos) {
      setError(`Completa fecha, horarios y al menos ${minCupos} cupo(s).`)
      return
    }
    if ((planilla?.fecha_inicio && fecha < planilla.fecha_inicio) || (planilla?.fecha_fin && fecha > planilla.fecha_fin)) {
      setError('La fecha debe estar dentro del rango de la planilla.')
      return
    }
    const candidato = { fecha, hora_inicio: horaInicio, hora_fin: horaFin }
    const rango = obtenerRangoBloque(candidato)
    if (rango?.horasIguales) {
      setError('La hora de inicio y término no pueden ser iguales.')
      return
    }
    if (otrosBloques.some((ob) => bloquesSeSuperponen(ob, candidato))) {
      setError('Este bloque se superpone en fecha y horario con otro bloque de la planilla.')
      return
    }

    setError('')
    setGuardando(true)
    const res = await onGuardar({ fecha, hora_inicio: horaInicio, hora_fin: horaFin, cupos: Number(cupos) })
    setGuardando(false)
    if (res && !res.ok && res.error) {
      setError(res.error)
    }
  }

  return (
    <div className="edicion-bloque">
      <div className="edicion-bloque__campos">
        <label>
          Fecha
          <input
            type="date"
            min={planilla?.fecha_inicio || undefined}
            max={planilla?.fecha_fin || undefined}
            value={fecha}
            onChange={(e) => { setFecha(e.target.value); setError('') }}
          />
        </label>
        <label>
          Hora inicio
          <input
            type="time"
            value={horaInicio}
            onChange={(e) => { setHoraInicio(e.target.value); setError('') }}
          />
        </label>
        <label>
          Hora término
          <input
            type="time"
            value={horaFin}
            onChange={(e) => { setHoraFin(e.target.value); setError('') }}
          />
        </label>
        <label>
          Cupos
          <input
            type="number"
            min={minCupos}
            value={cupos}
            onChange={(e) => { setCupos(Number(e.target.value)); setError('') }}
          />
        </label>
      </div>
      {error && <p className="edicion-bloque__error">{error}</p>}
      <div className="edicion-bloque__acciones">
        <button type="button" className="btn-mini" onClick={onCancelar} disabled={guardando}>Cancelar</button>
        <button
          type="button"
          className="btn-mini btn-mini--primario"
          onClick={intentarGuardar}
          disabled={guardando}
        >
          {guardando ? 'Guardando...' : 'Guardar'}
        </button>
      </div>
    </div>
  )
}
