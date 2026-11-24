import { useState, useEffect } from 'react'
import { useSesion } from '../../context/SesionContext'
import { formatearTelefono, formatearRutConGuion } from '../../../../data/formatoChileno'
import { correoValido } from '../../../../data/validaciones'
import {
  IconoPersona, IconoCorreo, IconoUbicacion, IconoReloj, IconoCheck, IconoEscudo, IconoCandado
} from '../../../../components/ui/Icono'
import '../../estilos-panel.css'
import './MiPerfil.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

// Tallas disponibles para los selectores de vestuario institucional
const TALLAS_ROPA = ['XS', 'S', 'M', 'L', 'XL', 'XXL']
const TALLAS_CALZADO = ['37', '38', '39', '40', '41', '42', '43', '44', '45', '46']

export default function MiPerfil() {
  const {
    rut: rutSesion,
    nombres: nombresSesion,
    apellidos: apellidosSesion,
    nombreCompleto,
    correo: correoSesion,
    telefono: telefonoSesion,
    direccion: direccionSesion,
    rango: rangoSesion,
    nivel: nivelSesion,
    tipo: tipoSesion,
    actualizarPerfilLocal,
    authFetch
  } = useSesion()

  // Estado del formulario con datos reales de la base de datos
  const [form, setForm] = useState({
    rut: rutSesion || '',
    nombres: nombresSesion || '',
    apellidos: apellidosSesion || '',
    correo: correoSesion || '',
    telefono: telefonoSesion || '',
    direccion: direccionSesion || '',
    rango: rangoSesion || '',
    nivel: nivelSesion || '',
    tipo_usuario: tipoSesion || 'Bombero',
    fecha_ingreso: '',
    // Tallas de ropa (se conservan y persisten localmente)
    tallaPolera: 'M',
    tallaPantalon: 'M',
    tallaCalzado: '42',
  })

  const [cargando, setCargando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [guardado, setGuardado] = useState(false)
  const [error, setError] = useState('')

  // Cargar datos oficiales del perfil desde el backend al montar el componente
  useEffect(() => {
    let montado = true

    // Recuperar tallas guardadas en localStorage si existen
    try {
      const tallasGuardadas = localStorage.getItem('firehouse_tallas_ropa')
      if (tallasGuardadas) {
        const parsed = JSON.parse(tallasGuardadas)
        setForm((prev) => ({
          ...prev,
          tallaPolera: parsed.tallaPolera || prev.tallaPolera,
          tallaPantalon: parsed.tallaPantalon || prev.tallaPantalon,
          tallaCalzado: parsed.tallaCalzado || prev.tallaCalzado,
        }))
      }
    } catch (_) {}

    const cargarDatosPerfil = async () => {
      setCargando(true)
      try {
        const fetchFn = authFetch || fetch
        const res = await fetchFn(`${API_URL}/api/Administracion/perfil/`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' }
        })

        if (!montado) return

        if (res.ok) {
          const data = await res.json()
          setForm((prev) => ({
            ...prev,
            rut: data.rut || prev.rut,
            nombres: data.nombres || data.nombre || prev.nombres,
            apellidos: data.apellidos || data.apellido || prev.apellidos,
            correo: data.correo || prev.correo,
            telefono: data.telefono || prev.telefono,
            direccion: data.direccion || prev.direccion,
            rango: data.rango || prev.rango,
            nivel: data.nivel || prev.nivel,
            tipo_usuario: data.tipo_usuario || prev.tipo_usuario,
            fecha_ingreso: data.fecha_ingreso || prev.fecha_ingreso,
          }))

          // Sincronizar el contexto de sesión
          if (actualizarPerfilLocal) {
            actualizarPerfilLocal({
              nombres: data.nombres || data.nombre,
              apellidos: data.apellidos || data.apellido,
              nombre: data.nombres || data.nombre,
              apellido: data.apellidos || data.apellido,
              correo: data.correo,
              telefono: data.telefono,
              direccion: data.direccion,
              rango: data.rango,
              nivel: data.nivel,
            })
          }
        }
      } catch (err) {
        console.error('Error cargando perfil:', err)
      } finally {
        if (montado) setCargando(false)
      }
    }

    cargarDatosPerfil()

    return () => {
      montado = false
    }
  }, [rutSesion])

  const cambiar = (campo, valor) => {
    setForm((prev) => ({ ...prev, [campo]: valor }))
    setGuardado(false)
    setError('')
  }

  // Guardar cambios directamente en la base de datos a través de la API
  const guardar = async (e) => {
    e.preventDefault()

    if (!form.nombres.trim() || !form.apellidos.trim()) {
      setError('Debes ingresar al menos tus nombres y apellidos.')
      return
    }

    if (form.correo && !correoValido(form.correo)) {
      setError('El correo electrónico no tiene un formato válido.')
      return
    }

    setError('')
    setGuardando(true)
    setGuardado(false)

    try {
      // 1. Guardar tallas en localStorage
      try {
        localStorage.setItem(
          'firehouse_tallas_ropa',
          JSON.stringify({
            tallaPolera: form.tallaPolera,
            tallaPantalon: form.tallaPantalon,
            tallaCalzado: form.tallaCalzado,
          })
        )
      } catch (_) {}

      // 2. Guardar en Backend mediante PUT /api/Administracion/perfil/
      const fetchFn = authFetch || fetch
      const res = await fetchFn(`${API_URL}/api/Administracion/perfil/`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rut: form.rut,
          nombres: form.nombres.trim(),
          apellidos: form.apellidos.trim(),
          correo: form.correo.trim(),
          telefono: form.telefono.trim(),
          direccion: form.direccion.trim(),
        })
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'No se pudieron actualizar los datos personales.')
        setGuardando(false)
        return
      }

      // Actualizar la sesión global en el navegador
      if (actualizarPerfilLocal) {
        actualizarPerfilLocal({
          nombres: form.nombres.trim(),
          apellidos: form.apellidos.trim(),
          nombre: form.nombres.trim(),
          apellido: form.apellidos.trim(),
          correo: form.correo.trim(),
          telefono: form.telefono.trim(),
          direccion: form.direccion.trim(),
        })
      }

      setGuardado(true)
    } catch (err) {
      console.error(err)
      setError('Error al comunicarse con el servidor para guardar los cambios.')
    } finally {
      setGuardando(false)
    }
  }

  const rutLegible = form.rut ? formatearRutConGuion(form.rut) : 'Sin RUT'

  return (
    <>
      <div className="vista-head">
        <h1>Mis datos personales</h1>
        <p>Revisa y actualiza tu información registrada en la compañía. {rutLegible && <>RUT: <b>{rutLegible}</b></>}</p>
      </div>

      {/* Tarjeta de Resumen Institucional */}
      <div className="perfil-resumen">
        <div className="perfil-resumen__avatar">
          <IconoPersona width={32} />
        </div>
        <div className="perfil-resumen__info">
          <h2>{form.nombres} {form.apellidos || nombreCompleto}</h2>
          <div className="perfil-resumen__badges">
            <span className="perfil-badge perfil-badge--rut">RUT: {rutLegible}</span>
            <span className="perfil-badge perfil-badge--rango">
              <IconoEscudo width={14} />
              {form.rango || form.tipo_usuario || 'Bombero'}
            </span>
            {form.nivel && (
              <span className="perfil-badge perfil-badge--nivel">Nivel: {form.nivel}</span>
            )}
            {form.fecha_ingreso && (
              <span className="perfil-badge perfil-badge--ingreso">Ingreso: {form.fecha_ingreso}</span>
            )}
          </div>
        </div>
      </div>

      <form className="perfil" onSubmit={guardar} noValidate>
        {/* 1. Datos Personales */}
        <div className="panel-box">
          <div className="panel-box__titulo">
            <IconoPersona width={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            Datos Personales
          </div>
          <div className="perfil__grid">
            <label className="campo-form">
              Nombres *
              <input
                value={form.nombres}
                onChange={(e) => cambiar('nombres', e.target.value)}
                placeholder="Tus nombres"
                disabled={guardando || cargando}
                required
              />
            </label>

            <label className="campo-form">
              Apellidos *
              <input
                value={form.apellidos}
                onChange={(e) => cambiar('apellidos', e.target.value)}
                placeholder="Tus apellidos"
                disabled={guardando || cargando}
                required
              />
            </label>

            <label className="campo-form campo-form--ancho">
              RUT Institucional (No editable)
              <div className="perfil__campo-bloqueado">
                <input
                  value={rutLegible}
                  readOnly
                  disabled
                  title="El RUT está fijado por la administración de la compañía"
                />
                <span className="perfil__icono-candado" title="Campo institucional">
                  <IconoCandado width={16} />
                </span>
              </div>
            </label>
          </div>
        </div>

        {/* 2. Contacto y Residencia */}
        <div className="panel-box">
          <div className="panel-box__titulo">
            <IconoCorreo width={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            Contacto y Residencia
          </div>
          <div className="perfil__grid">
            <label className="campo-form">
              Correo Electrónico *
              <input
                type="email"
                value={form.correo}
                onChange={(e) => cambiar('correo', e.target.value)}
                placeholder="nombre@correo.com"
                disabled={guardando || cargando}
                required
              />
            </label>

            <label className="campo-form">
              Teléfono de Contacto
              <input
                value={form.telefono}
                onChange={(e) => cambiar('telefono', e.target.value)}
                onBlur={() => cambiar('telefono', formatearTelefono(form.telefono))}
                placeholder="+56 9 XXXX XXXX"
                disabled={guardando || cargando}
              />
            </label>

            <label className="campo-form campo-form--ancho">
              Dirección de Residencia
              <input
                value={form.direccion}
                onChange={(e) => cambiar('direccion', e.target.value)}
                placeholder="Calle, número, villa/población, ciudad"
                disabled={guardando || cargando}
              />
            </label>
          </div>
        </div>

        {/* 3. Tallas de Vestuario y Equipo */}
        <div className="panel-box">
          <div className="panel-box__titulo">
            <IconoReloj width={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            Tallas de ropa (uniforme y equipo)
          </div>
          <p className="perfil__subtitulo-box">
            Información de referencia para dotación de vestuario institucional y equipo de protección personal.
          </p>
          <div className="perfil__grid">
            <label className="campo-form">
              Polera / chaqueta
              <select
                value={form.tallaPolera}
                onChange={(e) => cambiar('tallaPolera', e.target.value)}
                disabled={guardando || cargando}
              >
                {TALLAS_ROPA.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>

            <label className="campo-form">
              Pantalón
              <select
                value={form.tallaPantalon}
                onChange={(e) => cambiar('tallaPantalon', e.target.value)}
                disabled={guardando || cargando}
              >
                {TALLAS_ROPA.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>

            <label className="campo-form">
              Calzado (talla chilena)
              <select
                value={form.tallaCalzado}
                onChange={(e) => cambiar('tallaCalzado', e.target.value)}
                disabled={guardando || cargando}
              >
                {TALLAS_CALZADO.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
          </div>
        </div>

        {/* Acciones y feedback */}
        <div className="perfil__acciones">
          {error && <span className="perfil__error">{error}</span>}
          {guardado && !error && (
            <span className="perfil__ok">
              <IconoCheck width={16} /> Tus datos han sido actualizados exitosamente.
            </span>
          )}
          <button
            type="submit"
            className="btn btn-primario"
            disabled={guardando || cargando}
          >
            <IconoCheck width={16} />
            {guardando ? 'Guardando cambios...' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </>
  )
}
