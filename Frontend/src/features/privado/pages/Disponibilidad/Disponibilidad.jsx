import { useState, useEffect } from 'react'
import { useSesion } from '../../context/SesionContext'
import { estadosDisponibilidad } from '../../../../data/personal'
import { getRango } from '../../../../data/roles'
import { IconoGrupo } from '../../../../components/ui/Icono'
import '../../estilos-panel.css'
import './Disponibilidad.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'
const STORAGE_KEY_DISP = 'firehouse_disponibilidad_personal'

function leerDisponibilidadGuardada() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DISP)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

/**
 * Módulo de visualización de disponibilidad del personal.
 *
 * Muestra a cada integrante registrado en la base de datos con su estado:
 *   - En Laboral: en su trabajo, disponibilidad limitada.
 *   - Libre: disponible para acudir.
 *   - Con excusa: no disponible, justificado.
 */
export default function Disponibilidad() {
  const { rut, rango, tipo, nombreCompleto, authFetch } = useSesion()

  const rangoActual = rango ? rango.toLowerCase() : ''
  const tipoActual = tipo ? tipo.toLowerCase() : ''

  // Oficialidad puede cambiar la disponibilidad de cualquiera.
  const rolesGestores = ['director', 'directora', 'capitán', 'capitan', 'teniente']
  const gestionaTodos = rolesGestores.some(
    (rol) => rangoActual.includes(rol) || tipoActual.includes(rol)
  )

  const [personal, setPersonal] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let montado = true

    const cargarPersonalDB = async () => {
      setCargando(true)
      setError(null)
      try {
        const fetchFn = authFetch || fetch
        const res = await fetchFn(`${API_URL}/api/Administracion/Personal/listar/`)
        if (!montado) return
        if (!res.ok) {
          throw new Error(`Error ${res.status}: No se pudo cargar el personal`)
        }
        const data = await res.json()
        const guardados = leerDisponibilidadGuardada()
        const lista = (Array.isArray(data) ? data : []).map((p) => {
          const claveId = p.rut || p.id
          const dispGuardada = claveId ? guardados[claveId] : null
          const dispValida =
            (dispGuardada && estadosDisponibilidad[dispGuardada] && dispGuardada) ||
            (p.disponibilidad && estadosDisponibilidad[p.disponibilidad] && p.disponibilidad) ||
            'libre'
          return {
            ...p,
            disponibilidad: dispValida,
          }
        })
        setPersonal(lista)
      } catch (err) {
        console.error('Error al cargar disponibilidad del personal:', err)
        if (montado) {
          setError('No se pudo conectar con el servidor para cargar el personal.')
        }
      } finally {
        if (montado) setCargando(false)
      }
    }

    cargarPersonalDB()

    return () => {
      montado = false
    }
  }, [authFetch])

  // Cambia la disponibilidad de una persona.
  const cambiarDisponibilidad = (claveId, nuevaDisp) => {
    setPersonal((prev) =>
      prev.map((p) => ((p.rut || p.id) === claveId ? { ...p, disponibilidad: nuevaDisp } : p))
    )
    try {
      const guardados = leerDisponibilidadGuardada()
      guardados[claveId] = nuevaDisp
      localStorage.setItem(STORAGE_KEY_DISP, JSON.stringify(guardados))
    } catch {
      // Ignora fallos de almacenamiento local
    }
  }

  // ¿Puede el usuario actual cambiar la disponibilidad de esta persona?
  const puedeCambiar = (persona) =>
    gestionaTodos ||
    (rut && persona.rut && persona.rut === rut) ||
    (persona.nombre && persona.nombre === nombreCompleto)

  // Contadores por estado para el resumen.
  const claves = Object.keys(estadosDisponibilidad)
  const conteo = claves.reduce((acc, clave) => {
    acc[clave] = personal.filter((p) => p.disponibilidad === clave).length
    return acc
  }, {})

  return (
    <>
      <div className="vista-head">
        <h1>Disponibilidad</h1>
        <p>Estado operativo del personal en este momento. Para ver la ficha completa de cada integrante, usa &quot;Información personal&quot;.</p>
      </div>

      {/* Resumen por estado */}
      <div className="disp-resumen">
        {claves.map((clave) => {
          const est = estadosDisponibilidad[clave]
          return (
            <div className="disp-resumen__card" key={clave} style={{ '--c': est.color }}>
              <span className="disp-resumen__num">{conteo[clave]}</span>
              <span className="disp-resumen__label">{est.etiqueta}</span>
            </div>
          )
        })}
      </div>

      {/* Listado del personal */}
      <div className="panel-box">
        <div className="panel-box__titulo">
          <span><IconoGrupo width={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Personal ({personal.length})</span>
        </div>

        {cargando && (
          <div style={{ padding: '20px 4px', color: 'var(--gris-tenue)' }}>
            Cargando personal desde la base de datos...
          </div>
        )}

        {error && !cargando && (
          <div style={{ padding: '20px 4px', color: 'var(--rojo-claro)' }}>
            {error}
          </div>
        )}

        {!cargando && !error && (
          <div className="disp-lista">
            {personal.map((p) => {
              const claveId = p.rut || p.id
              const rangoInfo = getRango(p.rango)
              const est = estadosDisponibilidad[p.disponibilidad] ?? estadosDisponibilidad.libre
              const nombreMostrado = p.nombre || `${p.nombres || ''} ${p.apellidos || ''}`.trim()
              return (
                <div className="disp-fila" key={claveId}>
                  <div className="disp-fila__persona">
                    <span className="disp-fila__nombre">{nombreMostrado}</span>
                    <span className="disp-fila__rango">
                      {p.tipo_usuario === 'Aspirante'
                        ? 'Aspirante en formación'
                        : (rangoInfo.numero ? `${rangoInfo.numero} · ${rangoInfo.nombre}` : rangoInfo.nombre)}
                    </span>
                  </div>

                  {/* Estado actual + selector si puede cambiarlo */}
                  {puedeCambiar(p) ? (
                    <select
                      className="disp-fila__selector"
                      value={p.disponibilidad}
                      onChange={(e) => cambiarDisponibilidad(claveId, e.target.value)}
                      style={{ '--c': est.color }}
                    >
                      {claves.map((clave) => (
                        <option key={clave} value={clave}>
                          {estadosDisponibilidad[clave].etiqueta}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="disp-fila__badge" style={{ '--c': est.color }}>
                      {est.etiqueta}
                    </span>
                  )}
                </div>
              )
            })}

            {personal.length === 0 && (
              <div style={{ padding: '20px 4px', color: 'var(--gris-tenue)' }}>
                No hay personal registrado en la base de datos.
              </div>
            )}
          </div>
        )}
      </div>
    </>
  )
}
