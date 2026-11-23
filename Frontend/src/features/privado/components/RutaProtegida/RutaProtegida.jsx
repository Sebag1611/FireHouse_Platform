import { useSesion } from '../../context/SesionContext'
import SinPermiso from '../SinPermiso/SinPermiso'

export default function RutaProtegida({ rolesPermitidos, mensaje, children }) {
  const { autenticado, cargando, rango, tipo } = useSesion()

  if (cargando) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '50vh',
        color: '#94a3b8',
        fontSize: '0.95rem',
        gap: '12px'
      }}>
        <div style={{
          width: '32px',
          height: '32px',
          border: '3px solid rgba(255,255,255,0.1)',
          borderTopColor: '#c1272d',
          borderRadius: '50%',
          animation: 'giroCarga 0.8s linear infinite'
        }} />
        <span>Validando credenciales de acceso...</span>
        <style>{`
          @keyframes giroCarga {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    )
  }

  if (!autenticado) {
    return <SinPermiso mensaje="Debes iniciar sesión para acceder a esta área." />
  }

  if (rolesPermitidos && rolesPermitidos.length > 0) {
    const rangoActual = rango ? rango.toLowerCase() : ''
    const tipoActual = tipo ? tipo.toLowerCase() : ''

    const tienePermiso = rolesPermitidos.some((r) => {
      const rLower = String(r).toLowerCase()
      return rangoActual.includes(rLower) || tipoActual.includes(rLower)
    })

    if (!tienePermiso) {
      return <SinPermiso mensaje={mensaje || "No tienes los privilegios necesarios para ver esto."} />
    }
  }

  return children
}