import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useSesion } from '../../context/SesionContext'
import { ROUTES } from '../../../../app/routes'
import { IconoGrupo, IconoCamion, IconoCalendario, IconoBandeja } from '../../../../components/ui/Icono'
import EmergenciasResumen from '../../../../components/ui/EmergenciasResumen'
import '../../estilos-panel.css'

function formatearFechaCorta(iso) {
  if (!iso) return ''
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('es-CL', { day: '2-digit', month: 'short' })
}

export default function Dashboard() {
  const { rut, nombreCompleto, rango, nivel, tipo } = useSesion()
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

  // Estados para contadores reales desde Supabase/Django
  const [totalBomberosActivos, setTotalBomberosActivos] = useState(0)
  const [unidadesDisponibles, setUnidadesDisponibles] = useState(0)
  const [turnosAbiertos, setTurnosAbiertos] = useState(0)
  const [planillasGuardia, setPlanillasGuardia] = useState([])
  const [comunicadosRecientes, setComunicadosRecientes] = useState([])
  const [totalPostulacionesPendientes, setTotalPostulacionesPendientes] = useState(0)

  // Consulta en paralelo al backend en tiempo real
  useEffect(() => {
    const cargarDatos = async () => {
      try {
        const peticiones = [
          fetch(`${API_URL}/api/Administracion/Personal/listar/`),
          fetch(`${API_URL}/api/Operacion/MaterialMayor/listar/`),
          fetch(`${API_URL}/api/Administracion/guardias/listar/`),
          fetch(`${API_URL}/api/Administracion/comunicados/`),
        ]

        // Solo consulta postulaciones si el usuario tiene sesión iniciada con su RUT
        if (rut) {
          peticiones.push(fetch(`${API_URL}/api/Administracion/Postulaciones/listar/?rut=${rut}`))
        }

        const [resBomberos, resUnidades, resGuardias, resComunicados, resPostulaciones] = await Promise.allSettled(peticiones)

        // 1. Contar solo bomberos activos
        if (resBomberos.status === 'fulfilled' && resBomberos.value.ok) {
          const dataBomberos = await resBomberos.value.json()
          const activos = dataBomberos.filter((b) => {
            if (b.estado === false) return false
            if (b.estado === true) return true
            const est = String(b.estado || '').toLowerCase().trim()
            return est === 'activo' || est === 'true'
          }).length
          setTotalBomberosActivos(activos)
        }

        // 2. Contar unidades disponibles
        if (resUnidades.status === 'fulfilled' && resUnidades.value.ok) {
          const dataUnidades = await resUnidades.value.json()
          const disponibles = dataUnidades.filter(
            (u) => u.estado && u.estado.toLowerCase().trim() === 'disponible'
          ).length
          setUnidadesDisponibles(disponibles)
        }

        // 3. Cargar planillas de guardia y contar bloques abiertos
        if (resGuardias.status === 'fulfilled' && resGuardias.value.ok) {
          const dataGuardias = await resGuardias.value.json()
          const lista = Array.isArray(dataGuardias) ? dataGuardias : []
          setPlanillasGuardia(lista)

          const abiertos = lista.reduce((acc, pl) => {
            if (pl.estado === 'CERRADA' || pl.bloqueada || pl.vencida) return acc
            const bloquesDisp = (pl.bloques || []).filter(
              (b) =>
                !b.vencido &&
                !b.bloqueado &&
                b.estado !== 'CERRADA' &&
                (b.anotados?.length || 0) < b.cupos
            ).length
            return acc + bloquesDisp
          }, 0)
          setTurnosAbiertos(abiertos)
        }

        // 4. Cargar últimos comunicados
        if (resComunicados && resComunicados.status === 'fulfilled' && resComunicados.value.ok) {
          const dataComunicados = await resComunicados.value.json()
          setComunicadosRecientes(Array.isArray(dataComunicados) ? dataComunicados : [])
        }

        // 5. Contar postulaciones pendientes en tiempo real
        if (resPostulaciones && resPostulaciones.status === 'fulfilled' && resPostulaciones.value.ok) {
          const dataPostulaciones = await resPostulaciones.value.json()
          const pendientes = dataPostulaciones.filter(
            (p) => String(p.estado || '').toLowerCase().trim() === 'pendiente'
          ).length
          setTotalPostulacionesPendientes(pendientes)
        }
      } catch (error) {
        console.error("Error al cargar los datos del dashboard:", error)
      }
    }

    cargarDatos()
  }, [API_URL, rut])

  const stats = [
    { valor: totalBomberosActivos, label: 'Bomberos activos', clase: 'stat-card--verde', icono: IconoGrupo },
    { valor: unidadesDisponibles, label: 'Unidades disponibles', clase: 'stat-card--claro', icono: IconoCamion },
    { valor: turnosAbiertos, label: 'Turnos abiertos', clase: 'stat-card--ambar', icono: IconoCalendario },
    { valor: totalPostulacionesPendientes, label: 'Postulaciones pendientes', clase: 'stat-card--rojo', icono: IconoBandeja },
  ]

  const primerNombre = nombreCompleto ? nombreCompleto.split(' ')[0] : 'Bombero'
  const etiquetaCargo = rango || tipo || 'Sin Rango'
  const etiquetaNivel = nivel ? ` · ${nivel}` : ''
  const tipoActual = tipo ? tipo.toLowerCase() : ''

  const puedeVerComunicados = true
  const puedeVerTurnos = tipoActual !== 'aspirante'

  return (
    <>
      <div className="vista-head">
        <h1>Hola, {primerNombre}</h1>
        <p>Sesión iniciada como {etiquetaCargo}{etiquetaNivel}</p>
      </div>

      <div className="stats-grid">
        {stats.map((s) => (
          <div className={`stat-card ${s.clase}`} key={s.label}>
            <div className="stat-card__valor">{s.valor}</div>
            <div className="stat-card__label">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="panel-box" style={{ marginBottom: 22 }}>
        <div className="panel-box__titulo">Emergencias atendidas este año</div>
        <EmergenciasResumen variante="panel" />
      </div>

      <div className="panel-dashboard-grid">
        {puedeVerComunicados && (
          <div className="panel-box">
            <div className="panel-box__titulo">
              <span>Últimos comunicados</span>
              <Link to={ROUTES.PANEL_COMUNICADOS} className="btn-mini">Ir a Comunicados</Link>
            </div>
            {comunicadosRecientes.length === 0 ? (
              <p style={{ color: 'var(--gris-tenue)', fontSize: '0.9rem' }}>
                No hay comunicados publicados aún.
              </p>
            ) : (
              comunicadosRecientes.slice(0, 3).map((c) => (
                <div className="mini-fila" key={c.id}>
                  <div>
                    <strong>{c.titulo}</strong>
                    <span>{c.tipo} · {c.autor}</span>
                  </div>
                  <time>{formatearFechaCorta(c.fecha)}</time>
                </div>
              ))
            )}
          </div>
        )}

        {puedeVerTurnos && (
          <div className="panel-box">
            <div className="panel-box__titulo">
              <span>Planillas de turno y guardia</span>
              <Link to={ROUTES.PANEL_TURNOS} className="btn-mini">Ir a Turnos</Link>
            </div>
            {planillasGuardia.length === 0 ? (
              <p style={{ color: 'var(--gris-tenue)', fontSize: '0.9rem' }}>
                No hay planillas de guardia publicadas actualmente.
              </p>
            ) : (
              planillasGuardia.slice(0, 4).map((p) => {
                const bloques = p.bloques || []
                const totalAnotados = bloques.reduce((s, b) => s + (b.anotados?.length || 0), 0)
                const totalCupos = bloques.reduce((s, b) => s + (b.cupos || 0), 0)
                const rangoFechas = p.fecha_inicio && p.fecha_fin
                  ? `${formatearFechaCorta(p.fecha_inicio)} – ${formatearFechaCorta(p.fecha_fin)}`
                  : ''
                return (
                  <div className="mini-fila" key={p.id}>
                    <div>
                      <strong>{p.titulo}</strong>
                      <span>
                        {rangoFechas}
                        {p.encargado?.nombre ? ` · ${p.encargado.nombre}` : ''}
                      </span>
                    </div>
                    <span className="cupos-mini">{totalAnotados}/{totalCupos} cupos</span>
                  </div>
                )
              })
            )}
          </div>
        )}
      </div>
    </>
  )
}
