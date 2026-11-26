import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSesion } from '../../context/SesionContext'
import { ROUTES } from '../../../../app/routes'
import {
  IconoFuego, IconoSubir, IconoReloj, IconoUbicacion,
  IconoBasura, IconoCamion, IconoCheck, IconoAlerta, IconoCerrar, IconoOjo
} from '../../../../components/ui/Icono'
import ModalAgregarAsistencia from '../Asistencias/ModalAgregarAsistencia'
import ModalConfirmarEliminar from '../Asistencias/ModalConfirmarEliminar'
import ModalNotificacion from '../Asistencias/ModalNotificacion'
import { puedeGestionarAsistencias } from '../../../../data/asistenciasData'
import '../../estilos-panel.css'
import './Emergencias.css'
import '../Asistencias/Asistencias.css'

export default function Emergencias() {
  const { nombreCompleto, rut, rango, tipo } = useSesion()
  const navigate = useNavigate()
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

  // Regla estricta: solo Capitanes y Tenientes (y Director) pueden gestionar y emitir
  const puedeGestionar = puedeGestionarAsistencias(rango, tipo)

  const [emergencias, setEmergencias] = useState([])
  const [cargando, setCargando] = useState(true)
  const [registrando, setRegistrando] = useState(false)

  // Estados para modal de confirmación y ventana emergente in-app (sin popups de Windows)
  const [modalEliminarItem, setModalEliminarItem] = useState(null)
  const [eliminando, setEliminando] = useState(false)
  const [notificacion, setNotificacion] = useState(null)

  const mostrarNotificacion = (param, tipo = 'exito', titulo = null) => {
    if (typeof param === 'object' && param !== null) {
      setNotificacion({
        titulo: param.titulo || (param.tipo === 'error' ? 'Atención' : param.tipo === 'eliminado' ? '¡Eliminado correctamente!' : 'Operación exitosa'),
        mensaje: param.mensaje || '',
        tipo: param.tipo || 'exito',
        tiempoAutoCierre: param.tiempoAutoCierre !== undefined ? param.tiempoAutoCierre : 3500
      })
    } else {
      setNotificacion({
        titulo: titulo || (tipo === 'error' ? 'Atención' : tipo === 'eliminado' ? '¡Eliminado correctamente!' : 'Operación exitosa'),
        mensaje: String(param || ''),
        tipo,
        tiempoAutoCierre: 3500
      })
    }
  }

  // 1. CARGAR EMERGENCIAS EMITIDAS DESDE LA BASE DE DATOS
  const cargarEmergencias = async () => {
    try {
      const res = await fetch(`${API_URL}/api/Operacion/emergencias/listar/`)
      if (res.ok) {
        const data = await res.json()
        if (Array.isArray(data)) {
          setEmergencias(data)
        }
      }
    } catch (error) {
      console.error('Error al cargar emergencias desde BD:', error)
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    cargarEmergencias()

    let timeoutSync = null
    const onActualizado = () => {
      clearTimeout(timeoutSync)
      timeoutSync = setTimeout(() => {
        cargarEmergencias()
      }, 300)
    }

    const onStorageChange = (e) => {
      if (e.key === 'firehouse_asistencias_cambio') {
        clearTimeout(timeoutSync)
        timeoutSync = setTimeout(() => {
          cargarEmergencias()
        }, 300)
      }
    }

    window.addEventListener('firehouse_asistencias_updated', onActualizado)
    window.addEventListener('storage', onStorageChange)
    return () => {
      clearTimeout(timeoutSync)
      window.removeEventListener('firehouse_asistencias_updated', onActualizado)
      window.removeEventListener('storage', onStorageChange)
    }
  }, [API_URL])

  // 2. ELIMINAR REGISTRO DE EMERGENCIA EN LA BD CON MODAL IN-APP Y SINCRONIZACIÓN
  const solicitarEliminar = (emerg) => {
    if (!puedeGestionar) return
    const nombre = emerg.clave ? emerg.clave : (emerg.nombreClave || 'Emergencia')
    setModalEliminarItem({
      id: emerg.id,
      titulo: nombre
    })
  }

  const confirmarEliminacion = async () => {
    if (!modalEliminarItem || !puedeGestionar) return
    const { id, titulo } = modalEliminarItem

    setEliminando(true)
    // Optimista
    setEmergencias((prev) => prev.filter((e) => e.id !== id))

    try {
      const res = await fetch(`${API_URL}/api/Operacion/emergencias/eliminar/${id}/`, {
        method: 'DELETE'
      })
      if (res.ok) {
        window.dispatchEvent(new CustomEvent('firehouse_asistencias_updated', { detail: { idEliminado: id } }))
        try {
          localStorage.setItem('firehouse_asistencias_cambio', Date.now().toString())
        } catch (_) {}
        mostrarNotificacion({
          titulo: '¡Emergencia Eliminada!',
          mensaje: `"${titulo}" y su despacho asociado fueron eliminados correctamente de la base de datos.`,
          tipo: 'eliminado',
          tiempoAutoCierre: 3500
        })
        cargarEmergencias()
      } else {
        const err = await res.json().catch(() => ({}))
        mostrarNotificacion({
          titulo: 'Error al eliminar',
          mensaje: err.error || 'Error al eliminar emergencia en el servidor.',
          tipo: 'error',
          tiempoAutoCierre: 4000
        })
        cargarEmergencias()
      }
    } catch (error) {
      console.error('Error al eliminar:', error)
      mostrarNotificacion({
        titulo: 'Error de conexión',
        mensaje: 'Error de conexión al eliminar la emergencia.',
        tipo: 'error',
        tiempoAutoCierre: 4000
      })
      cargarEmergencias()
    } finally {
      setEliminando(false)
      setModalEliminarItem(null)
    }
  }

  const ultima = emergencias[0]
  const resto = emergencias.slice(1)

  return (
    <>
      <div className="vista-head">
        <h1>Emergencias</h1>
        <p>Registro de las emergencias atendidas y despachos emitidos por la compañía.</p>
      </div>


      {puedeGestionar ? (
        <div className="emergencias-acciones">
          <button className="btn btn-primario" onClick={() => setRegistrando(true)}>
            <IconoSubir width={16} /> Emitir Asistencia de Emergencia
          </button>
          <button
            className="btn btn-fantasma"
            onClick={() => navigate(ROUTES.PANEL_ASISTENCIAS)}
          >
            Ir al Módulo de Asistencias →
          </button>
        </div>
      ) : (
        <div className="nota-info" style={{ marginBottom: '20px' }}>
          <IconoOjo width={18} />
          Historial oficial de emergencias emitidas. Como voluntario puedes consultar los partes de despacho oficiales.
        </div>
      )}

      {/* ÚLTIMA EMERGENCIA EMITIDA */}
      {ultima ? (
        <div className="ultima-emergencia">
          <div className="ultima-emergencia__cabecera">
            <span className="ultima-emergencia__rotulo">
              <IconoFuego width={16} /> Última emergencia emitida
            </span>
            <span className="badge-asistencia-vinculo">
              <IconoCheck width={14} /> Asistencia Emitida (Cupos completos)
            </span>
          </div>

          <h2 className="ultima-emergencia__clave">
            {ultima.clave ? `${ultima.clave}` : (ultima.nombreClave || 'Emergencia')}
          </h2>

          {ultima.descripcion && (
            <p className="ultima-emergencia__desc">{ultima.descripcion}</p>
          )}

          {/* Unidades que respondieron */}
          <div className="ultima-emergencia__unidades">
            <span>Material Mayor Convocado:</span>
            <div className="unidades-chips-flex">
              {(ultima.unidades || []).map((u) => (
                <span key={u.id} className="badge-unidad-emergencia">
                  <IconoCamion width={14} /> {u.id}
                </span>
              ))}
              {(!ultima.unidades || ultima.unidades.length === 0) && (
                <span className="badge-unidad-emergencia">B-3</span>
              )}
            </div>
          </div>

          <div className="ultima-emergencia__meta">
            <span>
              <IconoReloj width={14} /> {ultima.fecha} · {ultima.hora} hrs
            </span>
            <span>
              <IconoUbicacion width={14} /> {ultima.sector}
            </span>
            <span>
              Dotación: {(ultima.personal || []).length} voluntarios
            </span>

            <div className="ultima-emergencia__acciones-right">
              {puedeGestionar && (
                <button
                  type="button"
                  className="ultima-emergencia__eliminar"
                  onClick={() => solicitarEliminar(ultima)}
                >
                  <IconoBasura width={13} /> Eliminar
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="panel-box panel-box--vacio">
          <IconoFuego width={36} />
          <p>
            {cargando
              ? 'Consultando emergencias en la base de datos...'
              : 'Aún no se han emitido emergencias desde el módulo de asistencias.'}
          </p>
          {puedeGestionar && (
            <button className="btn btn-primario btn-sm" onClick={() => setRegistrando(true)}>
              Emitir Primera Asistencia de Emergencia
            </button>
          )}
        </div>
      )}

      {/* HISTORIAL RECIENTE */}
      <div className="panel-box">
        <div className="panel-box__titulo">
          <span>Historial de emergencias emitidas</span>
          <span className="badge-contador">{resto.length} adicionales</span>
        </div>
        <div className="tabla-scroll">
          <table className="tabla">
            <thead>
              <tr>
                <th>Clave / Tipo</th>
                <th>Sector / Dirección</th>
                <th>Unidades Despachadas</th>
                <th>Dotación y Cupos</th>
                <th>Fecha y Hora</th>
                <th style={{ textAlign: 'right' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {resto.map((e) => {
                const totalCupos = (e.unidades || []).reduce((acc, u) => acc + (u.cupos || 0), 0)
                const enCarro = (e.personal || []).filter((p) => (p.etiquetas || []).includes('En Carro')).length
                const cuposLlenos = e.cuposCompletos || (totalCupos > 0 && enCarro >= totalCupos)

                return (
                  <tr key={e.id}>
                    <td className="tabla__nombre">
                      <div className="emergencia-clave-col">
                        <strong className="clave-codigo">{e.clave || e.claveCodigo}</strong>
                        <span>{e.nombreClave || e.nombre || 'Emergencia'}</span>
                      </div>
                    </td>
                    <td>{e.sector}</td>
                    <td>
                      <div className="unidades-chips-flex">
                        {(e.unidades || []).map((u) => (
                          <span key={u.id} className="chip-unidad-mini">
                            {u.id}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <div className="dotacion-resumen-celda">
                        <strong>{(e.personal || []).length} voluntarios</strong>
                        <span className="badge-cupos-llenos">
                          {cuposLlenos ? '✓ Cupos llenos' : `${enCarro}/${totalCupos} cupos`}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="fecha-hora-texto">
                        {e.fecha} · {e.hora} hrs
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div className="acciones-fila-flex">
                        {puedeGestionar && (
                          <button
                            type="button"
                            className="btn-mini btn-mini--peligro"
                            onClick={() => solicitarEliminar(e)}
                            title="Eliminar registro"
                          >
                            <IconoBasura width={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
              {resto.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    style={{ textAlign: 'center', color: 'var(--gris-tenue)', padding: '24px' }}
                  >
                    {cargando
                      ? 'Cargando registros...'
                      : 'No hay más registros de emergencias emitidas en la base de datos.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {registrando && puedeGestionar && (
        <ModalAgregarAsistencia
          usuarioActual={{ nombreCompleto, rut, rango }}
          onRegistrar={() => {
            cargarEmergencias()
            window.dispatchEvent(new CustomEvent('firehouse_asistencias_updated'))
            try {
              localStorage.setItem('firehouse_asistencias_cambio', Date.now().toString())
            } catch (errStorage) {
              console.debug('localStorage no disponible:', errStorage)
            }
            setRegistrando(false)
            mostrarNotificacion('¡Emergencia registrada y emitida con éxito!', 'exito')
          }}
          onCerrar={() => setRegistrando(false)}
        />
      )}

      {/* MODAL DE CONFIRMACIÓN IN-APP (VENTANA EMERGENTE EN EL CENTRO) */}
      <ModalConfirmarEliminar
        abierta={Boolean(modalEliminarItem)}
        titulo={modalEliminarItem?.titulo}
        detalle="Esta acción eliminará el registro de la emergencia, las unidades despachadas y las asistencias asociadas de la base de datos de forma permanente."
        eliminando={eliminando}
        onConfirmar={confirmarEliminacion}
        onCancelar={() => {
          if (!eliminando) setModalEliminarItem(null)
        }}
      />

      {/* VENTANA EMERGENTE DE NOTIFICACIÓN IN-APP (SIN ALERTS DE WINDOWS) */}
      <ModalNotificacion
        abierta={Boolean(notificacion)}
        titulo={notificacion?.titulo}
        mensaje={notificacion?.mensaje}
        tipo={notificacion?.tipo}
        tiempoAutoCierre={notificacion?.tiempoAutoCierre || 3500}
        onCerrar={() => setNotificacion(null)}
      />
    </>
  )
}
