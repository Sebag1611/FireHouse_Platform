import { useState, useEffect, useCallback } from 'react'
import { emergenciasAnuales } from '../../../data/contenidoPublico'
import { IconoFuego, IconoRescate, IconoHazmat, IconoAgua } from '../Icono'
import './EmergenciasResumen.css'

const ICONOS = {
  fuego: IconoFuego,
  rescate: IconoRescate,
  hazmat: IconoHazmat,
  agua: IconoAgua,
}

export default function EmergenciasResumen({ variante = 'publico' }) {
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'
  const [resumen, setResumen] = useState(emergenciasAnuales)

  const cargarResumen = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/Operacion/emergencias/resumen/`)
      if (res.ok) {
        const data = await res.json()
        if (data && Array.isArray(data.desglose)) {
          setResumen(data)
        }
      }
    } catch (error) {
      console.error('Error al cargar resumen de emergencias:', error)
    }
  }, [API_URL])

  useEffect(() => {
    cargarResumen()

    let timeoutSync = null
    const refrescar = () => {
      clearTimeout(timeoutSync)
      timeoutSync = setTimeout(() => {
        cargarResumen()
      }, 250)
    }

    const onStorageChange = (e) => {
      if (e.key === 'firehouse_asistencias_cambio') {
        refrescar()
      }
    }

    window.addEventListener('firehouse_asistencias_updated', refrescar)
    window.addEventListener('storage', onStorageChange)
    return () => {
      clearTimeout(timeoutSync)
      window.removeEventListener('firehouse_asistencias_updated', refrescar)
      window.removeEventListener('storage', onStorageChange)
    }
  }, [cargarResumen])

  const { total, desglose, corteAl, anio } = resumen

  return (
    <div className={`emergencias-resumen emergencias-resumen--${variante}`}>
      <div className="emergencias-resumen__total">
        <span className="emergencias-resumen__numero">{total}</span>
        <span className="emergencias-resumen__label">
          Emergencias atendidas en {anio}
        </span>
        <span className="emergencias-resumen__corte">Al {corteAl}</span>
      </div>

      <div className="emergencias-resumen__grid">
        {desglose.map((d, i) => {
          const Icono = ICONOS[d.icono] ?? IconoFuego
          const claseColor = i % 2 === 0 ? 'emergencias-tipo--rojo' : 'emergencias-tipo--verde'
          return (
            <div className={`emergencias-tipo ${claseColor}`} key={d.tipo}>
              <span className="emergencias-tipo__icono">
                <Icono width={24} />
              </span>
              <span className="emergencias-tipo__cantidad">{d.cantidad}</span>
              <span className="emergencias-tipo__tipo">{d.tipo}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
