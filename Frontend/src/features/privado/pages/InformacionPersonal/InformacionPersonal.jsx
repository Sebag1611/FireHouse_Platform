import { useState, useEffect } from 'react'
import { useSesion } from '../../context/SesionContext'
import {
  estadosDisponibilidad,
  regimenesLaborales,
} from '../../../../data/personal'
import { getRango, normalizarRango } from '../../../../data/roles'
import { formatearRutConGuion } from '../../../../data/formatoChileno'
import {
  IconoPersona, IconoCorreo, IconoUbicacion, IconoReloj, IconoCalendario, IconoEscudo
} from '../../../../components/ui/Icono'
import '../../estilos-panel.css'
import './InformacionPersonal.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

export default function InformacionPersonal() {
  const { authFetch } = useSesion()

  const [personal, setPersonal] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)

  const [busqueda, setBusqueda] = useState('')
  const [filtroRegimen, setFiltroRegimen] = useState('todos')
  const [filtroRol, setFiltroRol] = useState('todos')
  // Ficha expandida (RUT de la persona) o null.
  const [expandido, setExpandido] = useState(null)

  // Cargar lista completa de bomberos y aspirantes desde la Base de Datos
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
        if (Array.isArray(data)) {
          setPersonal(data)
        } else {
          setPersonal([])
        }
      } catch (err) {
        console.error('Error al obtener personal de la BD:', err)
        if (montado) {
          setError('No se pudo conectar con el servidor para cargar el personal institucional.')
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

  // Aplica búsqueda por nombre, RUT o correo, además de filtros por régimen y rol
  const filtrados = personal.filter((p) => {
    const termino = busqueda.toLowerCase().trim()
    const coincideBusqueda =
      !termino ||
      (p.nombre && p.nombre.toLowerCase().includes(termino)) ||
      (p.rut && p.rut.toLowerCase().includes(termino)) ||
      (p.correo && p.correo.toLowerCase().includes(termino)) ||
      (p.rango && p.rango.toLowerCase().includes(termino))

    const coincideRegimen =
      filtroRegimen === 'todos' || (p.regimen && p.regimen === filtroRegimen)

    const coincideRol =
      filtroRol === 'todos' ||
      (filtroRol === 'bomberos' && p.tipo_usuario === 'Bombero') ||
      (filtroRol === 'aspirantes' && p.tipo_usuario === 'Aspirante')

    return coincideBusqueda && coincideRegimen && coincideRol
  })

  return (
    <>
      <div className="vista-head">
        <h1>Información personal</h1>
        <p>
          Ficha oficial de cada integrante registrado en la compañía: datos de contacto, nivel operativo y régimen laboral.
        </p>
      </div>

      {/* Filtros */}
      <div className="info-filtros">
        <input
          className="info-buscador"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre, RUT o correo..."
        />

        <select
          className="info-filtro-regimen"
          value={filtroRol}
          onChange={(e) => setFiltroRol(e.target.value)}
        >
          <option value="todos">Todos los estamentos</option>
          <option value="bomberos">Solo Bomberos</option>
          <option value="aspirantes">Solo Aspirantes</option>
        </select>

        <select
          className="info-filtro-regimen"
          value={filtroRegimen}
          onChange={(e) => setFiltroRegimen(e.target.value)}
        >
          <option value="todos">Todos los regímenes</option>
          {Object.keys(regimenesLaborales).map((clave) => (
            <option key={clave} value={clave}>
              {regimenesLaborales[clave].etiqueta}
            </option>
          ))}
        </select>
      </div>

      {/* Estado de Carga / Error */}
      {cargando && (
        <div className="panel-box info-vacio">
          Cargando personal desde la base de datos...
        </div>
      )}

      {error && !cargando && (
        <div className="panel-box info-vacio" style={{ color: 'var(--rojo-claro)' }}>
          {error}
        </div>
      )}

      {/* Grid de Fichas de Personal de la Base de Datos */}
      {!cargando && !error && (
        <div className="info-grid">
          {filtrados.map((p) => {
            const claveId = p.rut || p.id
            const rangoInfo = getRango(p.rango)
            const disp = estadosDisponibilidad[p.disponibilidad] ?? estadosDisponibilidad.libre
            const regClave = p.regimen || '5x2'
            const reg = regimenesLaborales[regClave] ?? { etiqueta: regClave, descripcion: 'Jornada laboral registrada' }
            const abierto = expandido === claveId
            const rutLegible = p.rut ? formatearRutConGuion(p.rut) : 'Sin RUT'

            return (
              <article className={`info-card ${abierto ? 'info-card--abierto' : ''}`} key={claveId}>
                <button
                  type="button"
                  className="info-card__cabecera"
                  onClick={() => setExpandido(abierto ? null : claveId)}
                >
                  <span className="info-card__avatar">
                    <IconoPersona width={26} />
                  </span>
                  <span className="info-card__id">
                    <span className="info-card__nombre">
                      {p.nombre || `${p.nombres || ''} ${p.apellidos || ''}`.trim()}
                    </span>
                    <span className="info-card__rango">
                      {p.tipo_usuario === 'Aspirante' ? (
                        'Aspirante en formación'
                      ) : (
                        rangoInfo.numero
                          ? `${rangoInfo.numero} · ${rangoInfo.nombre}`
                          : (rangoInfo.nombre || normalizarRango(p.rango))
                      )}
                      {p.nivel && ` · ${p.nivel}`}
                    </span>
                  </span>
                  <span className="info-card__regimen" title="Régimen laboral">
                    {reg.etiqueta}
                  </span>
                </button>

                {abierto && (
                  <div className="info-card__detalle">
                    <div className="info-dato">
                      <IconoEscudo width={15} />
                      <span><b>RUT:</b> {rutLegible}</span>
                    </div>
                    <div className="info-dato">
                      <IconoReloj width={15} />
                      <span><b>Régimen:</b> {reg.etiqueta} — {reg.descripcion}</span>
                    </div>
                    <div className="info-dato">
                      <span className="info-dato__disp" style={{ '--c': disp.color }}>●</span>
                      <span><b>Estado operativo:</b> {p.estado === 'activo' ? 'Activo en servicio' : 'Inactivo / Libre'}</span>
                    </div>
                    <div className="info-dato">
                      <IconoCorreo width={15} />
                      <span><b>Correo:</b> {p.correo || 'No registrado'}</span>
                    </div>
                    <div className="info-dato">
                      <IconoUbicacion width={15} />
                      <span><b>Dirección:</b> {p.direccion || 'No registrada'}</span>
                    </div>
                    <div className="info-dato">
                      <IconoCalendario width={15} />
                      <span><b>Fecha de ingreso:</b> {p.fecha_ingreso || p.ingreso || 'No registrada'}</span>
                    </div>
                    <div className="info-dato">
                      <IconoPersona width={15} />
                      <span><b>Teléfono:</b> {p.telefono || 'No registrado'} · <b>Rol:</b> {p.tipo_usuario || 'Bombero'}</span>
                    </div>
                  </div>
                )}
              </article>
            )
          })}

          {filtrados.length === 0 && (
            <div className="panel-box info-vacio">
              No se encontraron integrantes en la base de datos con esos criterios.
            </div>
          )}
        </div>
      )}
    </>
  )
}
