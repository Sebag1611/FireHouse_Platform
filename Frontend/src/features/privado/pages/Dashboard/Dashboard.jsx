import { useState, useEffect } from 'react'
import { useSesion } from '../../context/SesionContext' 
import { comunicados, planillasTurno } from '../../../../data/personal'
import { IconoGrupo, IconoCamion, IconoCalendario, IconoBandeja } from '../../../../components/ui/Icono'
import EmergenciasResumen from '../../../../components/ui/EmergenciasResumen'
import '../../estilos-panel.css'

export default function Dashboard() {
  const { rut, nombreCompleto, rango, nivel, tipo } = useSesion()
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

  // Estados para contadores reales desde Supabase/Django
  const [totalBomberosActivos, setTotalBomberosActivos] = useState(0)
  const [unidadesDisponibles, setUnidadesDisponibles] = useState(0)
  const [totalPostulacionesPendientes, setTotalPostulacionesPendientes] = useState(0)

  // Consulta en paralelo al backend en tiempo real
  useEffect(() => {
    const cargarDatos = async () => {
      try {
        const peticiones = [
          fetch(`${API_URL}/api/Administracion/Personal/listar/`),
          fetch(`${API_URL}/api/Operacion/MaterialMayor/listar/`)
        ]

        // Solo consulta postulaciones si el usuario tiene sesión iniciada con su RUT
        if (rut) {
          peticiones.push(fetch(`${API_URL}/api/Administracion/Postulaciones/listar/?rut=${rut}`))
        }

        const [resBomberos, resUnidades, resPostulaciones] = await Promise.allSettled(peticiones)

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

        // 3. Contar postulaciones pendientes en tiempo real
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
    { valor: 0, label: 'Turnos abiertos', clase: 'stat-card--ambar', icono: IconoCalendario },
    { valor: totalPostulacionesPendientes, label: 'Postulaciones pendientes', clase: 'stat-card--rojo', icono: IconoBandeja },
  ]

  const primerNombre = nombreCompleto ? nombreCompleto.split(' ')[0] : 'Bombero'
  const etiquetaCargo = rango || tipo || 'Sin Rango'
  const etiquetaNivel = nivel ? ` · ${nivel}` : ''
  const rangoActual = rango ? rango.toLowerCase() : ''
  const tipoActual = tipo ? tipo.toLowerCase() : ''

  const puedeVerComunicados = ['capitán', 'capitan', 'director', 'teniente'].includes(rangoActual) || ['capitán', 'capitan', 'director', 'teniente'].includes(tipoActual)
  const puedeVerTurnos = ['capitán', 'capitan', 'director'].includes(rangoActual) || ['capitán', 'capitan', 'director'].includes(tipoActual)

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
            <div className="panel-box__titulo">Últimos comunicados</div>
            {comunicados.slice(0, 3).map((c) => (
              <div className="mini-fila" key={c.id}>
                <div>
                  <strong>{c.titulo}</strong>
                  <span>{c.tipo} · {c.autor}</span>
                </div>
                <time>{c.fecha}</time>
              </div>
            ))}
          </div>
        )}

        {puedeVerTurnos && (
          <div className="panel-box">
            <div className="panel-box__titulo">Planillas de turno</div>
            {planillasTurno.map((p) => {
              const totalAnotados = p.bloques.reduce((s, b) => s + b.anotados.length, 0)
              return (
                <div className="mini-fila" key={p.id}>
                  <div>
                    <strong>{p.titulo}</strong>
                    <span>{p.subtitulo}</span>
                  </div>
                  <span className="cupos-mini">{totalAnotados} anotados</span>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}