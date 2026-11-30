import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { obtenerFotoUnidad } from '../../../../data/contenidoPublico'
import EstadoBadge from '../../../../components/ui/EstadoBadge'
import EmergenciasResumen from '../../../../components/ui/EmergenciasResumen'
import {
  IconoFlecha,
  IconoReloj,
  IconoCamion,
  IconoPersona,
  IconoCorreo,
  IconoCasco,
  IconoFuego,
} from '../../../../components/ui/Icono'
import './Inicio.css'

export default function Inicio() {
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'
  
  // Estados para los datos de la base de datos
  const [emergenciasRecientes, setEmergenciasRecientes] = useState([])
  const [listaUnidades, setListaUnidades] = useState([])
  const [noticiasPublicas, setNoticiasPublicas] = useState([])
  const [guardiaActiva, setGuardiaActiva] = useState(null)

  useEffect(() => {
    const cargarDatos = async () => {
      // 1. Cargar Emergencias
      try {
        const resEmergencias = await fetch(`${API_URL}/api/Operacion/emergencias/listar/`)
        if (resEmergencias.ok) {
          const dataEmergencias = await resEmergencias.json()
          setEmergenciasRecientes(dataEmergencias.slice(0, 4)) 
        }
      } catch (error) {
        console.error("Error al cargar emergencias en el inicio:", error)
      }

      // 2. Cargar Unidades (Material Mayor)
      try {
        const resUnidades = await fetch(`${API_URL}/api/Operacion/MaterialMayor/listar/`)
        if (resUnidades.ok) {
          const dataUnidades = await resUnidades.json()
          setListaUnidades(dataUnidades) 
        }
      } catch (error) {
        console.error("Error al cargar las unidades en el inicio:", error)
      }

      // 3. Cargar solo Noticias Públicas desde Django
      try {
        const resNoticias = await fetch(`${API_URL}/api/Administracion/noticias/`)
        if (resNoticias.ok) {
          const dataNoticias = await resNoticias.json()
          // Filtramos solo aquellas cuya categoría sea público (insensible a tildes o mayúsculas)
          const soloPublicas = dataNoticias.filter(n => {
            const cat = (n.categoria || '').toLowerCase()
            return cat === 'público' || cat === 'publico'
          })
          setNoticiasPublicas(soloPublicas)
        }
      } catch (error) {
        console.error("Error al cargar noticias en el inicio:", error)
      }

      // 4. Cargar Turno / Guardia activa desde Django
      try {
        const resGuardia = await fetch(`${API_URL}/api/Administracion/guardias/activo/`)
        if (resGuardia.ok) {
          const dataGuardia = await resGuardia.json()
          setGuardiaActiva(dataGuardia)
        }
      } catch (error) {
        console.error("Error al cargar guardia activa en el inicio:", error)
      }
    }
    
    cargarDatos()
  }, [API_URL])

  const disponibles = listaUnidades.filter(
    (u) => u.estado && u.estado.toLowerCase() === 'disponible'
  ).length

  const turnoTitulo = guardiaActiva?.activo
    ? (guardiaActiva.titulo || guardiaActiva.tipo)
    : 'Sin guardia programada'

  const turnoDetalle = guardiaActiva?.activo
    ? [
        guardiaActiva.fecha ? formatearFecha(guardiaActiva.fecha) : '',
        guardiaActiva.horario || '',
        guardiaActiva.encargado ? `Encargado: ${guardiaActiva.encargado}` : '',
        guardiaActiva.cupos > 0 ? `${guardiaActiva.anotados_count}/${guardiaActiva.cupos} bomberos` : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : 'Consulta o programa las planillas de guardia en el panel interno'

  const turnoEstado = guardiaActiva?.activo
    ? (guardiaActiva.etiqueta_estado || 'EN SERVICIO')
    : 'SIN TURNO'

  return (
    <>
      {/* ---------- HERO ---------- */}
      <section className="hero">
        <div className="hero__fondo" aria-hidden="true" />
        <div className="contenedor hero__contenido">
          <span className="hero__eyebrow">
            3ra Compañía de Bomberos de Calama · Fundada 1958
          </span>
          <h1 className="hero__titulo">
            Unión es <span>Fuerza</span>
          </h1>
          <p className="hero__bajada">
            Plataforma oficial de la Tercera Compañía. Conoce nuestra historia,
            revisa el material mayor, mantente al tanto de las emergencias y
            únete como voluntario al servicio de la comunidad.
          </p>
          <div className="hero__acciones">
            <Link to="/postular" className="btn btn-primario">
              Quiero ser voluntario <IconoFlecha width={18} />
            </Link>
            <Link to="/unidades" className="btn btn-fantasma">
              Ver material mayor
            </Link>
          </div>

          <dl className="hero__stats">
            <div>
              <dt>68</dt>
              <dd>Años de servicio</dd>
            </div>
            <div>
              <dt>4</dt>
              <dd>Especialidades operativas</dd>
            </div>
            <div>
              <dt>{disponibles}</dt>
              <dd>Unidades disponibles ahora</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* ---------- BANNER DE TURNO (HU-08) ---------- */}
      <section className="contenedor">
        <div className="turno-banner" role="status">
          <div className="turno-banner__izq">
            <IconoReloj width={20} />
            <span className="turno-banner__rotulo">Turno activo</span>
          </div>
          <div className="turno-banner__centro">
            <strong>{turnoTitulo}</strong>
            <span>{turnoDetalle}</span>
          </div>
          <span className="turno-banner__pulso">{turnoEstado}</span>
        </div>
      </section>

      {/* ---------- ACCESOS / MÓDULOS PÚBLICOS ---------- */}
      <section className="seccion">
        <div className="contenedor">
          <span className="eyebrow">Portal público</span>
          <h2 className="titulo-seccion">Todo en un solo lugar</h2>
          <p className="subtitulo-seccion">
            Acceso directo a la información institucional de la compañía y a los
            canales de participación ciudadana.
          </p>

          <div className="accesos-grid">
            {[
              {
                icono: <IconoCasco width={26} />,
                titulo: 'Nuestra historia',
                texto:
                  'Trayectoria, valores y especialidades de la 3ra Compañía.',
                a: '/nosotros',
                cta: 'Conocer la compañía',
              },
              {
                icono: <IconoCamion width={26} />,
                titulo: 'Catálogo de material mayor',
                texto:
                  'Unidades operativas, características técnicas y disponibilidad.',
                a: '/unidades',
                cta: 'Ver unidades',
              },
              {
                icono: <IconoPersona width={26} />,
                titulo: 'Postulación de voluntarios',
                texto:
                  'Envía tu solicitud de ingreso y antecedentes en línea.',
                a: '/postular',
                cta: 'Postular ahora',
                destacado: true,
              },
              {
                icono: <IconoCorreo width={26} />,
                titulo: 'Formulario de contacto',
                texto:
                  'Realiza consultas o solicitudes administrativas a la institución.',
                a: '/contacto',
                cta: 'Escribir mensaje',
              },
            ].map((c) => (
              <Link
                to={c.a}
                key={c.titulo}
                className={`acceso-card ${
                  c.destacado ? 'acceso-card--destacado' : ''
                }`}
              >
                <span className="acceso-card__icono">{c.icono}</span>
                <h3>{c.titulo}</h3>
                <p>{c.texto}</p>
                <span className="acceso-card__cta">
                  {c.cta} <IconoFlecha width={16} />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- ESTADÍSTICAS DE EMERGENCIAS DEL AÑO ---------- */}
      <section className="seccion">
        <div className="contenedor">
          <span className="eyebrow">
            <IconoFuego width={15} /> Respuesta a la comunidad
          </span>
          <h2 className="titulo-seccion">Emergencias atendidas en Calama</h2>
          <p className="subtitulo-seccion" style={{ marginBottom: 40 }}>
            Nuestro compromiso con la ciudad, reflejado en cada llamado atendido
            durante el año.
          </p>
          <EmergenciasResumen variante="publico" />
        </div>
      </section>

      {/* ---------- EMERGENCIAS RECIENTES (HU-06) ---------- */}
      <section className="seccion seccion--alt" id="emergencias">
        <div className="contenedor emergencias">
          <div className="emergencias__head">
            <div>
              <span className="eyebrow">
                <IconoFuego width={15} /> Transparencia operativa
              </span>
              <h2 className="titulo-seccion">Emergencias recientes</h2>
              <p className="subtitulo-seccion">
                Últimos llamados atendidos por la compañía. Por seguridad, no se
                publican direcciones exactas.
              </p>
            </div>
          </div>

          <div className="emergencias__tabla" role="table">
            <div className="emergencias__fila emergencias__fila--head" role="row">
              <span>Clave</span>
              <span>Sector</span>
              <span>Fecha</span>
              <span>Hora</span>
            </div>
            {emergenciasRecientes.map((e) => (
              <div className="emergencias__fila" role="row" key={e.id}>
                <span className="emergencias__clave">
                  <i aria-hidden="true" /> {e.clave}
                </span>
                <span>{e.sector}</span>
                <span>{formatearFecha(e.fecha)}</span>
                <span className="emergencias__hora">{e.hora}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- VISTA RÁPIDA DE UNIDADES ---------- */}
      <section className="seccion">
        <div className="contenedor">
          <span className="eyebrow">Material mayor</span>
          <h2 className="titulo-seccion">Nuestras unidades</h2>
          <div className="unidades-preview">
            {listaUnidades.slice(0, 3).map((u) => {
              const codigo = u.id_material || u.codigo || u.id
              const foto = obtenerFotoUnidad(u)
              return (
                <article className="unidad-mini" key={codigo || u.nombre}>
                  {foto && (
                    <div className="unidad-mini__media">
                      <img
                        src={foto.src}
                        alt={`Unidad ${codigo || u.nombre}`}
                        style={{ objectPosition: foto.posicion }}
                      />
                      <span className="unidad-mini__id">{codigo}</span>
                    </div>
                  )}
                  <div className="unidad-mini__cuerpo">
                    {!foto && <div className="unidad-mini__id">{codigo}</div>}
                    <h3>{u.nombre || codigo}</h3>
                    <p>{u.especialidad || u.tipo || u.descripcion}</p>
                    <EstadoBadge estado={u.estado} />
                  </div>
                </article>
              )
            })}
          </div>
          <Link to="/unidades" className="btn btn-fantasma" style={{ marginTop: 28 }}>
            Ver catálogo completo <IconoFlecha width={16} />
          </Link>
        </div>
      </section>

      {/* ---------- NOTICIAS PÚBLICAS DESTACADAS ---------- */}
      <section className="seccion seccion--alt">
        <div className="contenedor">
          <span className="eyebrow">Comunidad</span>
          <h2 className="titulo-seccion">Últimas noticias</h2>
          
          {noticiasPublicas.length === 0 ? (
            <p style={{ color: 'var(--color-texto-apagado, #888)' }}>
              No hay noticias públicas publicadas recientemente.
            </p>
          ) : (
            <div className="noticias-preview">
              {noticiasPublicas.slice(0, 4).map((n) => (
                <article className="noticia-mini" key={n.id}>
                  {n.foto && (
                    <div className="noticia-mini__media">
                      <img src={n.foto} alt={n.titulo} />
                    </div>
                  )}
                  <div className="noticia-mini__contenido">
                    <span className="noticia-mini__cat">{n.categoria}</span>
                    <h3>{n.titulo}</h3>
                    <p>{n.cuerpo || n.resumen}</p>
                    <time>{formatearFecha(n.fecha)}</time>
                  </div>
                </article>
              ))}
            </div>
          )}

          <Link to="/noticias" className="btn btn-fantasma" style={{ marginTop: 28 }}>
            Ver todas las noticias <IconoFlecha width={16} />
          </Link>
        </div>
      </section>

      {/* ---------- CTA FINAL ---------- */}
      <section className="cta-final">
        <div className="contenedor cta-final__caja">
          <h2>¿Listo para servir a tu comunidad?</h2>
          <p>
            Postular es el primer paso. Únete a una compañía con vocación,
            disciplina y más de seis décadas protegiendo Calama.
          </p>
          <Link to="/postular" className="btn btn-primario">
            Iniciar postulación <IconoFlecha width={18} />
          </Link>
        </div>
      </section>
    </>
  )
}

function formatearFecha(iso) {
  if (!iso) return ''
  return new Date(iso + 'T00:00:00').toLocaleDateString('es-CL', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}