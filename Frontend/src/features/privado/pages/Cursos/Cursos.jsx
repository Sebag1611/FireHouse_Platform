import { useState, useEffect, useCallback, useRef } from 'react'
import { useSesion } from '../../context/SesionContext'
import {
  IconoCurso, IconoCheck, IconoOjo, IconoCandado,
  IconoLapiz, IconoBasura, IconoPersona, IconoDescargaPDF,
  IconoAlerta, IconoCerrar,
} from '../../../../components/ui/Icono'
import FormCurso from './FormCurso'
import { descargarCursoPDF } from './descargarCursoPDF'
import '../../estilos-panel.css'
import './Cursos.css'

export default function Cursos() {
  const { nombreCompleto, rango, tipo, rut } = useSesion() 
  const API_URL = import.meta.env.VITE_API_URL;

  const rangoActual = rango ? rango.toLowerCase() : ''
  const tipoActual = tipo ? tipo.toLowerCase() : ''

  const esOficial = ['capitán', 'capitan', 'director', 'teniente'].includes(rangoActual) || ['capitán', 'capitan', 'director', 'teniente'].includes(tipoActual)

  const gestiona = esOficial      
  const puedeInscribirse = true 
  const veInscritos = esOficial 

  const [cursos, setCursos] = useState([])
  const [editando, setEditando] = useState(null)
  const [procesandoCurso, setProcesandoCurso] = useState(null)
  const [confirmacion, setConfirmacion] = useState(null)
  const [procesandoModal, setProcesandoModal] = useState(false)
  const [toast, setToast] = useState(null)
  const timerToastRef = useRef(null)

  const mostrarToast = useCallback((mensaje, tipoToast = 'exito') => {
    if (timerToastRef.current) clearTimeout(timerToastRef.current)
    setToast({ mensaje, tipo: tipoToast })
    timerToastRef.current = setTimeout(() => {
      setToast(null)
    }, 3500)
  }, [])

  useEffect(() => {
    return () => {
      if (timerToastRef.current) clearTimeout(timerToastRef.current)
    }
  }, [])

  // ==========================================
  // 1. GET: OBTENER CURSOS AL CARGAR LA VISTA
  // ==========================================
  useEffect(() => {
    const cargarCursos = async () => {
      try {
        const respuesta = await fetch(`${API_URL}/api/Operacion/cursos/`);
        if (respuesta.ok) {
          const data = await respuesta.json();
          setCursos(data);
        }
      } catch (error) {
        console.error("Error al cargar cursos desde el backend:", error);
      }
    };
    cargarCursos();
  }, [API_URL]);


  // ==========================================
  // 2. POST / DELETE: INSCRIBIR Y DESINSCRIBIR BOMBERO
  // ==========================================
  const estoyInscrito = (curso) => {
    if (!curso) return false
    if (rut && Array.isArray(curso.inscritos_ruts) && curso.inscritos_ruts.includes(rut)) {
      return true
    }
    const lista = curso.inscritos || []
    if (!nombreCompleto) return false
    return lista.some((n) => n === nombreCompleto || n === `Bombero: ${nombreCompleto}`)
  }

  const ejecutarDesinscripcion = async (curso) => {
    const idCurso = curso.id_curso || curso.id
    const lista = curso.inscritos || []
    if (curso.estado === 'CERRADO' || lista.length >= curso.cupos) {
      setConfirmacion(null)
      mostrarToast('El curso ya está cerrado y no permite desinscribirse.', 'error')
      return
    }

    try {
      setProcesandoModal(true)
      setProcesandoCurso(idCurso)
      const respuesta = await fetch(`${API_URL}/api/Operacion/cursos/desinscribir/`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_curso: idCurso,
          rut_bombero: rut,
        }),
      })

      if (respuesta.ok) {
        setCursos((prev) =>
          prev.map((c) => {
            const currId = c.id_curso || c.id
            if (currId !== idCurso) return c

            const nuevosInscritos = (c.inscritos || []).filter(
              (nombre) => nombre !== nombreCompleto && nombre !== `Bombero: ${nombreCompleto}`
            )
            const nuevosRuts = (c.inscritos_ruts || []).filter((r) => r !== rut)

            return {
              ...c,
              inscritos: nuevosInscritos,
              inscritos_ruts: nuevosRuts,
            }
          })
        )
        setConfirmacion(null)
        mostrarToast(`Inscripción anulada en «${curso.nombre}».`)
      } else {
        const errorData = await respuesta.json().catch(() => ({}))
        setConfirmacion(null)
        mostrarToast(errorData.error || 'No se pudo anular la inscripción.', 'error')
      }
    } catch (error) {
      console.error('Error al desinscribirse:', error)
      mostrarToast('Error de conexión al anular tu inscripción.', 'error')
    } finally {
      setProcesandoCurso(null)
      setProcesandoModal(false)
    }
  }

  const solicitarDesinscripcion = (curso) => {
    const lista = curso.inscritos || []
    if (curso.estado === 'CERRADO' || lista.length >= curso.cupos) {
      mostrarToast('El curso ya está cerrado y no permite desinscribirse.', 'error')
      return
    }

    setConfirmacion({
      variante: 'desinscribir',
      titulo: '¿Anular tu inscripción al curso?',
      subtitulo: `${curso.nombre} · ${new Date(curso.fecha).toLocaleString()}`,
      detalle: 'Se liberará tu cupo para que otro voluntario pueda inscribirse.',
      textoConfirmar: 'Sí, desinscribirme',
      textoCancelar: 'Mantener inscripción',
      onConfirmar: () => ejecutarDesinscripcion(curso),
    })
  }

  const inscribirseACurso = async (curso) => {
    const idCurso = curso.id_curso || curso.id
    if (procesandoCurso === idCurso) return

    try {
      setProcesandoCurso(idCurso)
      const respuesta = await fetch(`${API_URL}/api/Operacion/cursos/inscribir/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_curso: idCurso,
          rut_bombero: rut,
        }),
      })

      if (respuesta.ok) {
        setCursos((prev) =>
          prev.map((c) => {
            const currId = c.id_curso || c.id
            if (currId !== idCurso) return c

            const actuales = c.inscritos || []
            const rutsActuales = c.inscritos_ruts || []
            const nuevosInscritos = actuales.includes(nombreCompleto)
              ? actuales
              : [...actuales, nombreCompleto]
            const nuevosRuts = rut && !rutsActuales.includes(rut)
              ? [...rutsActuales, rut]
              : rutsActuales

            return {
              ...c,
              inscritos: nuevosInscritos,
              inscritos_ruts: nuevosRuts,
              estado: nuevosInscritos.length >= c.cupos ? 'CERRADO' : c.estado,
            }
          })
        )
        mostrarToast(`Inscripción confirmada en «${curso.nombre}».`)
      } else {
        const errorData = await respuesta.json().catch(() => ({}))
        mostrarToast(errorData.error || 'No se pudo completar la inscripción.', 'error')
      }
    } catch (error) {
      console.error('Error al inscribirse:', error)
      mostrarToast('Error de conexión al inscribirte en el curso.', 'error')
    } finally {
      setProcesandoCurso(null)
    }
  }


  // ==========================================
  // 3. POST / PUT: GUARDAR O EDITAR CURSO
  // ==========================================
  const guardarCurso = async (datos) => {
    const esNuevo = !datos.id && !datos.id_curso;
    
    const url = esNuevo 
      ? `${API_URL}/api/Operacion/Cursos/crear/` 
      : `${API_URL}/api/Operacion/Cursos/editar/${datos.id || datos.id_curso}/`;
      
    const metodo = esNuevo ? 'POST' : 'PUT';

    const payload = {
      nombre: datos.nombre,
      fecha: datos.fecha, 
      cupos: datos.cupos,
      estado: datos.estado || "ABIERTO",
      oficial_a_cargo: rut 
    };

    try {
      const respuesta = await fetch(url, {
        method: metodo,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (respuesta.ok) {
        const cursoGuardadoInfo = await respuesta.json();
        const cursoGuardado = cursoGuardadoInfo.data;

        if (esNuevo) {
          setCursos((prev) => [cursoGuardado, ...prev]);
          mostrarToast(`Curso «${cursoGuardado.nombre}» abierto correctamente.`);
        } else {
          setCursos((prev) => prev.map((c) => (c.id_curso === cursoGuardado.id_curso ? cursoGuardado : c)));
          mostrarToast(`Curso «${cursoGuardado.nombre}» actualizado correctamente.`);
        }
        setEditando(null);
      } else {
        const errorData = await respuesta.json().catch(() => ({}));
        console.error("Error del backend:", errorData);
        mostrarToast(errorData.error || 'No se pudo guardar el curso en la base de datos.', 'error');
      }
    } catch (error) {
      console.error("Error al guardar el curso:", error);
      mostrarToast('Error de conexión al guardar el curso.', 'error');
    }
  }


  // ==========================================
  // 4. DELETE: ELIMINAR CURSO
  // ==========================================
  const ejecutarEliminarCurso = async (curso) => {
    const idCurso = curso.id_curso || curso.id
    try {
      setProcesandoModal(true)
      const respuesta = await fetch(`${API_URL}/api/Operacion/cursos/eliminar/${idCurso}/`, {
        method: 'DELETE',
      })

      if (respuesta.ok) {
        setCursos((prev) => prev.filter((c) => c.id_curso !== idCurso && c.id !== idCurso))
        setConfirmacion(null)
        mostrarToast(`Curso «${curso.nombre}» eliminado correctamente.`)
      } else {
        const errorData = await respuesta.json().catch(() => ({}))
        mostrarToast(errorData.error || 'No se pudo eliminar el curso.', 'error')
      }
    } catch (error) {
      console.error('Error al eliminar el curso:', error)
      mostrarToast('Error de conexión al eliminar el curso.', 'error')
    } finally {
      setProcesandoModal(false)
    }
  }

  const eliminarCurso = (curso) => {
    setConfirmacion({
      variante: 'eliminar',
      titulo: '¿Eliminar este curso?',
      subtitulo: `${curso.nombre} · ${new Date(curso.fecha).toLocaleString()}`,
      detalle: 'Se eliminarán el curso y sus inscripciones asociadas de forma permanente.',
      textoConfirmar: 'Sí, eliminar curso',
      textoCancelar: 'Cancelar',
      onConfirmar: () => ejecutarEliminarCurso(curso),
    })
  }

  const obtenerNombreCreador = (curso) => {
    if (curso.oficial_nombre) {
      return curso.oficial_rango
        ? `${curso.oficial_rango} ${curso.oficial_nombre}`
        : curso.oficial_nombre
    }
    if (curso.oficial_a_cargo && curso.oficial_a_cargo === rut && nombreCompleto) {
      return rango ? `${rango} ${nombreCompleto}` : nombreCompleto
    }
    return curso.oficial_a_cargo || 'Oficial'
  }

  const descargarPDF = (curso) => {
    const abierta = descargarCursoPDF(curso, obtenerNombreCreador(curso))
    if (abierta === false) {
      mostrarToast('Habilita las ventanas emergentes en tu navegador para descargar el PDF.', 'error')
    }
  }

  return (
    <>
      <div className="vista-head">
        <h1>Cursos</h1>
        <p>Capacitaciones abiertas por la oficialidad para el personal.</p>
      </div>

      {gestiona && (
        <div className="cursos-acciones">
          <button className="btn btn-primario" onClick={() => setEditando('nuevo')}>
            <IconoCurso width={16} /> Abrir nuevo curso
          </button>
        </div>
      )}

      {puedeInscribirse ? (
        <div className="nota-info">
          <IconoCheck width={18} />
          Inscríbete en los cursos disponibles. Los nombres se revelan cuando el curso completa sus cupos.
        </div>
      ) : (
        <div className="nota-info">
          <IconoOjo width={18} />
          Tu rango puede visualizar los cursos disponibles.
        </div>
      )}

      {cursos.length === 0 && (
        <div className="panel-box cursos-vacio">
          No hay cursos abiertos en este momento.
        </div>
      )}

      <div className="cursos-grid">
        {cursos.map((curso) => {
          const idActual = curso.id_curso || curso.id;
          const nombreCreador = obtenerNombreCreador(curso)
          const listaInscritos = curso.inscritos || [];
          const anotados = listaInscritos.length;
          
          const cerrado = curso.estado === "CERRADO" || anotados >= curso.cupos;
          
          const mostrarLista = cerrado || veInscritos
          const inscrito = estoyInscrito(curso)

          return (
            <article className={`curso-card ${cerrado ? 'curso-card--cerrado' : ''}`} key={idActual}>
              <header className="curso-card__head">
                <div className="curso-card__titulo">
                  <IconoCurso width={20} />
                  <h2>{curso.nombre}</h2>
                </div>
                {cerrado ? (
                  <span className="curso-card__estado curso-card__estado--cerrado">
                    <IconoCandado width={13} /> Cerrado
                  </span>
                ) : (
                  <span className="curso-card__estado curso-card__estado--abierto">
                    Inscripciones abiertas
                  </span>
                )}
              </header>

              <p className="curso-card__creador">
                {nombreCreador} abrió este curso
              </p>

              <div className="curso-card__datos">
                <span><b>Fechas:</b> {new Date(curso.fecha).toLocaleString()}</span>
              </div>

              <div className="curso-card__cupos">
                <div className="curso-card__cupos-info">
                  <span>{anotados} / {curso.cupos} cupos</span>
                  {cerrado && <span className="curso-card__lleno">Cupos completos</span>}
                </div>
                <div className="curso-barra">
                  <div
                    className="curso-barra__relleno"
                    style={{ width: `${Math.min((anotados / curso.cupos) * 100, 100)}%` }}
                  />
                </div>
              </div>

              {mostrarLista ? (
                <div className="curso-card__inscritos">
                  <span className="curso-card__inscritos-rotulo">
                    <IconoPersona width={13} /> Inscritos
                    {!cerrado && veInscritos && (
                      <em className="curso-card__solo-oficial"> (visible solo para oficiales)</em>
                    )}
                  </span>
                  {listaInscritos.length > 0 ? (
                    <ul>
                      {listaInscritos.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="curso-card__sin-inscritos">Aún no hay inscritos.</p>
                  )}
                </div>
              ) : (
                <p className="curso-card__oculto">
                  <IconoCandado width={13} /> Los inscritos se revelarán al completar los cupos.
                </p>
              )}

              <footer className="curso-card__acciones">
                {gestiona && (
                  <button className="btn-mini" onClick={() => descargarPDF(curso)} title="Descargar PDF">
                    <IconoDescargaPDF width={13} /> PDF
                  </button>
                )}
                {puedeInscribirse && inscrito && (
                  <>
                    <button
                      type="button"
                      className="btn-mini btn-mini--inscrito"
                      disabled
                      aria-label="Ya estás inscrito en este curso"
                    >
                      <IconoCheck width={13} /> Ya estás inscrito
                    </button>
                    {!cerrado && (
                      <button
                        type="button"
                        className="btn-mini btn-mini--peligro"
                        onClick={() => solicitarDesinscripcion(curso)}
                        disabled={procesandoCurso === idActual}
                      >
                        Desinscribirse
                      </button>
                    )}
                  </>
                )}
                {puedeInscribirse && !inscrito && !cerrado && (
                  <button
                    type="button"
                    className="btn-mini btn-mini--primario"
                    onClick={() => inscribirseACurso(curso)}
                    disabled={procesandoCurso === idActual}
                  >
                    {procesandoCurso === idActual ? 'Inscribiendo...' : 'Inscribirme'}
                  </button>
                )}
                {gestiona && (
                  <>
                    <button className="btn-mini" onClick={() => setEditando(curso)}>
                      <IconoLapiz width={13} /> Editar
                    </button>
                    <button className="btn-mini btn-mini--peligro" onClick={() => eliminarCurso(curso)}>
                      <IconoBasura width={13} /> Eliminar
                    </button>
                  </>
                )}
              </footer>
            </article>
          )
        })}
      </div>

      {editando && (
        <FormCurso
          curso={editando === 'nuevo' ? null : editando}
          onGuardar={guardarCurso}
          onCerrar={() => setEditando(null)}
        />
      )}

      {confirmacion && (
        <div className="curso-modal-fondo" onClick={() => !procesandoModal && setConfirmacion(null)}>
          <div
            className="curso-modal curso-modal--peligro"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <button
              type="button"
              className="curso-modal__cerrar"
              onClick={() => setConfirmacion(null)}
              disabled={procesandoModal}
              aria-label="Cerrar"
            >
              <IconoCerrar width={18} />
            </button>

            <div className="curso-modal__icono curso-modal__icono--peligro">
              {confirmacion.variante === 'eliminar' ? (
                <IconoBasura width={26} />
              ) : (
                <IconoCurso width={26} />
              )}
            </div>

            <h3 className="curso-modal__titulo">{confirmacion.titulo}</h3>

            {confirmacion.subtitulo && (
              <div className="curso-modal__chip">
                <strong>{confirmacion.subtitulo}</strong>
              </div>
            )}

            {confirmacion.detalle && (
              <p className="curso-modal__detalle">{confirmacion.detalle}</p>
            )}

            <div className="curso-modal__acciones">
              <button
                type="button"
                className="btn btn-fantasma curso-modal__btn"
                onClick={() => setConfirmacion(null)}
                disabled={procesandoModal}
              >
                {confirmacion.textoCancelar}
              </button>
              <button
                type="button"
                className="btn curso-modal__btn curso-modal__btn--peligro"
                onClick={confirmacion.onConfirmar}
                disabled={procesandoModal}
              >
                {procesandoModal ? 'Procesando...' : confirmacion.textoConfirmar}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`curso-toast ${toast.tipo === 'error' ? 'curso-toast--error' : ''}`} role="status">
          <span className="curso-toast__icono">
            {toast.tipo === 'error' ? <IconoAlerta width={20} /> : <IconoCheck width={20} />}
          </span>
          <span className="curso-toast__texto">{toast.mensaje}</span>
          <button
            type="button"
            className="curso-toast__cerrar"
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