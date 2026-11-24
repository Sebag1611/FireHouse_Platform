import { createContext, useContext, useState, useEffect } from 'react'
import {
  guardarTokens,
  limpiarTokens,
  fetchConAuth,
  obtenerToken,
  obtenerRefreshToken,
  refrescarToken,
  tokenHaExpirado,
  verificarTokenEnServidor,
  decodificarJWT
} from '../../../data/apiAuth'

const SesionContext = createContext(null)

export function SesionProvider({ children }) {
  // Estado inicial de sesión recuperado exclusivamente de sessionStorage.
  // Al cerrar la pestaña o el navegador, la sesión expira automáticamente.
  const [usuarioActual, setUsuarioActual] = useState(() => {
    try {
      // Limpieza preventiva de localStorage para no arrastrar sesiones anteriores
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('firehouse_usuario_actual')
        localStorage.removeItem('firehouse_token')
        localStorage.removeItem('firehouse_refresh_token')
      }
      const guardado = sessionStorage.getItem('firehouse_usuario_actual')
      return guardado ? JSON.parse(guardado) : null
    } catch (_) {
      return null
    }
  })

  // Booleano para evitar parpadeos mientras se verifica el token al arrancar la app
  const [cargando, setCargando] = useState(() => {
    const hayToken = Boolean(
      sessionStorage.getItem('firehouse_token') ||
      sessionStorage.getItem('firehouse_usuario_actual')
    )
    return hayToken
  })

  const autenticado = Boolean(usuarioActual && (usuarioActual.access_token || usuarioActual.token || usuarioActual.rut))

  const iniciarSesion = (datos) => {
    try {
      sessionStorage.setItem('firehouse_usuario_actual', JSON.stringify(datos))
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('firehouse_usuario_actual')
        localStorage.removeItem('firehouse_token')
        localStorage.removeItem('firehouse_refresh_token')
      }
      guardarTokens(datos)
    } catch (_) {}
    setUsuarioActual(datos)
  }

  const cerrarSesion = () => {
    try {
      limpiarTokens()
    } catch (_) {}
    setUsuarioActual(null)
  }

  // Verificación y validación de tokens JWT en el arranque / F5
  useEffect(() => {
    let montado = true

    const validarTokenInicial = async () => {
      const token = obtenerToken()
      const refresh = obtenerRefreshToken()

      if (!token && !refresh) {
        if (montado) setCargando(false)
        return
      }

      let tokenActivo = token

      // Si el access_token expiró pero hay refresh_token, renovamos de inmediato
      if (!tokenActivo || tokenHaExpirado(tokenActivo)) {
        if (refresh) {
          const renovado = await refrescarToken()
          if (renovado) {
            tokenActivo = renovado
          } else {
            cerrarSesion()
            if (montado) setCargando(false)
            return
          }
        } else {
          cerrarSesion()
          if (montado) setCargando(false)
          return
        }
      }

      // Validar contra el endpoint del servidor backend
      try {
        const respuesta = await verificarTokenEnServidor(tokenActivo)
        if (respuesta && respuesta.valido && respuesta.usuario) {
          const sincronizado = {
            ...usuarioActual,
            access_token: tokenActivo,
            rut: respuesta.usuario.rut || usuarioActual?.rut,
            nombre: respuesta.usuario.nombre || usuarioActual?.nombre,
            apellido: respuesta.usuario.apellido || usuarioActual?.apellido,
            rango: respuesta.usuario.rango !== undefined ? respuesta.usuario.rango : usuarioActual?.rango,
            nivel: respuesta.usuario.nivel !== undefined ? respuesta.usuario.nivel : usuarioActual?.nivel,
            tipo_usuario: respuesta.usuario.tipo_usuario || usuarioActual?.tipo_usuario
          }
          if (montado) {
            setUsuarioActual(sincronizado)
            guardarTokens(sincronizado)
          }
        } else {
          cerrarSesion()
        }
      } catch (_) {
        const claims = decodificarJWT(tokenActivo)
        if (!claims || tokenHaExpirado(tokenActivo)) {
          cerrarSesion()
        }
      } finally {
        if (montado) setCargando(false)
      }
    }

    validarTokenInicial()

    const handleExpirada = () => {
      cerrarSesion()
    }
    window.addEventListener('firehouse_sesion_expirada', handleExpirada)
    return () => {
      montado = false
      window.removeEventListener('firehouse_sesion_expirada', handleExpirada)
    }
  }, [])

  const actualizarPerfilLocal = (nuevosDatos) => {
    setUsuarioActual((prev) => {
      const actualizado = { ...prev, ...nuevosDatos }
      try {
        sessionStorage.setItem('firehouse_usuario_actual', JSON.stringify(actualizado))
      } catch (_) {}
      return actualizado
    })
  }

  const tokenString = usuarioActual?.access_token || usuarioActual?.token || obtenerToken() || ''
  const payloadJWT = decodificarJWT(tokenString)

  const valor = {
    usuarioActual,
    autenticado,
    cargando,
    iniciarSesion,
    cerrarSesion,
    actualizarPerfilLocal,
    authFetch: fetchConAuth,
    token: tokenString,
    refreshToken: usuarioActual?.refresh_token || obtenerRefreshToken() || '',
    claimsToken: payloadJWT,
    // Datos reales sincronizados
    rango: usuarioActual?.rango || payloadJWT?.rango || '',
    nivel: usuarioActual?.nivel || payloadJWT?.nivel || '',
    tipo: usuarioActual?.tipo_usuario || payloadJWT?.tipo_usuario || '',
    rut: usuarioActual?.rut || payloadJWT?.rut || '',
    correo: usuarioActual?.correo || payloadJWT?.correo || '',
    telefono: usuarioActual?.telefono || payloadJWT?.telefono || '',
    direccion: usuarioActual?.direccion || payloadJWT?.direccion || '',
    nombres: usuarioActual?.nombres || usuarioActual?.nombre || payloadJWT?.nombres || '',
    apellidos: usuarioActual?.apellidos || usuarioActual?.apellido || payloadJWT?.apellidos || '',
    nombreCompleto: usuarioActual
      ? `${usuarioActual.nombres || usuarioActual.nombre || ''} ${usuarioActual.apellidos || usuarioActual.apellido || ''}`.trim()
      : (payloadJWT ? `${payloadJWT.nombres || ''} ${payloadJWT.apellidos || ''}`.trim() : '')
  }

  return (
    <SesionContext.Provider value={valor}>
      {children}
    </SesionContext.Provider>
  )
}

export function useSesion() {
  const ctx = useContext(SesionContext)
  if (!ctx) throw new Error('useSesion debe usarse dentro de <SesionProvider>')
  return ctx
}