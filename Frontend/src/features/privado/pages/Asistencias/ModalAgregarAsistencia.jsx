import { useState, useEffect, useMemo } from 'react'
import {
  IconoCerrar, IconoCheck, IconoFuego, IconoCamion,
  IconoPersona, IconoReloj, IconoUbicacion,
  IconoCurso, IconoEscudo, IconoDocumentos, IconoBasura, IconoAlerta
} from '../../../../components/ui/Icono'
import {
  TIPOS_ACTIVIDAD,
  CATEGORIAS_EMERGENCIA,
  ROLES_SERVICIO,
  ETIQUETAS_ESTADO
} from '../../../../data/asistenciasData'
import { bomberos as bomberosCatalogo } from '../../../../data/personal'

// Caché en memoria para apertura instantánea (0 ms) sin re-descargas
let cachePersonal = null
let cacheUnidades = null

export default function ModalAgregarAsistencia({
  onRegistrar,
  onCerrar,
  usuarioActual,
  personalInicial = [],
  unidadesInicial = []
}) {
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

  // 1. Inicialización instantánea: nunca muestra estado vacío ni "Cargando..."
  const [personalBD, setPersonalBD] = useState(() => {
    if (personalInicial && personalInicial.length > 0) return personalInicial
    if (cachePersonal && cachePersonal.length > 0) return cachePersonal
    return bomberosCatalogo.map((b) => ({
      rut: b.rut || `1${b.id}234567-8`,
      nombre: b.nombre,
      nombres: b.nombre.split(' ')[0],
      apellidos: b.nombre.split(' ').slice(1).join(' '),
      rango: b.rango
    }))
  })

  const [unidadesBD, setUnidadesBD] = useState(() => {
    if (unidadesInicial && unidadesInicial.length > 0) return unidadesInicial
    if (cacheUnidades && cacheUnidades.length > 0) return cacheUnidades
    return []
  })

  // Sincronización en segundo plano sin bloquear al usuario
  useEffect(() => {
    let montado = true
    if (personalInicial && personalInicial.length > 0) {
      cachePersonal = personalInicial
      setPersonalBD(personalInicial)
    }
    if (unidadesInicial && unidadesInicial.length > 0) {
      cacheUnidades = unidadesInicial
      setUnidadesBD(unidadesInicial)
    }

    const cargarDatosDB = async () => {
      try {
        const peticiones = []
        if (!cachePersonal || cachePersonal.length === 0) {
          peticiones.push(fetch(`${API_URL}/api/Administracion/Personal/listar/`))
        }
        if (!cacheUnidades || cacheUnidades.length === 0) {
          peticiones.push(fetch(`${API_URL}/api/Operacion/MaterialMayor/listar/`))
        }

        if (peticiones.length === 0) return

        const res = await Promise.allSettled(peticiones)
        let idx = 0
        if (!cachePersonal || cachePersonal.length === 0) {
          const resP = res[idx++]
          if (montado && resP && resP.status === 'fulfilled' && resP.value.ok) {
            const dataP = await resP.value.json()
            if (Array.isArray(dataP) && dataP.length > 0) {
              cachePersonal = dataP
              setPersonalBD(dataP)
            }
          }
        }
        if (!cacheUnidades || cacheUnidades.length === 0) {
          const resU = res[idx++]
          if (montado && resU && resU.status === 'fulfilled' && resU.value.ok) {
            const dataU = await resU.value.json()
            if (Array.isArray(dataU) && dataU.length > 0) {
              cacheUnidades = dataU
              setUnidadesBD(dataU)
            }
          }
        }
      } catch (err) {
        console.error('Error al sincronizar datos en segundo plano:', err)
      }
    }
    cargarDatosDB()
    return () => { montado = false }
  }, [API_URL, personalInicial, unidadesInicial])

  const [paso, setPaso] = useState(1) // 1 = Tipos, 2 = Formulario Detallado
  const [tiposSeleccionados, setTiposSeleccionados] = useState(['Emergencia'])
  const esEmergencia = tiposSeleccionados.includes('Emergencia')

  const ahora = new Date()
  const fechaHoy = ahora.toISOString().slice(0, 10)
  const horaAhora = ahora.toTimeString().slice(0, 5)

  const [fecha, setFecha] = useState(fechaHoy)
  const [hora, setHora] = useState(horaAhora)
  const [sector, setSector] = useState('')
  const [descripcion, setDescripcion] = useState('')

  // Emergencia específica
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState(CATEGORIAS_EMERGENCIA[0].categoria)
  const [claveSeleccionada, setClaveSeleccionada] = useState(CATEGORIAS_EMERGENCIA[0].claves[1].clave) // 10-0-1

  // Tema de academia / citación si aplica
  const [tituloActividad, setTituloActividad] = useState('')

  const [unidadesElegidas, setUnidadesElegidas] = useState([
    { id: 'B-3', nombre: 'B-3', compania: '3ª Cía', cupos: 6 }
  ])
  const [unidadPersonalizada, setUnidadPersonalizada] = useState('')

  const [bomberoRutElegido, setBomberoRutElegido] = useState(() => personalBD[0]?.rut || '')
  const [unidadParaBombero, setUnidadParaBombero] = useState('B-3')
  const [rolBombero, setRolBombero] = useState('Bombero')
  const [etiquetasBombero, setEtiquetasBombero] = useState(['En Carro'])

  // Lista de personal ya asignado en esta asistencia
  const [dotacion, setDotacion] = useState([])
  const [error, setError] = useState('')

  // Asegura bombero seleccionado si cambia el personal
  useEffect(() => {
    if (personalBD.length > 0 && (!bomberoRutElegido || !personalBD.some((b) => b.rut === bomberoRutElegido))) {
      setBomberoRutElegido(personalBD[0].rut)
    }
  }, [personalBD, bomberoRutElegido])

  // Catálogo unificado de unidades (BD local + comunes de otras compañías)
  const catalogoUnidades = useMemo(() => {
    const unidadesCompania = unidadesBD.map((u) => ({
      id: u.id_material || u.id || u.nombre,
      nombre: u.nombre || u.id_material,
      compania: '3ª Compañía (Local)',
      cupos: 6
    }))

    const otrasCompanias = [
      { id: 'B-1', nombre: 'B-1', compania: '1ª Compañía', cupos: 6 },
      { id: 'BX-1', nombre: 'BX-1', compania: '1ª Compañía', cupos: 4 },
      { id: 'Q-1', nombre: 'Q-1', compania: '1ª Compañía', cupos: 6 },
      { id: 'B-2', nombre: 'B-2', compania: '2ª Compañía', cupos: 6 },
      { id: 'RX-2', nombre: 'RX-2', compania: '2ª Compañía', cupos: 6 },
      { id: 'Z-2', nombre: 'Z-2', compania: '2ª Compañía', cupos: 2 },
      { id: 'B-4', nombre: 'B-4', compania: '4ª Compañía', cupos: 4 },
      { id: 'K-1', nombre: 'K-1', compania: 'Comandancia', cupos: 3 },
    ]

    // Evita duplicar si ya vino en la BD
    const existentesIds = new Set(unidadesCompania.map((u) => u.id))
    const combinadas = [...unidadesCompania]
    otrasCompanias.forEach((u) => {
      if (!existentesIds.has(u.id)) {
        combinadas.push(u)
      }
    })
    return combinadas
  }, [unidadesBD])

  // Manejo de tipos de asistencia (Paso 1)
  const alternarTipo = (tipoId) => {
    if (tiposSeleccionados.includes(tipoId)) {
      if (tiposSeleccionados.length === 1) {
        setError('Debes seleccionar al menos un tipo de asistencia.')
        return
      }
      setTiposSeleccionados(tiposSeleccionados.filter((t) => t !== tipoId))
    } else {
      setTiposSeleccionados([...tiposSeleccionados, tipoId])
    }
    setError('')
  }

  // Manejo de unidades
  const alternarUnidad = (unidad) => {
    const existe = unidadesElegidas.some((u) => u.id === unidad.id)
    if (existe) {
      const restantes = unidadesElegidas.filter((u) => u.id !== unidad.id)
      setUnidadesElegidas(restantes)
      setDotacion((prev) =>
        prev.map((p) => (p.unidad === unidad.id ? { ...p, unidad: 'Sin carro' } : p))
      )
      if (unidadParaBombero === unidad.id) {
        setUnidadParaBombero(restantes[0]?.id || 'Sin carro')
      }
    } else {
      setUnidadesElegidas([...unidadesElegidas, unidad])
      if (unidadParaBombero === 'Sin carro') {
        setUnidadParaBombero(unidad.id)
      }
    }
  }

  const agregarUnidadManual = () => {
    if (!unidadPersonalizada.trim()) return
    const idUnidad = unidadPersonalizada.trim().toUpperCase()
    if (!unidadesElegidas.some((u) => u.id === idUnidad)) {
      setUnidadesElegidas([
        ...unidadesElegidas,
        { id: idUnidad, nombre: idUnidad, compania: 'Externa', cupos: 4 }
      ])
    }
    setUnidadPersonalizada('')
  }

  // Claves correspondientes a la categoría seleccionada
  const clavesActuales = useMemo(() => {
    const cat = CATEGORIAS_EMERGENCIA.find((c) => c.categoria === categoriaSeleccionada)
    return cat ? cat.claves : []
  }, [categoriaSeleccionada])

  const objetoClave = useMemo(() => {
    for (const cat of CATEGORIAS_EMERGENCIA) {
      const encontrada = cat.claves.find((c) => c.clave === claveSeleccionada)
      if (encontrada) return encontrada
    }
    return { clave: claveSeleccionada, nombre: 'Llamado de Emergencia' }
  }, [claveSeleccionada])

  // Manejadores de dotación y asignación de bomberos
  const alternarEtiquetaParaNuevo = (etiquetaId) => {
    if (etiquetasBombero.includes(etiquetaId)) {
      setEtiquetasBombero(etiquetasBombero.filter((e) => e !== etiquetaId))
    } else {
      setEtiquetasBombero([...etiquetasBombero, etiquetaId])
    }
  }

  const agregarBomberoADotacion = () => {
    const bomberoObj = personalBD.find((b) => b.rut === bomberoRutElegido)
    if (!bomberoObj) return

    const indexExistente = dotacion.findIndex((d) => d.rut === bomberoObj.rut)

    const nuevoRegistro = {
      rut: bomberoObj.rut,
      nombre: bomberoObj.nombre || `${bomberoObj.nombres} ${bomberoObj.apellidos}`.trim(),
      rango: bomberoObj.rango || '',
      unidad: unidadParaBombero,
      rol: rolBombero,
      etiquetas: etiquetasBombero.length > 0 ? [...etiquetasBombero] : ['En Carro'],
    }

    if (indexExistente >= 0) {
      const actualizados = [...dotacion]
      actualizados[indexExistente] = nuevoRegistro
      setDotacion(actualizados)
    } else {
      setDotacion([...dotacion, nuevoRegistro])
    }

    // Siguiente voluntario disponible
    const siguienteLibre = personalBD.find(
      (b) => b.rut !== bomberoObj.rut && !dotacion.some((d) => d.rut === b.rut)
    )
    if (siguienteLibre) {
      setBomberoRutElegido(siguienteLibre.rut)
    }
  }

  const quitarBombero = (rut) => {
    setDotacion(dotacion.filter((d) => d.rut !== rut))
  }

  // Estado de cupos
  const cuposPorUnidad = useMemo(() => {
    const mapa = {}
    unidadesElegidas.forEach((u) => {
      mapa[u.id] = {
        total: u.cupos || 4,
        ocupados: dotacion.filter((d) => d.unidad === u.id && (d.etiquetas || []).includes('En Carro')).length
      }
    })
    return mapa
  }, [unidadesElegidas, dotacion])

  const totalCuposMaterial = unidadesElegidas.reduce((acc, u) => acc + (u.cupos || 0), 0)
  const totalTripulantesEnCarro = dotacion.filter((d) => (d.etiquetas || []).includes('En Carro')).length
  const cuposCompletos = totalCuposMaterial > 0 && totalTripulantesEnCarro >= totalCuposMaterial

  // Emisión a la Base de Datos
  const handleEmitir = async () => {
    if (!sector.trim()) {
      setError('Por favor indica la dirección o sector del llamado / actividad.')
      return
    }
    if (dotacion.length === 0) {
      setError('Debes agregar al menos un bombero a la dotación de asistencia.')
      return
    }

    const esEmergencia = tiposSeleccionados.includes('Emergencia')
    const ahoraMomento = new Date()
    const fechaFinal = esEmergencia ? ahoraMomento.toISOString().slice(0, 10) : fecha
    const horaFinal = esEmergencia ? ahoraMomento.toTimeString().slice(0, 5) : hora

    const payload = {
      tipos: tiposSeleccionados,
      fecha: fechaFinal,
      hora: horaFinal,
      sector: sector.trim() || 'Sector por definir',
      categoriaEmergencia: esEmergencia ? categoriaSeleccionada : '',
      clave: esEmergencia ? claveSeleccionada : '',
      nombreClave: esEmergencia ? objetoClave.nombre : (tituloActividad || tiposSeleccionados.join(' / ')),
      descripcion: descripcion.trim(),
      unidades: unidadesElegidas,
      personal: dotacion,
      cuposCompletos,
      totalCupos: totalCuposMaterial,
      cuposOcupados: totalTripulantesEnCarro,
      estado: 'EMITIDA',
      id: `ASIS-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`,
      emitidoPor: usuarioActual?.nombreCompleto || 'Oficial de Guardia',
      fechaEmision: `${fechaFinal} ${horaFinal}`,
    }

    try {
      // POST directo al backend Django / Base de Datos
      const res = await fetch(`${API_URL}/api/Operacion/asistencias/crear/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        console.warn('Respuesta backend asistencias:', errData)
      }
    } catch (e) {
      console.error('Error al conectar con backend:', e)
    }

    onRegistrar(payload)
  }

  return (
    <div className="modal-fondo" onClick={onCerrar}>
      <div
        className="modal-asistencia"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Cabecera del Modal */}
        <div className="modal-asistencia__head">
          <div className="modal-asistencia__titulos">
            <span className="modal-asistencia__paso-indicador">
              {paso === 1 ? 'Paso 1 de 2: Tipo de Asistencia' : 'Paso 2 de 2: Despacho, Unidades y Dotación'}
            </span>
            <h2>
              {paso === 1 ? '¿Qué tipo de actividad vas a registrar?' : 'Registro y Despacho de Asistencia'}
            </h2>
          </div>
          <button className="form-emergencia__cerrar" onClick={onCerrar} aria-label="Cerrar">
            <IconoCerrar width={20} />
          </button>
        </div>

        {/* ====================================================
            PASO 1: SELECCIÓN DE TIPOS (Múltiples al mismo tiempo)
            ==================================================== */}
        {paso === 1 && (
          <div className="modal-asistencia__body-paso1">
            <div className="nota-flotante-diagrama">
              <IconoAlerta width={18} />
              <span>
                <strong>Flujo de asistencia:</strong> Puedes seleccionar más de un tipo al mismo tiempo
                (ej. Emergencia + Acto de Servicio).
              </span>
            </div>

            <div className="tipos-grid">
              {TIPOS_ACTIVIDAD.map((tipo) => {
                const seleccionado = tiposSeleccionados.includes(tipo.id)
                return (
                  <button
                    key={tipo.id}
                    type="button"
                    className={`tarjeta-tipo ${seleccionado ? 'tarjeta-tipo--activa' : ''}`}
                    onClick={() => alternarTipo(tipo.id)}
                  >
                    <div className="tarjeta-tipo__top">
                      <span className="tarjeta-tipo__check">
                        {seleccionado && <IconoCheck width={16} />}
                      </span>
                      <span className="tarjeta-tipo__icono-wrap" style={{ color: tipo.color }}>
                        {tipo.id === 'Emergencia' && <IconoFuego width={28} />}
                        {tipo.id === 'Academia' && <IconoCurso width={28} />}
                        {tipo.id === 'Acto de Servicio' && <IconoEscudo width={28} />}
                        {tipo.id === 'Citación de Compañía' && <IconoDocumentos width={28} />}
                      </span>
                    </div>
                    <h3 className="tarjeta-tipo__nombre">{tipo.nombre}</h3>
                    <p className="tarjeta-tipo__desc">{tipo.descripcion}</p>
                  </button>
                )
              })}
            </div>

            {error && <p className="form-emergencia__error">{error}</p>}

            <div className="modal-asistencia__pie-paso1">
              <button className="btn btn-fantasma" onClick={onCerrar}>Cancelar</button>
              <button
                className="btn btn-primario"
                onClick={() => {
                  if (tiposSeleccionados.length === 0) {
                    setError('Selecciona al menos un tipo para continuar.')
                    return
                  }
                  setError('')
                  setPaso(2)
                }}
              >
                Continuar al Despacho ({tiposSeleccionados.length} seleccionados) →
              </button>
            </div>
          </div>
        )}

        {/* ====================================================
            PASO 2: FORMULARIO DETALLADO + PREVISUALIZADOR EN VIVO
            ==================================================== */}
        {paso === 2 && (
          <div className="modal-asistencia__layout-paso2">
            {/* Columna Izquierda: Formulario (Emergencia, Unidad, Bomberos) */}
            <div className="modal-asistencia__form-col">
              <div className="chips-tipos-elegidos">
                <span>Tipos asignados:</span>
                {tiposSeleccionados.map((t) => (
                  <span key={t} className="chip-tipo-activo">
                    {t}
                  </span>
                ))}
                <button
                  type="button"
                  className="btn-cambiar-tipos"
                  onClick={() => setPaso(1)}
                >
                  Cambiar tipos
                </button>
              </div>

              {/* SECCIÓN 1: EMERGENCIA / ACTIVIDAD */}
              <div className="seccion-form-bloque">
                <div className="seccion-form-bloque__tit">
                  <IconoFuego width={18} />
                  <h3>1. Emergencia y Ubicación</h3>
                  <span className="tooltip-diagrama">
                    "Selecciona por ejemplo Incendio además de el específico ej: 10-0, 10-0-1"
                  </span>
                </div>

                {esEmergencia ? (
                  <>
                    <div className="campos-fila">
                      <label className="campo-form">
                        Categoría General de Emergencia *
                        <select
                          value={categoriaSeleccionada}
                          onChange={(e) => {
                            const nuevaCat = e.target.value
                            setCategoriaSeleccionada(nuevaCat)
                            const primeraClave = CATEGORIAS_EMERGENCIA.find((c) => c.categoria === nuevaCat)?.claves[0]?.clave || ''
                            setClaveSeleccionada(primeraClave)
                          }}
                        >
                          {CATEGORIAS_EMERGENCIA.map((cat) => (
                            <option key={cat.categoria} value={cat.categoria}>
                              {cat.categoria}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="campo-form">
                        Código Específico (10-X) *
                        <select
                          value={claveSeleccionada}
                          onChange={(e) => setClaveSeleccionada(e.target.value)}
                        >
                          {clavesActuales.map((c) => (
                            <option key={c.clave} value={c.clave}>
                              {c.clave} · {c.nombre}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="detalle-clave-seleccionada">
                      <strong>{objetoClave.clave} · {objetoClave.nombre}</strong>
                      <p>{objetoClave.detalle}</p>
                    </div>
                  </>
                ) : (
                  <label className="campo-form">
                    Título o Asunto de la Actividad *
                    <input
                      value={tituloActividad}
                      onChange={(e) => setTituloActividad(e.target.value)}
                      placeholder="Ej: Academia Ventilación Forzada, Citación Ordinaria..."
                    />
                  </label>
                )}

                <div className="campos-fila">
                  <label className="campo-form campo-form--flex2">
                    Dirección / Sector *
                    <input
                      value={sector}
                      onChange={(e) => { setSector(e.target.value); setError('') }}
                      placeholder="Ej: Av. Granaderos con Vasco de Gama, Sector Norte"
                    />
                  </label>
                  {esEmergencia ? (
                    <div className="campo-form campo-form--tiempo-emergencia">
                      <span className="etiqueta-form-subtit">Fecha y Hora de Creación</span>
                      <div className="badge-tiempo-creacion-emergencia" title="Las emergencias utilizan automáticamente la fecha y hora exacta en cuanto se crearon">
                        <IconoReloj width={14} />
                        <span>En cuanto se creó (Tiempo real)</span>
                      </div>
                    </div>
                  ) : (
                    <>
                      <label className="campo-form">
                        Fecha *
                        <input
                          type="date"
                          value={fecha}
                          onChange={(e) => setFecha(e.target.value)}
                        />
                      </label>
                      <label className="campo-form">
                        Hora *
                        <input
                          type="time"
                          value={hora}
                          onChange={(e) => setHora(e.target.value)}
                        />
                      </label>
                    </>
                  )}
                </div>

                <label className="campo-form">
                  Observaciones adicionales
                  <input
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                    placeholder="Ej: Se solicita apoyo de Bomberos Voluntarios de otras compañías..."
                  />
                </label>
              </div>

              {/* SECCIÓN 2: UNIDAD (De todas las compañías) */}
              <div className="seccion-form-bloque">
                <div className="seccion-form-bloque__tit">
                  <IconoCamion width={18} />
                  <h3>2. Unidades de Todas las Compañías</h3>
                  <span className="tooltip-diagrama">
                    "Unidades de Todas las Compañías, puede seleccionar más de una"
                  </span>
                </div>

                <div className="companias-unidades-lista">
                  <div className="compania-fila">
                    <span className="compania-fila__nombre">Material Mayor de la Base de Datos:</span>
                    <div className="compania-fila__chips">
                      {catalogoUnidades.map((u) => {
                        const seleccionada = unidadesElegidas.some((ue) => ue.id === u.id)
                        return (
                          <button
                            key={u.id}
                            type="button"
                            className={`chip-unidad-btn ${seleccionada ? 'chip-unidad-btn--activa' : ''}`}
                            onClick={() => alternarUnidad(u)}
                            title={`${u.compania}`}
                          >
                            <span className="chip-unidad-btn__id">{u.id}</span>
                            <span className="chip-unidad-btn__cupos">{u.compania}</span>
                            {seleccionada && <IconoCheck width={12} />}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Agregar unidad manual si viene de otra compañía externa */}
                  <div className="agregar-unidad-manual-fila">
                    <input
                      type="text"
                      placeholder="Agregar otra unidad (ej: BX-4, Z-1)..."
                      value={unidadPersonalizada}
                      onChange={(e) => setUnidadPersonalizada(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); agregarUnidadManual() } }}
                    />
                    <button type="button" className="btn btn-sm btn-fantasma" onClick={agregarUnidadManual}>
                      + Añadir unidad
                    </button>
                  </div>
                </div>

                {/* Resumen de cupos de las unidades marcadas */}
                <div className="unidades-seleccionadas-resumen">
                  <span>Unidades convocadas ({unidadesElegidas.length}):</span>
                  {unidadesElegidas.length === 0 ? (
                    <span className="texto-aviso-unidades">Sin unidades seleccionadas</span>
                  ) : (
                    unidadesElegidas.map((u) => {
                      const st = cuposPorUnidad[u.id] || { total: u.cupos || 4, ocupados: 0 }
                      const lleno = st.ocupados >= st.total
                      return (
                        <div key={u.id} className="badge-unidad-detalle">
                          <strong>{u.id}</strong>
                          <span className={`cupos-tag ${lleno ? 'cupos-tag--completo' : ''}`}>
                            {st.ocupados}/{st.total} cupos
                          </span>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>

              {/* SECCIÓN 3: SELECCIONAR BOMBERO / MAQUINISTA */}
              <div className="seccion-form-bloque">
                <div className="seccion-form-bloque__tit">
                  <IconoPersona width={18} />
                  <h3>3. Seleccionar Bombero / Maquinista</h3>
                  <span className="tooltip-diagrama">
                    "Los bomberos que van a la emergencia y alguna manera de seleccionar en la unidad que estaban además de en qué"
                  </span>
                </div>

                {/* Sub-formulario de asignación de bombero */}
                <div className="asignador-bombero-box">
                  <div className="campos-fila">
                    <label className="campo-form campo-form--flex2">
                      Seleccionar Voluntario (Base de Datos)
                      <select
                        value={bomberoRutElegido}
                        onChange={(e) => setBomberoRutElegido(e.target.value)}
                      >
                        {personalBD.map((b) => {
                          const yaEnDotacion = dotacion.some((d) => d.rut === b.rut)
                          const nombreMostrado = b.nombre || `${b.nombres || ''} ${b.apellidos || ''}`.trim()
                          return (
                            <option key={b.rut} value={b.rut}>
                              {nombreMostrado} {b.rango ? `(${b.rango})` : ''} {yaEnDotacion ? '• (Asignado)' : ''}
                            </option>
                          )
                        })}
                      </select>
                    </label>

                    <label className="campo-form">
                      Unidad Asignada
                      <select
                        value={unidadParaBombero}
                        onChange={(e) => setUnidadParaBombero(e.target.value)}
                      >
                        <option value="Sin carro">Sin carro / Al lugar</option>
                        {unidadesElegidas.map((u) => (
                          <option key={u.id} value={u.id}>
                            Unidad {u.id}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="campo-form">
                      Función en Servicio
                      <select
                        value={rolBombero}
                        onChange={(e) => setRolBombero(e.target.value)}
                      >
                        {ROLES_SERVICIO.map((rol) => (
                          <option key={rol} value={rol}>
                            {rol}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {/* Etiquetas de estado / dónde asistieron */}
                  <div className="etiquetas-seleccion-wrap">
                    <span className="etiquetas-label">
                      Etiquetas de asistencia ("en qué"):
                      <em className="etiquetas-sub">
                        (De bomberos para abajo son las etiquetas que pueden o no haber según se seleccione arriba)
                      </em>
                    </span>
                    <div className="etiquetas-chips-grid">
                      {ETIQUETAS_ESTADO.map((et) => {
                        const seleccionada = etiquetasBombero.includes(et.id)
                        return (
                          <button
                            key={et.id}
                            type="button"
                            className={`chip-etiqueta-btn ${seleccionada ? 'chip-etiqueta-btn--activa' : ''}`}
                            onClick={() => alternarEtiquetaParaNuevo(et.id)}
                            title={et.desc}
                          >
                            <span>{et.etiqueta}</span>
                            {seleccionada && <IconoCheck width={12} />}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="asignador-bombero-acciones">
                    <button
                      type="button"
                      className="btn btn-primario btn-sm"
                      onClick={agregarBomberoADotacion}
                    >
                      <IconoPersona width={16} /> Asignar Bombero a la Asistencia
                    </button>
                  </div>
                </div>

                {/* Lista de dotación asignada */}
                <div className="dotacion-asignada-lista">
                  <div className="dotacion-asignada-head">
                    <span>Dotación registrada ({dotacion.length} voluntarios):</span>
                    {totalCuposMaterial > 0 && (
                      <span className={`cupos-totales-pill ${cuposCompletos ? 'cupos-totales-pill--lleno' : ''}`}>
                        {totalTripulantesEnCarro} / {totalCuposMaterial} cupos de carro ocupados
                        {cuposCompletos ? ' (Cupos Completos ✓)' : ''}
                      </span>
                    )}
                  </div>

                  <div className="tabla-scroll">
                    <table className="tabla tabla-compacta">
                      <thead>
                        <tr>
                          <th>Voluntario</th>
                          <th>Unidad</th>
                          <th>Función</th>
                          <th>Etiquetas</th>
                          <th style={{ textAlign: 'right' }}>Acción</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dotacion.map((p) => (
                          <tr key={p.rut}>
                            <td>
                              <strong>{p.nombre}</strong>
                              {p.rango && <span className="rango-sub">{p.rango}</span>}
                            </td>
                            <td>
                              <span className="badge-carro">{p.unidad}</span>
                            </td>
                            <td>
                              <span className={`badge-rol badge-rol--${p.rol.toLowerCase()}`}>
                                {p.rol}
                              </span>
                            </td>
                            <td>
                              <div className="tags-flex">
                                {(p.etiquetas || []).map((et, i) => (
                                  <span key={i} className="tag-etiqueta">
                                    [{et}]
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <button
                                type="button"
                                className="btn-mini btn-mini--peligro"
                                onClick={() => quitarBombero(p.rut)}
                                title="Quitar de dotación"
                              >
                                <IconoBasura width={13} />
                              </button>
                            </td>
                          </tr>
                        ))}
                        {dotacion.length === 0 && (
                          <tr>
                            <td colSpan={5} style={{ textAlign: 'center', color: 'var(--gris-tenue)', padding: '16px' }}>
                              No hay bomberos en la dotación aún. Asigna voluntarios desde la base de datos arriba.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Acciones del formulario: Botones al final del registro */}
                <div className="modal-asistencia__acciones-finales">
                  {error && <p className="form-emergencia__error">{error}</p>}
                  <div className="modal-asistencia__botones-fila">
                    <button
                      type="button"
                      className="btn btn-fantasma"
                      onClick={() => setPaso(1)}
                    >
                      ← Volver a Tipos de Actividad
                    </button>
                    <button
                      type="button"
                      className="btn btn-primario btn-emitir-asistencia"
                      onClick={handleEmitir}
                    >
                      <IconoCheck width={16} /> Emitir Asistencia de Despacho
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
