import { useEffect } from 'react'
import { IconoCerrar, IconoCheck, IconoAlerta, IconoBasura } from '../../../../components/ui/Icono'

export default function ModalNotificacion({
  abierta,
  titulo = 'Operación completada',
  mensaje = 'El registro ha sido procesado correctamente.',
  tipo = 'exito',
  onCerrar,
  tiempoAutoCierre = 3200
}) {
  useEffect(() => {
    if (!abierta) return
    if (!tiempoAutoCierre) return
    const timer = setTimeout(() => {
      onCerrar && onCerrar()
    }, tiempoAutoCierre)
    return () => clearTimeout(timer)
  }, [abierta, tiempoAutoCierre, onCerrar])

  if (!abierta) return null

  return (
    <div className="modal-fondo-centrado" onClick={onCerrar}>
      <div className={`modal-notificacion modal-notificacion--${tipo}`} onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="modal-notificacion__cerrar"
          onClick={onCerrar}
          title="Cerrar ventana emergente"
        >
          <IconoCerrar width={18} />
        </button>

        <div className="modal-notificacion__icono-wrap">
          {tipo === 'exito' && <IconoCheck width={32} />}
          {tipo === 'error' && <IconoAlerta width={32} />}
          {tipo === 'eliminado' && <IconoBasura width={30} />}
          {tipo === 'info' && <IconoCheck width={32} />}
        </div>

        <h3 className="modal-notificacion__tit">{titulo}</h3>
        <p className="modal-notificacion__desc">{mensaje}</p>

        <div className="modal-notificacion__acciones">
          <button
            type="button"
            className="btn btn-primario modal-notificacion__btn"
            onClick={onCerrar}
          >
            Entendido
          </button>
        </div>

        {tiempoAutoCierre > 0 && <div className="modal-notificacion__barra-progreso" />}
      </div>
    </div>
  )
}
