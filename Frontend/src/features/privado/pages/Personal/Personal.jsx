import { useState, useEffect } from 'react'
import { useSesion } from '../../context/SesionContext' 
import { getNivel } from '../../../../data/roles' 
import { IconoLapiz, IconoOjo, IconoGrupo, IconoBasura } from '../../../../components/ui/Icono'
import FormCrearPersonal from './FormCrearPersonal'
import FormEditarPersonal from './FormEditarPersonal'
import '../../estilos-panel.css'
import './Personal.css'

const estadoBombero = {
  activo: { etiqueta: 'Activo', color: 'var(--disponible)' },
  inactivo: { etiqueta: 'Inactivo', color: 'var(--gris-tenue)' },
  licencia: { etiqueta: 'Con licencia', color: 'var(--servicio)' },
  baja: { etiqueta: 'De baja', color: 'var(--gris-tenue)' },
}

const OPCIONES_RANGOS = [
  { clave: 'Bombero', nombre: 'Bombero' },
  { clave: 'Teniente 3', nombre: 'Teniente 3' },
  { clave: 'Teniente 2', nombre: 'Teniente 2' },
  { clave: 'Teniente 1', nombre: 'Teniente 1' },
  { clave: 'Capitán', nombre: 'Capitán' },
  { clave: 'Director', nombre: 'Director' }
]

const OPCIONES_NIVELES = [
  'Nivel 1',
  'Nivel 2',
  'Nivel 3',
  'Nivel 4',
  'Nivel 5'
]

export default function Personal() {
  const { rut, rango, tipo } = useSesion()
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

  const rangoActual = rango ? rango.toLowerCase() : ''
  const tipoActual = tipo ? tipo.toLowerCase() : ''
  const puedeModificar = ['capitán', 'capitan', 'director'].includes(rangoActual) || ['capitán', 'capitan', 'director'].includes(tipoActual)

  const [personal, setPersonal] = useState([])
  const [creando, setCreando] = useState(false)
  const [editando, setEditando] = useState(null)
  const [aspiranteAscenso, setAspiranteAscenso] = useState(null)
  const [bomberoAEliminar, setBomberoAEliminar] = useState(null)

  // Estado para notificaciones Toast elegantes
  const [toast, setToast] = useState(null)

  const mostrarNotificacion = (mensaje, tipo = 'exito') => {
    setToast({ mensaje, tipo })
    setTimeout(() => {
      setToast(null)
    }, 4000)
  }

  // 1. GET: Cargar bomberos y aspirantes
  const cargarPersonal = async () => {
    try {
      const respuesta = await fetch(`${API_URL}/api/Administracion/Personal/listar/`)
      if (respuesta.ok) {
        const data = await respuesta.json()
        setPersonal(data)
      }
    } catch (error) {
      console.error("Error al cargar personal:", error)
      mostrarNotificacion("Error de conexión al cargar el personal", "error")
    }
  }

  useEffect(() => {
    cargarPersonal()
  }, [API_URL])

  // 2. POST: Ascender aspirante a Bombero
  const ejecutarAscenso = async (rutAspirante, datos) => {
    try {
      const respuesta = await fetch(`${API_URL}/api/Administracion/ascender-aspirante/${encodeURIComponent(rutAspirante)}/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos)
      })

      const data = await respuesta.json()
      if (respuesta.ok) {
        mostrarNotificacion(data.mensaje || 'Aspirante ascendido exitosamente.', 'exito')
        setAspiranteAscenso(null)
        await cargarPersonal()
      } else {
        mostrarNotificacion(data.error || 'Error al ascender aspirante.', 'error')
      }
    } catch (error) {
      console.error(error)
      mostrarNotificacion("Error de conexión al procesar el ascenso.", 'error')
    }
  }

  // 3. PUT: Modificar bombero oficial
  const guardarEdicionBombero = async (rutBombero, datos) => {
    try {
      const respuesta = await fetch(`${API_URL}/api/Administracion/editar-bombero/${encodeURIComponent(rutBombero)}/`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' }, 
        body: JSON.stringify(datos)
      })

      if (!respuesta.ok) {
        const errData = await respuesta.json().catch(() => ({}))
        mostrarNotificacion(errData.error || 'Error al actualizar el bombero.', 'error')
        return
      }

      await cargarPersonal()
      setEditando(null)
      mostrarNotificacion("Datos actualizados correctamente.", 'exito')
    } catch (error) {
      console.error("Error al editar integrante:", error)
      mostrarNotificacion("Error de conexión al procesar la actualización.", 'error')
    }
  }

  // 4. DELETE: Eliminar bombero del registro oficial
  const ejecutarEliminacionBombero = async () => {
    if (!bomberoAEliminar) return
    try {
      const respuesta = await fetch(`${API_URL}/api/Administracion/eliminar-bombero/${encodeURIComponent(bomberoAEliminar.rut)}/`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' }
      })

      const data = await respuesta.json()
      if (respuesta.ok) {
        mostrarNotificacion(data.mensaje || "Bombero eliminado del registro exitosamente.", 'exito')
        setBomberoAEliminar(null)
        await cargarPersonal()
      } else {
        mostrarNotificacion(data.error || "No se pudo eliminar el bombero.", 'error')
      }
    } catch (error) {
      console.error(error)
      mostrarNotificacion("Error de conexión al intentar eliminar.", 'error')
    }
  }

  // 5. POST: Crear bombero o aspirante manual
  const agregarPersona = async (formData) => {
    try {
      const esAspirante = String(formData.rango || '').toLowerCase() === 'aspirante'
      const endpoint = esAspirante ? '/api/Administracion/crear-aspirante/' : '/api/Administracion/crear-bombero/'

      const payload = {
        rut_creador: rut,
        rut: formData.rut,
        nombres: formData.nombres,
        apellidos: formData.apellidos,
        telefono: formData.telefono,
        correo: formData.correo || "sin_correo@firehouse.cl",
        contraseña: formData.contraseña || "Bombero123*",
        direccion: formData.direccion || "Sin dirección",
        fecha_ingreso: formData.ingreso || new Date().toISOString().split('T')[0],
        rango: formData.rango,
        nivel: "Nivel 1"
      }

      const respuesta = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      if (respuesta.ok) {
        await cargarPersonal()
        setCreando(false)
        mostrarNotificacion("Integrante creado exitosamente.", 'exito')
      } else {
        const errorData = await respuesta.json().catch(() => ({}))
        mostrarNotificacion(`Error al crear: ${errorData.error || "Verifica los datos"}`, 'error')
      }
    } catch (error) {
      console.error("Error en la petición de creación:", error)
      mostrarNotificacion("Error de conexión al crear integrante.", 'error')
    }
  }

  // Filtrado de integrantes
  const aspirantes = personal.filter((p) => {
    const rol = String(p.tipo_usuario || p.rango || '').toLowerCase()
    return rol.includes('aspirante')
  })

  const bomberos = personal.filter((p) => {
    const rol = String(p.tipo_usuario || p.rango || '').toLowerCase()
    return !rol.includes('aspirante')
  })

  return (
    <>
      {/* NOTIFICACIÓN FLOTANTE PERSONALIZADA */}
      {toast && (
        <div style={{
          position: 'fixed',
          top: 24,
          right: 24,
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '12px 20px',
          borderRadius: 8,
          background: '#1a1f1d',
          borderLeft: `4px solid ${toast.tipo === 'exito' ? '#10b981' : '#ef4444'}`,
          boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.6)',
          color: '#ffffff',
          fontSize: 14,
          fontWeight: 500,
          animation: 'fadeIn 0.25s ease-out'
        }}>
          <span>{toast.mensaje}</span>
          <button 
            onClick={() => setToast(null)}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--gris-tenue)',
              cursor: 'pointer',
              fontSize: 18,
              lineHeight: 1,
              marginLeft: 8
            }}
          >
            ×
          </button>
        </div>
      )}

      <div className="vista-head">
        <h1>Personal</h1>
        <p>Registro y control de dotación y aspirantes en formación de la compañía.</p>
      </div>

      {!puedeModificar && (
        <div className="nota-info">
          <IconoOjo width={18} />
          Tu rango puede <strong> visualizar </strong> la información, pero no editarla.
        </div>
      )}

      {/* SECCIÓN 1: ASPIRANTES EN FORMACIÓN */}
      <div className="panel-box" style={{ marginBottom: 28 }}>
        <div className="panel-box__titulo">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ 
              display: 'inline-block', 
              width: 9, 
              height: 9, 
              borderRadius: '50%', 
              background: 'var(--ambar)' 
            }}></span>
            <span>Aspirantes en formación ({aspirantes.length})</span>
          </div>
        </div>
        
        {aspirantes.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--gris-tenue)' }}>
            No hay aspirantes registrados ni en formación en este momento.
          </div>
        ) : (
          <div className="tabla-scroll">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Rango</th>
                  <th>Nivel</th>
                  <th>Estado</th>
                  <th>Ingreso</th>
                  <th>Teléfono</th>
                  <th style={{ textAlign: 'right' }}>Acción</th>
                </tr>
              </thead>
              <tbody>
                {aspirantes.map((a) => (
                  <tr key={a.rut}>
                    <td className="tabla__nombre">{a.nombre || `${a.nombres || ''} ${a.apellidos || ''}`.trim()}</td>
                    <td>Aspirante</td>
                    <td><span className="chip" style={{ '--c': 'var(--ambar)' }}>En formación</span></td>
                    <td><span className="chip" style={{ '--c': 'var(--disponible)' }}>Activo</span></td>
                    <td>{a.fecha_ingreso || a.ingreso || '-'}</td>
                    <td>{a.telefono || '-'}</td>
                    <td style={{ textAlign: 'right' }}>
                      {puedeModificar ? (
                        <button 
                          className="btn-mini" 
                          onClick={() => setAspiranteAscenso(a)}
                          style={{ 
                            background: '#d97706', 
                            borderColor: '#d97706', 
                            color: '#ffffff', 
                            fontWeight: '600',
                            cursor: 'pointer'
                          }}
                        >
                          Ascender a Bombero
                        </button>
                      ) : (
                        <button className="btn-mini"><IconoOjo width={14} /> Ver</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* SECCIÓN 2: DOTACIÓN ACTIVA DE BOMBEROS */}
      <div className="panel-box">
        <div className="panel-box__titulo">
          <span>Bomberos de la Compañía ({bomberos.length})</span>
          {puedeModificar && (
            <button className="btn-mini btn-mini--primario" onClick={() => setCreando(true)}>
              <IconoGrupo width={14} /> Crear bombero / aspirante
            </button>
          )}
        </div>

        {bomberos.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--gris-tenue)' }}>
            No hay bomberos en la dotación activa.
          </div>
        ) : (
          <div className="tabla-scroll">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Rango</th>
                  <th>Nivel</th>
                  <th>Estado</th>
                  <th>Ingreso</th>
                  <th>Teléfono</th>
                  <th style={{ textAlign: 'right' }}>Acción</th>
                </tr>
              </thead>
              <tbody>
                {bomberos.map((b) => {
                  const nivelData = getNivel(b.rango)

                  let claveEstado = 'activo'
                  if (b.estado === false || String(b.estado).toLowerCase() === 'inactivo' || String(b.estado).toLowerCase() === 'baja') {
                    claveEstado = 'inactivo'
                  }

                  const est = estadoBombero[claveEstado] ?? estadoBombero.activo

                  return (
                    <tr key={b.rut}>
                      <td className="tabla__nombre">{b.nombre || `${b.nombres || ''} ${b.apellidos || ''}`.trim()}</td>
                      <td style={{ fontWeight: '500' }}>{b.rango || 'Sin rango'}</td>
                      <td><span className="chip" style={{ '--c': nivelData.color }}>{b.nivel || nivelData.etiqueta}</span></td>
                      <td><span className="chip" style={{ '--c': est.color }}>{est.etiqueta}</span></td>
                      <td>{b.fecha_ingreso || b.ingreso || '-'}</td>
                      <td>{b.telefono || '-'}</td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 6, justifyContent: 'flex-end' }}>
                          {puedeModificar ? (
                            <>
                              <button className="btn-mini btn-mini--primario" onClick={() => setEditando(b)}>
                                <IconoLapiz width={14} /> Editar
                              </button>
                              <button 
                                className="btn-mini" 
                                onClick={() => setBomberoAEliminar(b)}
                                title="Eliminar del registro de bomberos"
                                style={{ 
                                  background: 'rgba(239, 68, 68, 0.12)', 
                                  borderColor: 'rgba(239, 68, 68, 0.35)', 
                                  color: '#ef4444',
                                  padding: '5px 8px'
                                }}
                              >
                                <IconoBasura width={14} />
                              </button>
                            </>
                          ) : (
                            <button className="btn-mini"><IconoOjo width={14} /> Ver</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL ASCENSO */}
      {aspiranteAscenso && (
        <ModalAscensoInterno 
          aspirante={aspiranteAscenso} 
          onAscender={ejecutarAscenso} 
          onCerrar={() => setAspiranteAscenso(null)} 
        />
      )}

      {/* MODAL EDITAR BOMBERO */}
      {editando && (
        <FormEditarPersonal 
          bombero={editando} 
          onGuardar={guardarEdicionBombero} 
          onCerrar={() => setEditando(null)} 
        />
      )}

      {/* MODAL CREAR INTEGRANTE */}
      {creando && (
        <FormCrearPersonal 
          onGuardar={agregarPersona} 
          onCerrar={() => setCreando(false)} 
        />
      )}

      {/* MODAL CONFIRMACIÓN ELIMINACIÓN BOMBERO */}
      {bomberoAEliminar && (
        <div className="modal-fondo" role="dialog" aria-modal="true">
          <div className="modal" style={{ maxWidth: 440 }}>
            <div className="modal__head">
              <h2 className="modal__titulo" style={{ color: '#ef4444' }}>Confirmar baja</h2>
              <button className="modal__cerrar" onClick={() => setBomberoAEliminar(null)}>×</button>
            </div>

            <div style={{ padding: '16px 0', fontSize: 14, color: 'var(--gris-tenue)', lineHeight: 1.5 }}>
              ¿Estás seguro de que deseas eliminar a{' '}
              <strong style={{ color: '#fff' }}>
                {bomberoAEliminar.nombre || `${bomberoAEliminar.nombres || ''} ${bomberoAEliminar.apellidos || ''}`.trim()}
              </strong>{' '}
              ({bomberoAEliminar.rut}) de la dotación oficial de bomberos?
              <p style={{ margin: '12px 0 0', fontSize: 13, color: '#f87171' }}>
                Esta acción removerá su ficha de bombero activo de forma irreversible.
              </p>
            </div>

            <div className="modal__acciones" style={{ marginTop: 12 }}>
              <button 
                type="button" 
                className="btn btn-fantasma" 
                onClick={() => setBomberoAEliminar(null)}
              >
                Cancelar
              </button>
              <button 
                type="button" 
                className="btn" 
                onClick={ejecutarEliminacionBombero}
                style={{ 
                  background: '#ef4444', 
                  borderColor: '#ef4444', 
                  color: '#ffffff',
                  fontWeight: '600'
                }}
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function ModalAscensoInterno({ aspirante, onAscender, onCerrar }) {
  const [rango, setRango] = useState('Bombero')
  const [nivel, setNivel] = useState('Nivel 1')
  const [fechaIngreso, setFechaIngreso] = useState(new Date().toISOString().split('T')[0])
  const [procesando, setProcesando] = useState(false)

  const manejarEnvio = async (e) => {
    e.preventDefault()
    setProcesando(true)
    await onAscender(aspirante.rut, { rango, nivel, fecha_ingreso: fechaIngreso })
    setProcesando(false)
  }

  const nombre = aspirante?.nombre || `${aspirante?.nombres || ''} ${aspirante?.apellidos || ''}`.trim()

  return (
    <div className="modal-fondo" role="dialog" aria-modal="true">
      <div className="modal">
        <div className="modal__head">
          <h2 className="modal__titulo">Ascender Aspirante a Bombero</h2>
          <button className="modal__cerrar" onClick={onCerrar}>×</button>
        </div>

        <form onSubmit={manejarEnvio} className="formulario">
          <p style={{ color: 'var(--gris-tenue)', fontSize: 14 }}>
            Vas a registrar formalmente a <strong>{nombre}</strong> ({aspirante.rut}) en la dotación oficial de bomberos de la compañía.
          </p>

          <div className="campo">
            <label>Rango jerárquico a otorgar *</label>
            <select value={rango} onChange={(e) => setRango(e.target.value)}>
              {OPCIONES_RANGOS.map((r) => (
                <option key={r.clave} value={r.clave}>{r.nombre}</option>
              ))}
            </select>
          </div>

          <div className="campo">
            <label>Nivel operativo asignado *</label>
            <select value={nivel} onChange={(e) => setNivel(e.target.value)}>
              {OPCIONES_NIVELES.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </div>

          <div className="campo">
            <label>Fecha de incorporación oficial *</label>
            <input 
              type="date" 
              value={fechaIngreso} 
              onChange={(e) => setFechaIngreso(e.target.value)} 
              required 
            />
          </div>

          <div className="modal__acciones">
            <button type="button" className="btn btn-fantasma" onClick={onCerrar}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primario" disabled={procesando}>
              {procesando ? 'Procesando...' : 'Confirmar ascenso'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}