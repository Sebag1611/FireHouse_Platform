import { useState, useEffect, useRef } from 'react'
import {
  IconoCerrar,
  IconoCorreo,
  IconoCandado,
  IconoOjo,
  IconoOjoCerrado,
  IconoCheck,
  IconoAlerta
} from '../../../../components/ui/Icono'
import './ModalRecuperarContraseña.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

export default function ModalRecuperarContraseña({ abierta, onCerrar, correoInicial = '' }) {
  // Pasos: 1 = Pedir correo, 2 = Código de 6 dígitos + Nueva Contraseña, 3 = Éxito final
  const [paso, setPaso] = useState(1)

  // Datos del formulario
  const [correo, setCorreo] = useState(correoInicial)
  const [codigo, setCodigo] = useState('')
  const [nuevaClave, setNuevaClave] = useState('')
  const [confirmarClave, setConfirmarClave] = useState('')
  const [nombreUsuario, setNombreUsuario] = useState('')

  // Estados visuales y de control
  const [mostrarNuevaClave, setMostrarNuevaClave] = useState(false)
  const [mostrarConfirmarClave, setMostrarConfirmarClave] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [mensajeExito, setMensajeExito] = useState('')
  const [tiempoEspera, setTiempoEspera] = useState(0) // Segundos de cooldown para reenvío

  // Validaciones en tiempo real para la nueva contraseña
  const cumpleLargo = nuevaClave.length >= 8
  const cumpleMayuscula = /[A-Z]/.test(nuevaClave)
  const cumpleMinuscula = /[a-z]/.test(nuevaClave)
  const cumpleNumero = /[0-9]/.test(nuevaClave)
  const cumpleComplejidad = cumpleLargo && cumpleMayuscula && cumpleMinuscula && cumpleNumero

  const inputCorreoRef = useRef(null)
  const inputCodigoRef = useRef(null)

  // Sincronizar correo inicial al abrir el modal
  useEffect(() => {
    if (abierta) {
      setPaso(1)
      setCorreo(correoInicial)
      setCodigo('')
      setNuevaClave('')
      setConfirmarClave('')
      setError('')
      setMensajeExito('')
      setTiempoEspera(0)
      setTimeout(() => inputCorreoRef.current?.focus(), 100)
    }
  }, [abierta, correoInicial])

  // Temporizador para el botón de reenvío de código
  useEffect(() => {
    if (tiempoEspera <= 0) return
    const timer = setInterval(() => {
      setTiempoEspera((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [tiempoEspera])

  // Cerrar con tecla Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && abierta && !cargando) {
        onCerrar()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [abierta, cargando, onCerrar])

  if (!abierta) return null

  // ==========================================
  // PASO 1: Solicitar código de verificación
  // ==========================================
  const solicitarCodigo = async (e) => {
    if (e) e.preventDefault()
    const email = correo.trim()

    if (!email) {
      setError('Por favor, ingresa tu correo electrónico registrado.')
      return
    }

    // Validación básica de formato de correo
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      setError('El formato del correo electrónico no es válido.')
      return
    }

    setCargando(true)
    setError('')
    setMensajeExito('')

    try {
      const res = await fetch(`${API_URL}/api/Administracion/solicitar-recuperacion/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ correo: email })
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'No se pudo enviar el código de verificación.')
        setCargando(false)
        return
      }

      // Si fue exitoso o modo dev
      setNombreUsuario(data.nombre_usuario || '')
      setMensajeExito(data.mensaje || `Código de verificación enviado a ${email}.`)
      setPaso(2)
      setTiempoEspera(45) // 45 segundos de espera para reenviar
      setTimeout(() => inputCodigoRef.current?.focus(), 150)
    } catch (err) {
      console.error(err)
      setError('No se pudo conectar con el servidor. Verifica tu conexión a internet.')
    } finally {
      setCargando(false)
    }
  }

  // ==========================================
  // PASO 2: Restablecer contraseña con código
  // ==========================================
  const restablecerContraseña = async (e) => {
    e.preventDefault()
    const codigoLimpio = codigo.trim()

    if (!codigoLimpio || codigoLimpio.length !== 6) {
      setError('El código de verificación debe contener exactamente 6 dígitos.')
      return
    }

    if (!nuevaClave) {
      setError('Ingresa tu nueva contraseña.')
      return
    }

    if (!cumpleLargo) {
      setError('La nueva contraseña debe tener como mínimo 8 caracteres.')
      return
    }

    if (!cumpleMayuscula) {
      setError('La nueva contraseña debe incluir al menos una letra mayúscula.')
      return
    }

    if (!cumpleMinuscula) {
      setError('La nueva contraseña debe incluir al menos una letra minúscula.')
      return
    }

    if (!cumpleNumero) {
      setError('La nueva contraseña debe incluir al menos un número.')
      return
    }

    if (nuevaClave !== confirmarClave) {
      setError('Las contraseñas no coinciden. Por favor verifícalas.')
      return
    }

    setCargando(true)
    setError('')

    try {
      const res = await fetch(`${API_URL}/api/Administracion/recuperar-contrasena/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          correo: correo.trim(),
          codigo: codigoLimpio,
          nueva_contraseña: nuevaClave,
          confirmar_contraseña: confirmarClave
        })
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'No se pudo restablecer la contraseña.')
        setCargando(false)
        return
      }

      // Éxito: pasar a la pantalla final
      setPaso(3)
    } catch (err) {
      console.error(err)
      setError('Error de comunicación con el servidor al guardar la nueva contraseña.')
    } finally {
      setCargando(false)
    }
  }

  // Formatear código mientras escribe: solo dígitos, máx 6
  const manejarCambioCodigo = (e) => {
    const soloNumeros = e.target.value.replace(/\D/g, '').slice(0, 6)
    setCodigo(soloNumeros)
    if (error) setError('')
  }

  return (
    <div className="modal-recuperar-overlay" onClick={onCerrar}>
      <div
        className="modal-recuperar"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-recuperar-titulo"
      >
        {/* Botón cerrar */}
        <button
          type="button"
          className="modal-recuperar__cerrar"
          onClick={onCerrar}
          disabled={cargando}
          title="Cerrar modal"
          aria-label="Cerrar"
        >
          <IconoCerrar width={20} />
        </button>

        {/* ==================================================== */}
        {/* PASO 1: Solicitar Código                             */}
        {/* ==================================================== */}
        {paso === 1 && (
          <div className="modal-recuperar__contenido">
            <div className="modal-recuperar__icono-top">
              <IconoCorreo width={28} />
            </div>

            <h2 id="modal-recuperar-titulo" className="modal-recuperar__titulo">
              Recuperar Contraseña
            </h2>
            <p className="modal-recuperar__descripcion">
              Ingresa el correo electrónico asociado a tu cuenta institucional. Te enviaremos un código de verificación de 6 dígitos.
            </p>

            {error && (
              <div className="modal-recuperar__alerta modal-recuperar__alerta--error" role="alert">
                <IconoAlerta width={18} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={solicitarCodigo} className="modal-recuperar__form" noValidate>
              <div className="modal-recuperar__campo">
                <label htmlFor="correo-recuperacion">
                  Correo Electrónico <span className="modal-recuperar__req">*</span>
                </label>
                <div className="modal-recuperar__input-wrap">
                  <span className="modal-recuperar__input-icono">
                    <IconoCorreo width={18} />
                  </span>
                  <input
                    ref={inputCorreoRef}
                    id="correo-recuperacion"
                    type="email"
                    value={correo}
                    onChange={(e) => {
                      setCorreo(e.target.value)
                      if (error) setError('')
                    }}
                    placeholder="ejemplo@bomberos.cl"
                    autoComplete="email"
                    disabled={cargando}
                    required
                  />
                </div>
              </div>

              <div className="modal-recuperar__acciones">
                <button
                  type="button"
                  className="btn btn-fantasma"
                  onClick={onCerrar}
                  disabled={cargando}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-primario modal-recuperar__btn-submit"
                  disabled={cargando || !correo.trim()}
                >
                  {cargando ? 'Enviando código...' : 'Enviar código'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ==================================================== */}
        {/* PASO 2: Ingresar Código y Nueva Contraseña           */}
        {/* ==================================================== */}
        {paso === 2 && (
          <div className="modal-recuperar__contenido">
            <div className="modal-recuperar__icono-top">
              <IconoCandado width={28} />
            </div>

            <h2 id="modal-recuperar-titulo" className="modal-recuperar__titulo">
              Restablecer Contraseña
            </h2>
            {nombreUsuario && (
              <div className="modal-recuperar__usuario-confirmado">
                <span>Cuenta verificada: <strong>{nombreUsuario}</strong></span>
              </div>
            )}
            <p className="modal-recuperar__descripcion">
              Hemos enviado un código de 6 dígitos a <strong>{correo}</strong>.{' '}
              <button
                type="button"
                className="modal-recuperar__link-cambiar"
                onClick={() => {
                  setPaso(1)
                  setError('')
                }}
              >
                (Cambiar correo)
              </button>
            </p>

            {mensajeExito && (
              <div className="modal-recuperar__alerta modal-recuperar__alerta--info">
                <span>{mensajeExito}</span>
              </div>
            )}

            {error && (
              <div className="modal-recuperar__alerta modal-recuperar__alerta--error" role="alert">
                <IconoAlerta width={18} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={restablecerContraseña} className="modal-recuperar__form" noValidate>
              {/* Código de 6 dígitos */}
              <div className="modal-recuperar__campo">
                <label htmlFor="codigo-verificacion">
                  Código de 6 dígitos <span className="modal-recuperar__req">*</span>
                </label>
                <div className="modal-recuperar__codigo-wrap">
                  <input
                    ref={inputCodigoRef}
                    id="codigo-verificacion"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={codigo}
                    onChange={manejarCambioCodigo}
                    placeholder="••••••"
                    maxLength={6}
                    className="modal-recuperar__codigo-input"
                    disabled={cargando}
                    required
                  />
                  <div className="modal-recuperar__codigo-ayuda">
                    Código numérico de 6 dígitos (válido por 10 min)
                  </div>
                </div>
              </div>

              {/* Nueva contraseña */}
              <div className="modal-recuperar__campo">
                <label htmlFor="nueva-clave">
                  Nueva Contraseña <span className="modal-recuperar__req">*</span>
                </label>
                <div className="modal-recuperar__input-wrap">
                  <span className="modal-recuperar__input-icono">
                    <IconoCandado width={18} />
                  </span>
                  <input
                    id="nueva-clave"
                    type={mostrarNuevaClave ? 'text' : 'password'}
                    value={nuevaClave}
                    onChange={(e) => {
                      setNuevaClave(e.target.value)
                      if (error) setError('')
                    }}
                    placeholder="Mínimo 8 caracteres"
                    autoComplete="new-password"
                    disabled={cargando}
                    required
                  />
                  <button
                    type="button"
                    className="modal-recuperar__toggle-ver"
                    onClick={() => setMostrarNuevaClave(!mostrarNuevaClave)}
                    tabIndex="-1"
                    title={mostrarNuevaClave ? 'Ocultar contraseña' : 'Ver contraseña'}
                  >
                    {mostrarNuevaClave ? <IconoOjoCerrado width={18} /> : <IconoOjo width={18} />}
                  </button>
                </div>

                {/* Requisitos de seguridad en tiempo real */}
                <div className="modal-recuperar__requisitos">
                  <div className={`modal-recuperar__req-item ${cumpleLargo ? 'modal-recuperar__req-item--cumple' : ''}`}>
                    <span className="modal-recuperar__req-icono">{cumpleLargo ? '✓' : '•'}</span>
                    <span>Mínimo 8 caracteres</span>
                  </div>
                  <div className={`modal-recuperar__req-item ${cumpleMayuscula ? 'modal-recuperar__req-item--cumple' : ''}`}>
                    <span className="modal-recuperar__req-icono">{cumpleMayuscula ? '✓' : '•'}</span>
                    <span>Al menos una letra mayúscula (A-Z)</span>
                  </div>
                  <div className={`modal-recuperar__req-item ${cumpleMinuscula ? 'modal-recuperar__req-item--cumple' : ''}`}>
                    <span className="modal-recuperar__req-icono">{cumpleMinuscula ? '✓' : '•'}</span>
                    <span>Al menos una letra minúscula (a-z)</span>
                  </div>
                  <div className={`modal-recuperar__req-item ${cumpleNumero ? 'modal-recuperar__req-item--cumple' : ''}`}>
                    <span className="modal-recuperar__req-icono">{cumpleNumero ? '✓' : '•'}</span>
                    <span>Al menos un número (0-9)</span>
                  </div>
                </div>
              </div>

              {/* Confirmar nueva contraseña */}
              <div className="modal-recuperar__campo">
                <label htmlFor="confirmar-clave">
                  Confirmar Nueva Contraseña <span className="modal-recuperar__req">*</span>
                </label>
                <div className="modal-recuperar__input-wrap">
                  <span className="modal-recuperar__input-icono">
                    <IconoCandado width={18} />
                  </span>
                  <input
                    id="confirmar-clave"
                    type={mostrarConfirmarClave ? 'text' : 'password'}
                    value={confirmarClave}
                    onChange={(e) => {
                      setConfirmarClave(e.target.value)
                      if (error) setError('')
                    }}
                    placeholder="Repite tu nueva contraseña"
                    autoComplete="new-password"
                    disabled={cargando}
                    required
                  />
                  <button
                    type="button"
                    className="modal-recuperar__toggle-ver"
                    onClick={() => setMostrarConfirmarClave(!mostrarConfirmarClave)}
                    tabIndex="-1"
                    title={mostrarConfirmarClave ? 'Ocultar contraseña' : 'Ver contraseña'}
                  >
                    {mostrarConfirmarClave ? <IconoOjoCerrado width={18} /> : <IconoOjo width={18} />}
                  </button>
                </div>

                {/* Indicador de coincidencia */}
                {confirmarClave && (
                  <div
                    className={`modal-recuperar__coincidencia ${
                      nuevaClave === confirmarClave ? 'modal-recuperar__coincidencia--ok' : 'modal-recuperar__coincidencia--error'
                    }`}
                  >
                    {nuevaClave === confirmarClave ? '✓ Las contraseñas coinciden' : '✗ Las contraseñas no coinciden'}
                  </div>
                )}
              </div>

              <div className="modal-recuperar__reenviar-box">
                {tiempoEspera > 0 ? (
                  <span className="modal-recuperar__reenviar-espera">
                    ¿No te llegó el correo? Espera {tiempoEspera}s para reenviar
                  </span>
                ) : (
                  <button
                    type="button"
                    className="modal-recuperar__link-reenviar"
                    onClick={solicitarCodigo}
                    disabled={cargando}
                  >
                    ¿No recibiste el código? Reenviar correo
                  </button>
                )}
              </div>

              <div className="modal-recuperar__acciones">
                <button
                  type="button"
                  className="btn btn-fantasma"
                  onClick={() => {
                    setPaso(1)
                    setError('')
                  }}
                  disabled={cargando}
                >
                  Atrás
                </button>
                <button
                  type="submit"
                  className="btn btn-primario modal-recuperar__btn-submit"
                  disabled={
                    cargando ||
                    codigo.length !== 6 ||
                    !cumpleComplejidad ||
                    !confirmarClave ||
                    nuevaClave !== confirmarClave
                  }
                >
                  {cargando ? 'Restableciendo...' : 'Restablecer contraseña'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ==================================================== */}
        {/* PASO 3: Éxito                                        */}
        {/* ==================================================== */}
        {paso === 3 && (
          <div className="modal-recuperar__contenido modal-recuperar__contenido--exito">
            <div className="modal-recuperar__icono-exito">
              <IconoCheck width={44} />
            </div>

            <h2 className="modal-recuperar__titulo">¡Contraseña Actualizada!</h2>
            <p className="modal-recuperar__descripcion">
              Tu contraseña ha sido restablecida exitosamente. Ahora puedes ingresar a la plataforma institucional con tu nueva clave.
            </p>

            <div className="modal-recuperar__acciones modal-recuperar__acciones--centro">
              <button
                type="button"
                className="btn btn-primario modal-recuperar__btn-exito"
                onClick={onCerrar}
              >
                Iniciar sesión ahora
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
