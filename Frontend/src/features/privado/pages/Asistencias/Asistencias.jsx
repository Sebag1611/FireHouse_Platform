import { useState, useEffect, useMemo, useRef } from 'react'
import { useSesion } from '../../context/SesionContext'
import {
  IconoFuego, IconoCurso, IconoEscudo, IconoDocumentos,
  IconoCamion, IconoReloj, IconoUbicacion, IconoPersona,
  IconoCheck, IconoOjo, IconoBasura, IconoSubir, IconoCerrar
} from '../../../../components/ui/Icono'
import {
  calcularKpiPersonal,
  puedeGestionarAsistencias,
  TIPOS_ACTIVIDAD
} from '../../../../data/asistenciasData'
import ModalAgregarAsistencia from './ModalAgregarAsistencia'
import ModalVerParte from './ModalVerParte'
import ModalConfirmarEliminar from './ModalConfirmarEliminar'
import ModalNotificacion from './ModalNotificacion'
import '../../estilos-panel.css'
import './Asistencias.css'

export default function Asistencias() {
  const { nombreCompleto, rut, rango, tipo } = useSesion()
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

  const [asistencias, setAsistencias] = useState([])
  const [personalBD, setPersonalBD] = useState([])
  const [cargando, setCargando] = useState(true)
  const [errorCarga, setErrorCarga] = useState(null)

  // 1. Verificación estricta de oficialidad:
  // Se corrobora contra la base de datos real de personal y contra la sesión activa.
  // Cualquier voluntario de fila (bombero, aspirante) tiene privilegios de gestión bloqueados.
  const usuarioEnPersonalBD = useMemo(() => {
    if (!personalBD || personalBD.length === 0 || !rut) return null
    const rutLimpio = String(rut).replace(/\./g, '').replace(/-/g, '').replace(/\s+/g, '').trim().toLowerCase()
    return personalBD.find((p) => {
      const rP = String(p.rut || '').replace(/\./g, '').replace(/-/g, '').replace(/\s+/g, '').trim().toLowerCase()
      return rP && rP === rutLimpio
    })
  }, [personalBD, rut])

  const rangoEfectivo = String(usuarioEnPersonalBD?.rango || rango || '').toLowerCase().trim()
  const tipoEfectivo = String(usuarioEnPersonalBD?.tipo_usuario || tipo || '').toLowerCase().trim()

  const tieneRangoMando =
    rangoEfectivo.includes('capit') ||
    rangoEfectivo.includes('teniente') ||
    rangoEfectivo.includes('director') ||
    tipoEfectivo.includes('capit') ||
    tipoEfectivo.includes('teniente') ||
    tipoEfectivo.includes('director')

  const esPersonalDeFila =
    rangoEfectivo.includes('bombero') ||
    rangoEfectivo.includes('aspirante') ||
    rangoEfectivo.includes('voluntario') ||
    rangoEfectivo.includes('maquinista') ||
    String(rango || '').toLowerCase().includes('bombero') ||
    String(tipo || '').toLowerCase().includes('aspirante')

  const puedeGestionar = tieneRangoMando && !esPersonalDeFila

  const [modalCrearAbierto, setModalCrearAbierto] = useState(false)
  const [asistenciaParaVer, setAsistenciaParaVer] = useState(null)
  const [votandoId, setVotandoId] = useState(null)

  // Estado para confirmación de eliminación in-app (sin popups de Windows)
  const [modalEliminarItem, setModalEliminarItem] = useState(null)
  const [eliminando, setEliminando] = useState(false)

  // Estado para ventana emergente de notificación in-app (sin alerts de Windows)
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

  // Filtros
  const [filtroTipo, setFiltroTipo] = useState('TODOS')
  const [busqueda, setBusqueda] = useState('')

  // Para el KPI: si es oficial puede auditar a otros; si es bombero de fila, siempre ve su propia ficha
  const [bomberoKpiSeleccionado, setBomberoKpiSeleccionado] = useState(rut || nombreCompleto || '')

  // 1. CARGAR DATOS DESDE LA BASE DE DATOS REAL (FETCH)
  const cargarDatos = async () => {
    setCargando(true)
    setErrorCarga(null)
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 12000)

    try {
      const [resAsistencias, resPersonal] = await Promise.allSettled([
        fetch(`${API_URL}/api/Operacion/asistencias/listar/`, { signal: controller.signal }),
        fetch(`${API_URL}/api/Administracion/Personal/listar/`, { signal: controller.signal })
      ])
      clearTimeout(timeoutId)

      let falloAsistencias = false
      let falloPersonal = false

      if (resAsistencias.status === 'fulfilled' && resAsistencias.value.ok) {
        const dataA = await resAsistencias.value.json().catch(() => [])
        if (Array.isArray(dataA)) {
          setAsistencias(dataA)
        }
      } else {
        falloAsistencias = true
        console.warn('No se pudo cargar asistencias:', resAsistencias)
      }

      if (resPersonal.status === 'fulfilled' && resPersonal.value.ok) {
        const dataP = await resPersonal.value.json().catch(() => [])
        if (Array.isArray(dataP)) {
          setPersonalBD(dataP)
          if (puedeGestionar && !bomberoKpiSeleccionado && dataP.length > 0) {
            setBomberoKpiSeleccionado(dataP[0].rut || dataP[0].nombre)
          }
        }
      } else {
        falloPersonal = true
        console.warn('No se pudo cargar personal:', resPersonal)
      }

      if (falloAsistencias && falloPersonal) {
        setErrorCarga('No se pudo establecer conexión con el servidor. Verifica que el backend esté activo.')
      } else if (falloAsistencias) {
        setErrorCarga('No se pudieron obtener las asistencias desde el servidor.')
      }
    } catch (error) {
      console.error('Error al cargar datos desde la BD:', error)
      setErrorCarga(error.name === 'AbortError'
        ? 'La conexión con la base de datos tardó demasiado en responder.'
        : 'Error de conexión con el servidor.')
    } finally {
      clearTimeout(timeoutId)
      setCargando(false)
    }
  }

  useEffect(() => {
    cargarDatos()

    const onActualizado = () => {
      cargarDatos()
    }

    const onStorageChange = (e) => {
      if (e.key === 'firehouse_asistencias_cambio') {
        cargarDatos()
      }
    }

    window.addEventListener('firehouse_asistencias_updated', onActualizado)
    window.addEventListener('storage', onStorageChange)
    return () => {
      window.removeEventListener('firehouse_asistencias_updated', onActualizado)
      window.removeEventListener('storage', onStorageChange)
    }
  }, [API_URL])

  // Objeto completo del voluntario actualmente auditado/evaluado
  const voluntarioAuditorObj = useMemo(() => {
    if (!puedeGestionar) {
      return {
        rut: rut || '',
        nombre: nombreCompleto || 'Voluntario',
        rango: rango || 'Bombero'
      }
    }

    const valorSelLimpio = String(bomberoKpiSeleccionado || '').replace(/\./g, '').replace(/-/g, '').replace(/\s+/g, '').trim().toLowerCase()

    const encontrado = personalBD.find((b) => {
      const nom = b.nombre || `${b.nombres || ''} ${b.apellidos || ''}`.trim()
      const rutB = String(b.rut || '').replace(/\./g, '').replace(/-/g, '').replace(/\s+/g, '').trim().toLowerCase()
      const coincideRut = rutB && valorSelLimpio && rutB === valorSelLimpio
      const coincideNombre = nom && bomberoKpiSeleccionado && (
        nom.toLowerCase() === String(bomberoKpiSeleccionado).toLowerCase().trim() ||
        String(b.rut || '').trim() === String(bomberoKpiSeleccionado).trim()
      )
      return coincideRut || coincideNombre
    })

    if (encontrado) {
      const nombreFinal = encontrado.nombre || `${encontrado.nombres || ''} ${encontrado.apellidos || ''}`.trim()
      return {
        rut: encontrado.rut || '',
        nombre: nombreFinal,
        rango: encontrado.rango || 'Bombero'
      }
    }

    return {
      rut: bomberoKpiSeleccionado || rut || '',
      nombre: nombreCompleto || 'Voluntario',
      rango: rango || 'Bombero'
    }
  }, [puedeGestionar, bomberoKpiSeleccionado, personalBD, rut, nombreCompleto, rango])

  // Voluntario evaluado en el KPI:
  // Si no puede gestionar (bombero de fila), el KPI SIEMPRE evalúa a sí mismo
  const bomberoEvaluado = puedeGestionar
    ? (voluntarioAuditorObj.rut || voluntarioAuditorObj.nombre || bomberoKpiSeleccionado || '')
    : (rut || nombreCompleto || '')

  const kpiPersonal = useMemo(() => {
    return calcularKpiPersonal(asistencias, bomberoEvaluado)
  }, [bomberoEvaluado, asistencias])

  // Registro de nueva asistencia (Solo Capitanes y Tenientes)
  const registrarNuevaAsistencia = (nueva) => {
    setAsistencias((prev) => [nueva, ...prev])
    setModalCrearAbierto(false)
    window.dispatchEvent(new CustomEvent('firehouse_asistencias_updated'))
    try {
      localStorage.setItem('firehouse_asistencias_cambio', Date.now().toString())
    } catch (_) {}
    mostrarNotificacion('¡Convocatoria de asistencia emitida y registrada con éxito!', 'exito')
    cargarDatos()
  }

  // Abre el modal in-app de confirmación (sin popups de Windows)
  const solicitarEliminar = (asis) => {
    if (!puedeGestionar) return
    const nombre = asis.clave ? `${asis.clave} · ${asis.nombreClave || 'Emergencia'}` : (asis.nombreClave || 'Asistencia')
    setModalEliminarItem({
      id: asis.id,
      id_actividad: asis.id_actividad || String(asis.id).replace('ASIS-', ''),
      titulo: nombre
    })
  }

  // Ejecuta la eliminación tras confirmar en el modal in-app
  const confirmarEliminacion = async () => {
    if (!modalEliminarItem || !puedeGestionar) return
    const { id, id_actividad, titulo } = modalEliminarItem
    const idNumerico = id_actividad || String(id).replace('ASIS-', '').trim()

    setEliminando(true)

    // Actualización optimista inmediata en la UI
    setAsistencias((prev) => prev.filter((a) => a.id !== id && String(a.id_actividad) !== idNumerico))

    try {
      const res = await fetch(`${API_URL}/api/Operacion/asistencias/eliminar/${idNumerico}/`, {
        method: 'DELETE'
      })

      if (res.ok) {
        // Notificación de sincronización en tiempo real a todas las vistas y pestañas
        window.dispatchEvent(new CustomEvent('firehouse_asistencias_updated', { detail: { idEliminado: id } }))
        try {
          localStorage.setItem('firehouse_asistencias_cambio', Date.now().toString())
        } catch (_) {}
        mostrarNotificacion({
          titulo: '¡Registro Eliminado!',
          mensaje: `"${titulo}" y todos sus partes vinculados fueron eliminados correctamente de la base de datos.`,
          tipo: 'eliminado',
          tiempoAutoCierre: 3500
        })
        cargarDatos()
      } else {
        const err = await res.json().catch(() => ({}))
        mostrarNotificacion({
          titulo: 'No se pudo eliminar',
          mensaje: err.error || 'No se pudo eliminar la asistencia en el servidor.',
          tipo: 'error',
          tiempoAutoCierre: 4000
        })
        cargarDatos()
      }
    } catch (err) {
      console.error('Error al eliminar asistencia:', err)
      mostrarNotificacion({
        titulo: 'Error de conexión',
        mensaje: 'Error de conexión al eliminar la asistencia.',
        tipo: 'error',
        tiempoAutoCierre: 4000
      })
      cargarDatos()
    } finally {
      setEliminando(false)
      setModalEliminarItem(null)
    }
  }

  // GESTIÓN DE ASISTENCIA: Capitán, Teniente, Director o Directora pueden poner si un voluntario asistió o no
  const toggleAsistenciaVoluntario = async (asistencia, voluntarioTarget) => {
    if (!puedeGestionar) {
      mostrarNotificacion('Solo Capitanes, Tenientes y Dirección pueden registrar asistencias.', 'error')
      return
    }

    const objetivo = voluntarioTarget || voluntarioAuditorObj
    if (!objetivo || (!objetivo.rut && !objetivo.nombre)) {
      mostrarNotificacion('Selecciona un voluntario válido en "Auditar voluntario".', 'error')
      return
    }

    setVotandoId(asistencia.id)
    const idActividad = asistencia.id_actividad || String(asistencia.id).replace('ASIS-', '')

    // Verificar si el voluntario objetivo ya está registrado en la convocatoria
    const yaAsiste = (asistencia.personal || []).some((p) => {
      const rutTarget = String(objetivo.rut || '').replace(/\./g, '').replace(/-/g, '').replace(/\s+/g, '').trim().toLowerCase()
      const rutP = String(p.rut || '').replace(/\./g, '').replace(/-/g, '').replace(/\s+/g, '').trim().toLowerCase()
      if (rutTarget && rutP && rutTarget === rutP) return true

      const nomTarget = String(objetivo.nombre || '').trim().toLowerCase()
      const nomP = String(p.nombre || '').trim().toLowerCase()
      if (nomTarget && nomP) {
        if (nomP === nomTarget) return true
        if (nomTarget.length > 5 && nomP.includes(nomTarget)) return true
        if (nomP.length > 5 && nomTarget.includes(nomP)) return true
      }
      return false
    })

    const nuevoEstadoAsiste = !yaAsiste

    // Actualización optimista inmediata en la tabla y los KPIs
    setAsistencias((prev) =>
      prev.map((item) => {
        if (item.id !== asistencia.id) return item

        let personalActualizado = [...(item.personal || [])]
        if (nuevoEstadoAsiste) {
          personalActualizado.push({
            rut: objetivo.rut || '11.111.111-1',
            nombre: objetivo.nombre || 'Bombero Voluntario',
            rango: objetivo.rango || 'Bombero',
            unidad: 'Sin carro',
            rol: 'Bombero',
            etiquetas: ['Al Lugar']
          })
        } else {
          personalActualizado = personalActualizado.filter((p) => {
            const rutTarget = String(objetivo.rut || '').replace(/\./g, '').replace(/-/g, '').replace(/\s+/g, '').trim().toLowerCase()
            const rutP = String(p.rut || '').replace(/\./g, '').replace(/-/g, '').replace(/\s+/g, '').trim().toLowerCase()
            if (rutTarget && rutP && rutTarget === rutP) return false

            const nomTarget = String(objetivo.nombre || '').trim().toLowerCase()
            const nomP = String(p.nombre || '').trim().toLowerCase()
            if (nomTarget && nomP) {
              if (nomP === nomTarget) return false
              if (nomTarget.length > 5 && nomP.includes(nomTarget)) return false
              if (nomP.length > 5 && nomTarget.includes(nomP)) return false
            }
            return true
          })
        }

        return {
          ...item,
          personal: personalActualizado
        }
      })
    )

    try {
      const resVoto = await fetch(`${API_URL}/api/Operacion/asistencias/votar/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_actividad: idActividad,
          rut: objetivo.rut || '',
          nombre: objetivo.nombre || '',
          asiste: nuevoEstadoAsiste
        })
      })

      if (resVoto.ok) {
        mostrarNotificacion(
          nuevoEstadoAsiste
            ? `✓ Asistencia de ${objetivo.nombre} registrada correctamente.`
            : `Se retiró la asistencia de ${objetivo.nombre}.`,
          nuevoEstadoAsiste ? 'exito' : 'info'
        )
        window.dispatchEvent(new CustomEvent('firehouse_asistencias_updated'))
        try {
          localStorage.setItem('firehouse_asistencias_cambio', Date.now().toString())
        } catch (_) {}
        cargarDatos()
      } else {
        const errData = await resVoto.json().catch(() => ({}))
        mostrarNotificacion(errData.error || 'No se pudo actualizar la asistencia en el servidor.', 'error')
        cargarDatos()
      }
    } catch (err) {
      console.error('Error al gestionar asistencia del voluntario:', err)
      mostrarNotificacion('Error de conexión al actualizar la asistencia.', 'error')
      cargarDatos()
    } finally {
      setVotandoId(null)
    }
  }

  // Filtrado de la lista
  const asistenciasFiltradas = useMemo(() => {
    const miRutLimpio = String(rut || '').replace(/\./g, '').replace(/-/g, '').replace(/\s+/g, '').trim().toLowerCase()
    const miNombreLimpio = String(nombreCompleto || '').trim().toLowerCase()

    return asistencias.filter((a) => {
      // Pestaña rápida para ver únicamente las convocatorias a las que el bombero asistió
      if (filtroTipo === 'MIS_ASISTENCIAS') {
        const asisti = (a.personal || []).some((p) => {
          const rutP = String(p.rut || '').replace(/\./g, '').replace(/-/g, '').replace(/\s+/g, '').trim().toLowerCase()
          if (rutP && miRutLimpio && rutP === miRutLimpio) return true
          const nomP = String(p.nombre || '').trim().toLowerCase()
          if (nomP && miNombreLimpio) {
            if (nomP === miNombreLimpio) return true
            if (miNombreLimpio.length > 5 && nomP.includes(miNombreLimpio)) return true
            if (nomP.length > 5 && miNombreLimpio.includes(nomP)) return true
          }
          return false
        })
        if (!asisti) return false
      } else if (filtroTipo !== 'TODOS') {
        if (!a.tipos || !a.tipos.includes(filtroTipo)) return false
      }

      if (busqueda.trim()) {
        const query = busqueda.toLowerCase().trim()
        const enSector = (a.sector || '').toLowerCase().includes(query)
        const enClave = (a.clave || '').toLowerCase().includes(query)
        const enNombre = (a.nombreClave || '').toLowerCase().includes(query)
        const enPersonal = (a.personal || []).some((p) => (p.nombre || '').toLowerCase().includes(query))
        const enUnidad = (a.unidades || []).some((u) => (u.id || '').toLowerCase().includes(query))
        if (!enSector && !enClave && !enNombre && !enPersonal && !enUnidad) return false
      }
      return true
    })
  }, [asistencias, filtroTipo, busqueda, rut, nombreCompleto])

  return (
    <>
      <div className="vista-head">
        <div className="vista-head__tit-flex">
          <div>
            <h1>Asistencia</h1>
            <p>
              {puedeGestionar
                ? 'Panel de mando para convocatoria, emisión de asistencias y control de dotación.'
                : 'Registro y confirmación de asistencia personal a emergencias y actividades de compañía.'}
            </p>
          </div>
        </div>
      </div>

      {/* ====================================================
          PANEL 1: KPI DE ASISTENCIA PERSONAL (INDIVIDUAL / PROPIA)
          ==================================================== */}
      <div className="panel-kpi-personal">
        <div className="panel-kpi-personal__top">
          <div className="panel-kpi-personal__tit">
            <span className="panel-kpi-personal__tag">
              <IconoPersona width={16} /> Métrica Oficial de Compañía
            </span>
            <h2>KPI de Asistencia Personal (Individual / Propia)</h2>
            <p>
              Seguimiento de cumplimiento reglamentario para voz y voto
              (Mínimo reglamentario: {kpiPersonal.metaRequerida}%).
            </p>
          </div>

          <div className="panel-kpi-personal__controles-head">
            {/* Si es capitán o teniente, puede auditar a cualquier voluntario de la BD */}
            {puedeGestionar ? (
              <label className="kpi-selector-bombero">
                <span>Auditar voluntario:</span>
                <select
                  value={bomberoKpiSeleccionado}
                  onChange={(e) => setBomberoKpiSeleccionado(e.target.value)}
                >
                  {personalBD.map((b) => {
                    const nombre = b.nombre || `${b.nombres || ''} ${b.apellidos || ''}`.trim()
                    return (
                      <option key={b.rut} value={b.rut || nombre}>
                        {nombre} {b.rango ? `(${b.rango})` : ''}
                      </option>
                    )
                  })}
                  {personalBD.length === 0 && (
                    <option value={bomberoKpiSeleccionado || 'Cargando personal...'}>
                      {bomberoKpiSeleccionado || 'Cargando personal...'}
                    </option>
                  )}
                </select>
              </label>
            ) : (
              <div className="kpi-info-voluntario">
                <span className="kpi-info-voluntario__nombre">
                  {nombreCompleto || 'Voluntario'} ({rango || 'Bombero'})
                </span>
                <span className="kpi-info-voluntario__sub">Tu ficha personal</span>
              </div>
            )}

            {/* BOTÓN AGREGAR ASISTENCIA: SOLO VISIBLE PARA CAPITANES Y TENIENTES */}
            {puedeGestionar && (
              <button
                className="btn btn-primario btn-agregar-asistencia-kpi"
                onClick={() => setModalCrearAbierto(true)}
              >
                <IconoSubir width={16} /> Agregar Asistencia
              </button>
            )}
          </div>
        </div>

        {/* Cuadrícula de métricas del voluntario */}
        <div className="kpi-grid">
          <div className={`kpi-card kpi-card--principal ${kpiPersonal.cumpleMeta ? 'kpi-card--cumple' : 'kpi-card--alerta'}`}>
            <span className="kpi-card__rotulo">Asistencia General</span>
            <div className="kpi-card__numero-wrap">
              <span className="kpi-card__porcentaje">{kpiPersonal.porcentaje}%</span>
              <span className="kpi-card__fraccion">
                ({kpiPersonal.asistidas} de {kpiPersonal.totalActividades} convocatorias)
              </span>
            </div>

            <div className="kpi-barra">
              <div
                className="kpi-barra__relleno"
                style={{ width: `${Math.min(100, kpiPersonal.porcentaje)}%` }}
              />
              <div
                className="kpi-barra__meta-linea"
                style={{ left: `${kpiPersonal.metaRequerida}%` }}
                title={`Meta reglamentaria: ${kpiPersonal.metaRequerida}%`}
              />
            </div>

            <div className="kpi-card__estado-meta">
              {kpiPersonal.cumpleMeta ? (
                <span className="badge-meta badge-meta--cumple">
                  <IconoCheck width={14} /> Cumple condición activa ({kpiPersonal.metaRequerida}% reglamentario)
                </span>
              ) : (
                <span className="badge-meta badge-meta--riesgo">
                  Bajo el mínimo reglamentario ({kpiPersonal.metaRequerida}%)
                </span>
              )}
            </div>
          </div>

          <div className="kpi-card kpi-card--emergencia">
            <div className="kpi-card__icono">
              <IconoFuego width={22} />
            </div>
            <span className="kpi-card__rotulo">Emergencias</span>
            <span className="kpi-card__valor">{kpiPersonal.emergencias.asistidas}</span>
            <span className="kpi-card__sub">
              {kpiPersonal.emergencias.porcentaje}% ({kpiPersonal.emergencias.asistidas}/{kpiPersonal.emergencias.total})
            </span>
          </div>

          <div className="kpi-card kpi-card--academia">
            <div className="kpi-card__icono">
              <IconoCurso width={22} />
            </div>
            <span className="kpi-card__rotulo">Academias</span>
            <span className="kpi-card__valor">{kpiPersonal.academias.asistidas}</span>
            <span className="kpi-card__sub">
              {kpiPersonal.academias.porcentaje}% ({kpiPersonal.academias.asistidas}/{kpiPersonal.academias.total})
            </span>
          </div>

          <div className="kpi-card kpi-card--acto">
            <div className="kpi-card__icono">
              <IconoEscudo width={22} />
            </div>
            <span className="kpi-card__rotulo">Actos de Servicio</span>
            <span className="kpi-card__valor">{kpiPersonal.actos.asistidas}</span>
            <span className="kpi-card__sub">
              {kpiPersonal.actos.porcentaje}% ({kpiPersonal.actos.asistidas}/{kpiPersonal.actos.total})
            </span>
          </div>

          <div className="kpi-card kpi-card--citacion">
            <div className="kpi-card__icono">
              <IconoDocumentos width={22} />
            </div>
            <span className="kpi-card__rotulo">Citaciones Cía.</span>
            <span className="kpi-card__valor">{kpiPersonal.citaciones.asistidas}</span>
            <span className="kpi-card__sub">
              {kpiPersonal.citaciones.porcentaje}% ({kpiPersonal.citaciones.asistidas}/{kpiPersonal.citaciones.total})
            </span>
          </div>
        </div>
      </div>

      {/* Nota explicativa según rol */}
      {!puedeGestionar ? (
        <div className="nota-voluntario-voto">
          <IconoEscudo width={18} />
          <span>
            <strong>Control Oficial de Asistencias:</strong> Tu porcentaje y asistencia a convocatorias son auditados y registrados por los Oficiales de Compañía (Capitanes, Tenientes y Dirección).
          </span>
        </div>
      ) : (
        <div className="nota-oficial-gestion">
          <IconoEscudo width={18} />
          <span>
            <strong>Control de Dotación y Asistencias:</strong> Como oficial ({rango || 'Oficial'}), puedes seleccionar un voluntario en <em>"Auditar voluntario"</em> y usar el botón de la columna <strong>"Asistencia"</strong> para marcar o retirar si asistió a cada convocatoria.
          </span>
        </div>
      )}

      {/* ====================================================
          HISTORIAL DE ASISTENCIAS EMITIDAS
          ==================================================== */}
      <div className="panel-box">
        <div className="historial-asistencias-head">
          <div className="panel-box__titulo">
            <span>Convocatorias y Asistencias de Compañía</span>
            <span className="badge-total-asistencias">
              {asistenciasFiltradas.length} registros
            </span>
          </div>

          <div className="filtros-asistencias-tabs">
            <button
              className={`tab-filtro ${filtroTipo === 'TODOS' ? 'tab-filtro--activo' : ''}`}
              onClick={() => setFiltroTipo('TODOS')}
            >
              Todos ({asistencias.length})
            </button>
            {!puedeGestionar && (
              <button
                className={`tab-filtro ${filtroTipo === 'MIS_ASISTENCIAS' ? 'tab-filtro--activo' : ''}`}
                onClick={() => setFiltroTipo('MIS_ASISTENCIAS')}
              >
                ✓ A las que asistí ({kpiPersonal.asistidas})
              </button>
            )}
            <button
              className={`tab-filtro ${filtroTipo === 'Emergencia' ? 'tab-filtro--activo' : ''}`}
              onClick={() => setFiltroTipo('Emergencia')}
            >
              Emergencias
            </button>
            <button
              className={`tab-filtro ${filtroTipo === 'Academia' ? 'tab-filtro--activo' : ''}`}
              onClick={() => setFiltroTipo('Academia')}
            >
              Academias
            </button>
            <button
              className={`tab-filtro ${filtroTipo === 'Acto de Servicio' ? 'tab-filtro--activo' : ''}`}
              onClick={() => setFiltroTipo('Acto de Servicio')}
            >
              Actos de Servicio
            </button>
            <button
              className={`tab-filtro ${filtroTipo === 'Citación de Compañía' ? 'tab-filtro--activo' : ''}`}
              onClick={() => setFiltroTipo('Citación de Compañía')}
            >
              Citaciones
            </button>
          </div>

          <div className="buscador-asistencias">
            <input
              type="text"
              placeholder="Buscar por sector, clave (ej: 10-0-1), voluntario o unidad..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
        </div>

        <div className="tabla-scroll">
          <table className="tabla">
            <thead>
              <tr>
                <th>Fecha y Hora</th>
                <th>Tipo(s)</th>
                <th>Actividad / Clave</th>
                <th>Sector / Dirección</th>
                <th>Unidades</th>
                <th>Dotación Registrada</th>
                <th>
                  {puedeGestionar
                    ? `Poner Asistencia (${voluntarioAuditorObj.nombre ? voluntarioAuditorObj.nombre.split(' ')[0] : 'Voluntario'})`
                    : 'Mi Asistencia'}
                </th>
                <th style={{ textAlign: 'right' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {asistenciasFiltradas.map((a) => {
                const totalCupos = (a.unidades || []).reduce((acc, u) => acc + (u.cupos || 0), 0)
                const enCarro = (a.personal || []).filter((p) => (p.etiquetas || []).includes('En Carro')).length
                const cuposLlenos = a.cuposCompletos || (totalCupos > 0 && enCarro >= totalCupos)

                // Verifica si el voluntario evaluado (el bombero conectado o el voluntario auditado por el oficial) asistió
                const objEval = puedeGestionar ? voluntarioAuditorObj : { rut, nombre: nombreCompleto }
                const voluntarioAsiste = (a.personal || []).some((p) => {
                  const rutTarget = String(objEval.rut || '').replace(/\./g, '').replace(/-/g, '').replace(/\s+/g, '').trim().toLowerCase()
                  const rutP = String(p.rut || '').replace(/\./g, '').replace(/-/g, '').replace(/\s+/g, '').trim().toLowerCase()
                  if (rutTarget && rutP && rutTarget === rutP) return true

                  const nomTarget = String(objEval.nombre || '').trim().toLowerCase()
                  const nomP = String(p.nombre || '').trim().toLowerCase()
                  if (nomTarget && nomP) {
                    if (nomP === nomTarget) return true
                    if (nomTarget.length > 5 && nomP.includes(nomTarget)) return true
                    if (nomP.length > 5 && nomTarget.includes(nomP)) return true
                  }
                  return false
                })

                const estaVotando = votandoId === a.id

                return (
                  <tr key={a.id}>
                    <td>
                      <div className="fecha-hora-celda">
                        <strong>{a.fecha}</strong>
                        <span>{a.hora} hrs</span>
                      </div>
                    </td>
                    <td>
                      <div className="tipos-badges-celda">
                        {(a.tipos || []).map((t) => (
                          <span
                            key={t}
                            className={`badge-tipo-asistencia badge-tipo-asistencia--${t.toLowerCase().replace(/\s+/g, '-')}`}
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <div className="actividad-celda">
                        {a.clave && <span className="clave-roja">{a.clave}</span>}
                        <strong>{a.nombreClave || 'Actividad sin nombre'}</strong>
                        {a.descripcion && <p className="desc-corta">{a.descripcion}</p>}
                      </div>
                    </td>
                    <td>
                      <span className="sector-celda">
                        <IconoUbicacion width={13} /> {a.sector || 'Sin sector'}
                      </span>
                    </td>
                    <td>
                      <div className="unidades-celda">
                        {(a.unidades || []).length > 0 ? (
                          (a.unidades || []).map((u) => (
                            <span key={u.id} className="badge-unidad-min">
                              {u.id}
                            </span>
                          ))
                        ) : (
                          <span className="sin-unidades">—</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="cupos-celda">
                        <strong>{(a.personal || []).length} asistentes</strong>
                        {totalCupos > 0 && (
                          <span className={`cupos-status-mini ${cuposLlenos ? 'cupos-status-mini--lleno' : ''}`}>
                            {enCarro}/{totalCupos} cupos {cuposLlenos ? '(Completos)' : ''}
                          </span>
                        )}
                      </div>
                    </td>
                    {/* COLUMNA: ASISTENCIA */}
                    <td>
                      {puedeGestionar ? (
                        <button
                          type="button"
                          disabled={estaVotando}
                          className={`btn-voto-asistencia ${voluntarioAsiste ? 'btn-voto-asistencia--confirmado' : 'btn-voto-asistencia--pendiente'}`}
                          onClick={() => toggleAsistenciaVoluntario(a, voluntarioAuditorObj)}
                          title={
                            voluntarioAsiste
                              ? `Quitar asistencia de ${voluntarioAuditorObj.nombre} a esta convocatoria`
                              : `Poner asistencia de ${voluntarioAuditorObj.nombre} a esta convocatoria`
                          }
                        >
                          {voluntarioAsiste ? (
                            <>
                              <IconoCheck width={13} /> Asistió
                            </>
                          ) : (
                            '+ Poner Asistencia'
                          )}
                        </button>
                      ) : (
                        voluntarioAsiste ? (
                          <span className="badge-asistencia-registrada">
                            <IconoCheck width={13} /> Asistió
                          </span>
                        ) : (
                          <span className="badge-asistencia-no-asistio">
                            — No asistió
                          </span>
                        )
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div className="acciones-fila-flex">
                        <button
                          type="button"
                          className="btn-mini btn-mini--primario"
                          onClick={() => setAsistenciaParaVer(a)}
                          title="Ver Parte Oficial formateado"
                        >
                          <IconoOjo width={14} /> Ver Parte
                        </button>
                        {/* BOTÓN ELIMINAR: ÚNICAMENTE VISIBLE PARA CAPITANES Y TENIENTES */}
                        {puedeGestionar && (
                          <button
                            type="button"
                            className="btn-mini btn-mini--peligro"
                            onClick={() => solicitarEliminar(a)}
                            title="Eliminar asistencia"
                          >
                            <IconoBasura width={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}

              {asistenciasFiltradas.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '32px', color: 'var(--gris-tenue)' }}>
                    {cargando ? (
                      <div>Cargando asistencias desde la base de datos...</div>
                    ) : errorCarga ? (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                        <span style={{ color: 'var(--rojo)' }}>{errorCarga}</span>
                        <button
                          type="button"
                          className="btn-mini btn-mini--primario"
                          onClick={() => cargarDatos()}
                        >
                          Reintentar carga
                        </button>
                      </div>
                    ) : (
                      'No se encontraron registros de asistencias.'
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalCrearAbierto && puedeGestionar && (
        <ModalAgregarAsistencia
          usuarioActual={{ nombreCompleto, rut, rango }}
          onRegistrar={registrarNuevaAsistencia}
          onCerrar={() => setModalCrearAbierto(false)}
        />
      )}

      {asistenciaParaVer && (
        <ModalVerParte
          asistencia={asistenciaParaVer}
          onCerrar={() => setAsistenciaParaVer(null)}
        />
      )}

      {/* MODAL CONFIRMACIÓN IN-APP (VENTANA EMERGENTE EN EL CENTRO) */}
      <ModalConfirmarEliminar
        abierta={Boolean(modalEliminarItem)}
        titulo={modalEliminarItem?.titulo}
        detalle="Esta acción eliminará la asistencia, los partes oficiales de despacho y todas las dotaciones vinculadas en la base de datos de forma permanente."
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
