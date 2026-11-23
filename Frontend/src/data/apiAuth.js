/**
 * Utilidades de Autenticación JWT para Firehouse Platform
 * Manejo de Access Token, Refresh Token y peticiones autenticadas.
 */

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

// Limpieza preventiva de sesiones obsoletas o residuales en localStorage
try {
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.removeItem('firehouse_token')
    localStorage.removeItem('firehouse_refresh_token')
    localStorage.removeItem('firehouse_usuario_actual')
  }
} catch (_) {}

const fetchNativo = typeof window !== 'undefined' && window.fetch ? window.fetch.bind(window) : fetch

export function obtenerToken() {
  try {
    const direct = sessionStorage.getItem('firehouse_token')
    if (direct) return direct

    const usuario = sessionStorage.getItem('firehouse_usuario_actual')
    if (usuario) {
      const parsed = JSON.parse(usuario)
      return parsed.access_token || parsed.token || null
    }
  } catch (_) {}
  return null
}

export function obtenerRefreshToken() {
  try {
    const direct = sessionStorage.getItem('firehouse_refresh_token')
    if (direct) return direct

    const usuario = sessionStorage.getItem('firehouse_usuario_actual')
    if (usuario) {
      const parsed = JSON.parse(usuario)
      return parsed.refresh_token || null
    }
  } catch (_) {}
  return null
}

export function guardarTokens(datos) {
  try {
    if (!datos) return

    if (datos.access_token) {
      sessionStorage.setItem('firehouse_token', datos.access_token)
    }
    if (datos.refresh_token) {
      sessionStorage.setItem('firehouse_refresh_token', datos.refresh_token)
    }

    // Si datos contiene datos de usuario (login directo o cambio de usuario),
    // guardamos el nuevo usuario limpio sin mezclar con el anterior.
    if (datos.rut || datos.nombre || datos.rango) {
      sessionStorage.setItem('firehouse_usuario_actual', JSON.stringify(datos))
    } else {
      // Solo si es un refresco exclusivo de tokens actualizamos sobre el existente
      const actual = sessionStorage.getItem('firehouse_usuario_actual')
      if (actual) {
        const parsed = JSON.parse(actual)
        const actualizado = { ...parsed, ...datos }
        sessionStorage.setItem('firehouse_usuario_actual', JSON.stringify(actualizado))
      }
    }

    // Eliminar cualquier residuo de localStorage para que la sesión muera al cerrar navegador
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('firehouse_token')
      localStorage.removeItem('firehouse_refresh_token')
      localStorage.removeItem('firehouse_usuario_actual')
    }
  } catch (_) {}
}

export function limpiarTokens() {
  try {
    sessionStorage.removeItem('firehouse_token')
    sessionStorage.removeItem('firehouse_refresh_token')
    sessionStorage.removeItem('firehouse_usuario_actual')

    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('firehouse_token')
      localStorage.removeItem('firehouse_refresh_token')
      localStorage.removeItem('firehouse_usuario_actual')
    }
  } catch (_) {}
}

/**
 * Decodifica el payload de un JWT en base64 de manera segura en el navegador.
 */
export function decodificarJWT(token) {
  if (!token || typeof token !== 'string') return null
  try {
    const partes = token.split('.')
    if (partes.length !== 3) return null
    const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/')
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    )
    return JSON.parse(jsonPayload)
  } catch (_) {
    return null
  }
}

/**
 * Verifica si el token ha expirado (con margen de seguridad de 30 segundos).
 */
export function tokenHaExpirado(token) {
  const payload = decodificarJWT(token)
  if (!payload || !payload.exp) return true
  const ahoraSegundos = Math.floor(Date.now() / 1000)
  return payload.exp <= ahoraSegundos + 30
}

/**
 * Solicita la renovación del access_token utilizando el refresh_token.
 */
export async function refrescarToken() {
  const refresh = obtenerRefreshToken()
  if (!refresh) return null

  try {
    const respuesta = await fetchNativo(`${API_URL}/api/Administracion/token/refresh/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refresh })
    })

    if (!respuesta.ok) {
      limpiarTokens()
      return null
    }

    const data = await respuesta.json()
    if (data.access_token) {
      guardarTokens(data)
      return data.access_token
    }
  } catch (error) {
    console.error('Error al refrescar token JWT:', error)
  }
  return null
}

/**
 * Verifica la validez del token contra el servidor Django.
 */
export async function verificarTokenEnServidor(token) {
  const tokenParaVerificar = token || obtenerToken()
  if (!tokenParaVerificar) return { valido: false }

  try {
    const respuesta = await fetchNativo(`${API_URL}/api/Administracion/token/verify/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: tokenParaVerificar })
    })

    if (!respuesta.ok) {
      return { valido: false }
    }

    return await respuesta.json()
  } catch (err) {
    // Si la conexión falló pero el token local no ha expirado, permitimos verificación offline
    const payload = decodificarJWT(tokenParaVerificar)
    if (payload && !tokenHaExpirado(tokenParaVerificar)) {
      return {
        valido: true,
        usuario: {
          rut: payload.rut,
          nombre: payload.nombres,
          apellido: payload.apellidos,
          tipo_usuario: payload.tipo_usuario,
          rango: payload.rango,
          nivel: payload.nivel
        }
      }
    }
    return { valido: false }
  }
}

/**
 * Wrapper de fetch que inyecta automáticamente el token Bearer JWT
 * y reintenta con refresco automático en caso de expiración (401).
 */
export async function fetchConAuth(url, options = {}) {
  let token = obtenerToken()

  // Si el token actual ya expiró, intentamos renovarlo antes de disparar la petición
  if (token && tokenHaExpirado(token)) {
    const nuevoToken = await refrescarToken()
    if (nuevoToken) {
      token = nuevoToken
    }
  }

  const headers = new Headers(options.headers || {})
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  let respuesta = await fetchNativo(url, { ...options, headers })

  // Si el servidor responde 401 (token expirado), intentamos un refresco inmediato
  if (respuesta.status === 401 && !url.includes('/token/')) {
    const nuevoToken = await refrescarToken()
    if (nuevoToken) {
      headers.set('Authorization', `Bearer ${nuevoToken}`)
      respuesta = await fetchNativo(url, { ...options, headers })
    } else {
      // Sesión expirada por completo
      window.dispatchEvent(new CustomEvent('firehouse_sesion_expirada'))
    }
  }

  return respuesta
}

/**
 * Configura un interceptor global sobre window.fetch para que
 * TODAS las llamadas a la API envíen automáticamente el token Bearer
 * y renueven el token automáticamente sin modificar código existente.
 */
export function configurarInterceptorFetch() {
  if (typeof window === 'undefined') return
  if (window._firehouse_interceptor_instalado) return
  window._firehouse_interceptor_instalado = true

  const originalFetch = window.fetch.bind(window)
  window.fetch = async function (resource, init = {}) {
    const urlStr = typeof resource === 'string' ? resource : resource?.url || ''

    // Solo interceptar llamadas a la API propia
    const esApiPropia = urlStr.includes('/api/') || (API_URL && urlStr.startsWith(API_URL))

    // Excluir endpoints de login y refresh para evitar ciclos
    const esRutaExcluida =
      urlStr.includes('/login/') ||
      urlStr.includes('/token/refresh/')

    if (!esApiPropia || esRutaExcluida) {
      return originalFetch(resource, init)
    }

    let token = obtenerToken()

    if (token && tokenHaExpirado(token)) {
      const nuevo = await refrescarToken()
      if (nuevo) token = nuevo
    }

    const headers = new Headers(init.headers || (typeof resource === 'object' && resource?.headers ? resource.headers : {}))
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`)
    }

    let respuesta = await originalFetch(resource, { ...init, headers })

    if (respuesta.status === 401 && !urlStr.includes('/token/')) {
      const nuevoToken = await refrescarToken()
      if (nuevoToken) {
        headers.set('Authorization', `Bearer ${nuevoToken}`)
        respuesta = await originalFetch(resource, { ...init, headers })
      } else {
        window.dispatchEvent(new CustomEvent('firehouse_sesion_expirada'))
      }
    }

    return respuesta
  }
}
