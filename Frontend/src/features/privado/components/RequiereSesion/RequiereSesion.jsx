import { Navigate } from 'react-router-dom'
import { useSesion } from '../../context/SesionContext'
import { ROUTES } from '../../../../app/routes'

export default function RequiereSesion({ children }) {
  const { autenticado, cargando } = useSesion()

  if (cargando) return null

  if (!autenticado) {
    return <Navigate to={ROUTES.ACCESO} replace />
  }

  return children
}
