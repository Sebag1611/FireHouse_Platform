import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Logo from '../../../../components/ui/Logo'
import { IconoEscudo } from '../../../../components/ui/Icono'
import { useSesion } from '../../../privado/context/SesionContext'
import { formatearRutConGuion } from '../../../../data/formatoChileno'
import ModalRecuperarContraseña from './ModalRecuperarContraseña'
import './Acceso.css'

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000'

export default function Acceso() {
  const [usuario, setUsuario] = useState('')
  const [clave, setClave] = useState('')
  const [aviso, setAviso] = useState('')
  const [cargando, setCargando] = useState(false)
  const [modalRecuperarAbierto, setModalRecuperarAbierto] = useState(false)

  const navigate = useNavigate()
  const { iniciarSesion, autenticado, cargando: validandoSesion } = useSesion()

  // Si ya tiene sesión JWT activa y válida, redirigir al panel
  useEffect(() => {
    if (autenticado && !validandoSesion) {
      navigate('/panel', { replace: true })
    }
  }, [autenticado, validandoSesion, navigate])

  const cambiarRut = (e) => {
    // Formatea con guión al instante a medida que se teclea
    const formateado = formatearRutConGuion(e.target.value)
    setUsuario(formateado)
    setAviso('')
  }

  const entrar = async (e) => {
    e.preventDefault()
    const rut = usuario.trim()
    
    if (!rut || !clave.trim()) {
      setAviso('Ingresa tu RUT y contraseña.')
      return
    }

    setCargando(true)
    setAviso('')

    try {
      const respuesta = await fetch(`${apiUrl}/api/Administracion/login/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rut: rut, contraseña: clave })
      })

      const data = await respuesta.json()

      if (!respuesta.ok) {
        setAviso(data.error || 'Error al iniciar sesión.')
        setCargando(false)
        return
      }

      iniciarSesion(data)
      navigate('/panel')
    } catch (error) {
      console.error(error)
      setAviso('No se pudo conectar con el servidor. Revisa tu conexión.')
      setCargando(false)
    }
  }

  return (
    <section className="acceso">
      <div className="acceso__panel">
        <Link to="/" className="acceso__logo"><Logo /></Link>
        <div className="acceso__head">
          <span className="acceso__candado"><IconoEscudo width={24} /></span>
          <h1>Acceso interno</h1>
          <p>Área privada para personal de la compañía. Inicia sesión con tus credenciales institucionales.</p>
        </div>
        {aviso && <div className="acceso__aviso">{aviso}</div>}
        <form onSubmit={entrar} className="acceso__form" noValidate>
          <div className="campo">
            <label htmlFor="usuario">RUT</label>
            <input 
              id="usuario" 
              value={usuario} 
              onChange={cambiarRut} 
              placeholder="12345678-9 (sin puntos)" 
              inputMode="text" 
              maxLength={10} 
              autoComplete="username" 
              disabled={cargando} 
            />
          </div>
          <div className="campo">
            <label htmlFor="clave">Contraseña</label>
            <input 
              id="clave" 
              type="password" 
              value={clave} 
              onChange={(e) => setClave(e.target.value)} 
              placeholder="••••••••" 
              autoComplete="current-password" 
              disabled={cargando} 
            />
          </div>
          <button 
            type="button" 
            className="acceso__recuperar" 
            onClick={() => setModalRecuperarAbierto(true)}
          >
            ¿Olvidaste tu contraseña?
          </button>
          <button 
            type="submit" 
            className="btn btn-primario" 
            style={{ width: '100%', opacity: cargando ? 0.7 : 1 }} 
            disabled={cargando}
          >
            {cargando ? 'Conectando (puede demorar)...' : 'Iniciar sesión'}
          </button>
        </form>
        <Link to="/" className="acceso__volver">← Volver al sitio público</Link>
      </div>
      <aside className="acceso__lateral" aria-hidden="true">
        <div className="acceso__lateral-contenido">
          <span className="acceso__lema">«Unión es Fuerza»</span>
          <p>La gestión interna, los turnos y la pizarra de material mayor en tiempo real son parte del área privada de la plataforma.</p>
        </div>
      </aside>

      {/* Modal para solicitar código al correo y restablecer contraseña */}
      <ModalRecuperarContraseña
        abierta={modalRecuperarAbierto}
        onCerrar={() => setModalRecuperarAbierto(false)}
      />
    </section>
  )
}