import { useState, useEffect } from 'react'
import { ESTADOS_OPERATIVOS, obtenerFotoUnidad } from '../../../../data/contenidoPublico'
import EstadoBadge from '../../../../components/ui/EstadoBadge'
import { IconoCamion } from '../../../../components/ui/Icono'
import './Unidades.css'

const filtros = [
  { clave: 'todos', etiqueta: 'Todas' },
  { clave: 'disponible', etiqueta: 'Disponibles' },
  { clave: 'emergencia', etiqueta: 'En emergencia' },
  { clave: 'servicio', etiqueta: 'En servicio' },
  { clave: 'taller', etiqueta: 'Fuera de servicio' },
]

export default function Unidades() {
  const [filtro, setFiltro] = useState('todos')
  const [unidades, setUnidades] = useState([]) // Inicia vacío esperando al backend
  const API_URL = import.meta.env.VITE_API_URL

  // 1. GET: OBTENER MATERIAL MAYOR AL CARGAR LA VISTA
  useEffect(() => {
    const cargarUnidades = async () => {
      try {
        const respuesta = await fetch(`${API_URL}/api/Operacion/MaterialMayor/listar/`)
        if (respuesta.ok) {
          const data = await respuesta.json()
          setUnidades(data)
        }
      } catch (error) {
        console.error("Error al cargar las unidades:", error)
      }
    }
    cargarUnidades()
  }, [API_URL])

  const lista =
    filtro === 'todos'
      ? unidades
      : unidades.filter((u) => (u.estado || '').toLowerCase() === filtro)

  return (
    <>
      <header className="page-head">
        <div className="contenedor">
          <span className="eyebrow">Catálogo de material mayor</span>
          <h1>Nuestras unidades</h1>
          <p>
            Equipamiento operativo de la 3ra Compañía. Cada carro muestra su
            especialidad, características técnicas y disponibilidad actual.
          </p>
        </div>
      </header>

      <section className="seccion">
        <div className="contenedor">
          {/* Leyenda de estados */}
          <div className="leyenda">
            {Object.entries(ESTADOS_OPERATIVOS).map(([k, v]) => (
              <span className="leyenda__item" key={k}>
                <i style={{ background: v.color }} /> {v.etiqueta}
              </span>
            ))}
          </div>

          {/* Filtros */}
          <div className="filtros" role="tablist" aria-label="Filtrar unidades">
            {filtros.map((f) => (
              <button
                key={f.clave}
                role="tab"
                aria-selected={filtro === f.clave}
                className={`filtros__btn ${
                  filtro === f.clave ? 'filtros__btn--activo' : ''
                }`}
                onClick={() => setFiltro(f.clave)}
              >
                {f.etiqueta}
              </button>
            ))}
          </div>

          {/* Grid de unidades */}
          {lista.length === 0 ? (
            <p className="vacio">No hay unidades en este estado por ahora.</p>
          ) : (
            <div className="unidades-grid">
              {lista.map((u) => {
                const foto = obtenerFotoUnidad(u)
                return (
                  <article className="unidad-card" key={u.id_material}>
                    <div className="unidad-card__media">
                      {foto ? (
                        <img
                          src={foto.src}
                          alt={`Unidad ${u.id_material}${u.nombre ? ` - ${u.nombre}` : ''}`}
                          className="unidad-card__img"
                          style={{ objectPosition: foto.posicion }}
                        />
                      ) : (
                        <IconoCamion width={48} />
                      )}
                      {/* Reemplazamos u.id por u.id_material según Django */}
                      <span className="unidad-card__codigo">{u.id_material}</span>
                    </div>
                    <div className="unidad-card__cuerpo">
                    <div className="unidad-card__top">
                      <h3>{u.nombre}</h3>
                      <EstadoBadge estado={u.estado} />
                    </div>
                    {/* Reemplazamos u.tipo por u.especialidad según Django */}
                    <span className="unidad-card__tipo">{u.especialidad}</span>
                    <p>{u.descripcion}</p>
                    <dl className="unidad-card__specs">
                      <div>
                        <dt>Marca</dt>
                        <dd>{u.marca}</dd>
                      </div>
                      <div>
                        <dt>Año</dt>
                        <dd>{u.anio}</dd>
                      </div>
                    </dl>
                  </div>
                </article>
                )
              })}
            </div>
          )}
        </div>
      </section>
    </>
  )
}
