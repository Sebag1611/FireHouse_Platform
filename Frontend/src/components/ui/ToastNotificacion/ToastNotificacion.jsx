import { IconoAlerta, IconoBasura, IconoCerrar, IconoCheck } from '../Icono'
import './ToastNotificacion.css'

/**
 * Notificación flotante in-app (reemplaza alert() nativo del navegador).
 * Soporta tipos: 'exito' | 'error' | 'eliminado' | 'info'.
 */
export default function ToastNotificacion({ notificacion, onCerrar }) {
  if (!notificacion) return null

  const { mensaje, titulo = '', tipo = 'exito' } = notificacion

  const icono =
    tipo === 'error' ? (
      <IconoAlerta width={18} />
    ) : tipo === 'eliminado' ? (
      <IconoBasura width={17} />
    ) : tipo === 'info' ? (
      <IconoAlerta width={18} />
    ) : (
      <IconoCheck width={18} />
    )

  return (
    <div
      className={`ui-toast ui-toast--${tipo}`}
      role={tipo === 'error' ? 'alert' : 'status'}
      aria-live="polite"
    >
      <span className="ui-toast__icono">{icono}</span>

      <div className="ui-toast__contenido">
        {titulo && <strong className="ui-toast__titulo">{titulo}</strong>}
        <span className="ui-toast__mensaje">{mensaje}</span>
      </div>

      <button
        type="button"
        className="ui-toast__cerrar"
        onClick={onCerrar}
        aria-label="Cerrar notificación"
      >
        <IconoCerrar width={15} />
      </button>
    </div>
  )
}
