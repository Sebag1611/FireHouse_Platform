import { Suspense, lazy, useState, useEffect } from 'react'
// Eliminamos la importación de ESTADOS_OPERATIVOS si estaba en un archivo separado,
// o puedes actualizar el archivo contenidoPublico.js con este nuevo diccionario.
import { useSesion } from '../../context/SesionContext' 
import { IconoUbicacion } from '../../../../components/ui/Icono'
import MapaErrorBoundary from './MapaErrorBoundary'
import ModalUbicacionUnidad from './ModalUbicacionUnidad'
import '../../estilos-panel.css'
import './UnidadesOperativas.css'

const MapaMaterialMayor = lazy(() => import('./MapaMaterialMayor'))

// 1. Definimos las claves exactas que espera tu base de datos (Django)
const OPCIONES = ['disponible', 'emergencia', 'servicio', 'taller']

// 2. Mapeamos cada clave de la BD a su etiqueta visual y color
const ESTADOS_OPERATIVOS = {
  disponible: { etiqueta: 'Disponible', color: 'var(--disponible, #27c26e)' },
  emergencia: { etiqueta: 'En Emergencia', color: 'var(--emergencia, #e63946)' },
  servicio:   { etiqueta: 'Acto de Servicio', color: 'var(--servicio, #eab308)' },
  taller:     { etiqueta: 'Fuera de Servicio', color: 'var(--taller, #8b949e)' }
}

export default function UnidadesOperativas() {
  const { rango, tipo } = useSesion()
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'; 

  const [unidades, setUnidades] = useState([])
  const [unidadEditandoUbicacion, setUnidadEditandoUbicacion] = useState(null)

  const rangoActual = rango ? rango.toLowerCase() : ''
  const tipoActual = tipo ? tipo.toLowerCase() : ''

  const rolesAutorizados = ['capitán', 'capitan', 'director', 'teniente']
  const tienePermiso = rolesAutorizados.some(
    (rol) => rangoActual.includes(rol) || tipoActual.includes(rol)
  )

  const puedeCambiar = tienePermiso
  const puedeMover = tienePermiso

  useEffect(() => {
    const cargarMaterialMayor = async () => {
      try {
        const respuesta = await fetch(`${API_URL}/api/Operacion/MaterialMayor/listar/`);
        if (respuesta.ok) {
          const data = await respuesta.json();
          setUnidades(data);
        }
      } catch (error) {
        console.error("Error al cargar Material Mayor:", error);
      }
    };
    cargarMaterialMayor();
  }, [API_URL]);

  const cambiarEstado = async (id_material, nuevoEstado) => {
    // nuevoEstado ahora será exactamente 'disponible', 'emergencia', 'servicio' o 'taller'
    setUnidades((prev) =>
      prev.map((u) => (u.id_material === id_material ? { ...u, estado: nuevoEstado } : u))
    )

    try {
      const respuesta = await fetch(`${API_URL}/api/Operacion/MaterialMayor/${id_material}/editar/`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          estado: nuevoEstado // Se envía el valor simplificado a Django
        })
      });

      if (!respuesta.ok) {
        console.error("El backend rechazó la actualización del estado.");
      }
    } catch (error) {
      console.error("Error de conexión con el backend:", error);
    }
  }

  const guardarUbicacion = async (id_material, { latitud, longitud }) => {
    try {
      const respuesta = await fetch(`${API_URL}/api/Operacion/MaterialMayor/${id_material}/editar/`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ latitud, longitud }),
      })

      const data = await respuesta.json().catch(() => ({}))
      if (!respuesta.ok) {
        return { ok: false, error: data.error || 'El backend rechazó la actualización de coordenadas.' }
      }

      const actualizada = data.data || {}
      setUnidades((prev) =>
        prev.map((u) =>
          u.id_material === id_material
            ? {
                ...u,
                latitud: actualizada.latitud !== undefined ? actualizada.latitud : latitud,
                longitud: actualizada.longitud !== undefined ? actualizada.longitud : longitud,
              }
            : u
        )
      )
      setUnidadEditandoUbicacion(null)
      return { ok: true }
    } catch (error) {
      console.error('Error al actualizar coordenadas de unidad:', error)
      return { ok: false, error: 'Error de conexión con el servidor.' }
    }
  }

  return (
    <>
      <div className="vista-head">
        <h1>Material Mayor</h1>
        <p>Pizarra operativa: estado y ubicación de las unidades en tiempo real.</p>
      </div>

      <MapaErrorBoundary>
        <Suspense fallback={<div className="mapa-cargando">Cargando mapa operativo...</div>}>
          <MapaMaterialMayor unidades={unidades} />
        </Suspense>
      </MapaErrorBoundary>

      <div className="unidades-panel-grid">
        {unidades.map((u) => {
          // Normalizamos el estado que viene de la BD a minúsculas para que coincida con el diccionario
          const estadoKey = u.estado ? u.estado.toLowerCase() : 'taller'
          const est = ESTADOS_OPERATIVOS[estadoKey] ?? ESTADOS_OPERATIVOS.taller
          
          return (
            <div className="unidad-panel-card" key={u.id_material}>
              <div className="unidad-panel-card__head">
                <span className="unidad-panel-card__id">{u.id_material}</span>
                <span className="unidad-panel-card__estado" style={{ '--c': est.color }}><i /> {est.etiqueta}</span>
              </div>
              
              <h3>{u.nombre}</h3>
              <span className="unidad-panel-card__tipo">{u.especialidad || 'Sin especialidad'}</span>
              
              {puedeCambiar ? (
                <div className="unidad-panel-card__acciones">
                  <label>Cambiar estado</label>
                  <select 
                    value={estadoKey} 
                    onChange={(e) => cambiarEstado(u.id_material, e.target.value)}
                  >
                    {/* El value del option es la clave de la BD (ej: 'emergencia'), 
                        pero el texto visible es la etiqueta formal (ej: 'En Emergencia') */}
                    {OPCIONES.map((o) => (
                      <option key={o} value={o}>{ESTADOS_OPERATIVOS[o].etiqueta}</option>
                    ))}
                  </select>
                  {puedeMover && (
                    <button
                      type="button"
                      className="btn-mini"
                      style={{ marginTop: 8, width: '100%' }}
                      onClick={() => setUnidadEditandoUbicacion(u)}
                    >
                      <IconoUbicacion width={14} /> Mover ubicación
                    </button>
                  )}
                </div>
              ) : (
                <p className="unidad-panel-card__solo-lectura">
                  Puedes ver la ubicación y el estado. Solo tenientes, capitán y directora pueden modificarlos.
                </p>
              )}
            </div>
          )
        })}
      </div>

      {unidadEditandoUbicacion && (
        <ModalUbicacionUnidad
          unidad={unidadEditandoUbicacion}
          onGuardar={guardarUbicacion}
          onCerrar={() => setUnidadEditandoUbicacion(null)}
        />
      )}
    </>
  )
}