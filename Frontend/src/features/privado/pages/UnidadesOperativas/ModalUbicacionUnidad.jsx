import { Suspense, lazy, useCallback, useMemo, useState } from 'react'
import { IconoCerrar, IconoCheck, IconoUbicacion } from '../../../../components/ui/Icono'
import MapaErrorBoundary from './MapaErrorBoundary'

const MapaMaterialMayor = lazy(() => import('./MapaMaterialMayor'))

function valorCoordInicial(val) {
  if (val === null || val === undefined || val === '') return ''
  const num = Number(val)
  return Number.isFinite(num) ? num.toFixed(6) : ''
}

export default function ModalUbicacionUnidad({ unidad, onGuardar, onCerrar }) {
  const [latitud, setLatitud] = useState(() => valorCoordInicial(unidad?.latitud))
  const [longitud, setLongitud] = useState(() => valorCoordInicial(unidad?.longitud))
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const alSeleccionarEnMapa = useCallback((lat, lng) => {
    setLatitud(Number(lat).toFixed(6))
    setLongitud(Number(lng).toFixed(6))
    setError('')
  }, [])

  const coordenadaMemo = useMemo(() => {
    if (latitud === '' || longitud === '') return null
    return { latitud, longitud }
  }, [latitud, longitud])

  if (!unidad) return null

  const limpiarCoordenadas = () => {
    setLatitud('')
    setLongitud('')
    setError('')
  }

  const confirmar = async () => {
    const hayLat = String(latitud).trim() !== ''
    const hayLng = String(longitud).trim() !== ''

    if (hayLat !== hayLng) {
      setError('Debes indicar tanto la latitud como la longitud, o limpiar ambas.')
      return
    }

    let payload = { latitud: null, longitud: null }
    if (hayLat && hayLng) {
      const latNum = Number(latitud)
      const lngNum = Number(longitud)
      if (!Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
        setError('La latitud debe estar entre -90 y 90.')
        return
      }
      if (!Number.isFinite(lngNum) || lngNum < -180 || lngNum > 180) {
        setError('La longitud debe estar entre -180 y 180.')
        return
      }
      payload = {
        latitud: Number(latNum.toFixed(6)),
        longitud: Number(lngNum.toFixed(6)),
      }
    }

    setGuardando(true)
    setError('')
    const res = await onGuardar(unidad.id_material, payload)
    setGuardando(false)

    if (res && !res.ok) {
      setError(res.error || 'No se pudo actualizar la ubicación.')
    }
  }

  return (
    <div className="modal-fondo" onClick={() => !guardando && onCerrar()}>
      <div
        className="modal-ubicacion"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-ubicacion-titulo"
      >
        <div className="modal-ubicacion__head">
          <div>
            <h2 id="modal-ubicacion-titulo">
              <IconoUbicacion width={20} /> Ubicación · {unidad.id_material}
            </h2>
            <p>{unidad.nombre} — Haz clic en el mapa (o arrastra el marcador) para fijar coordenadas.</p>
          </div>
          <button
            type="button"
            className="modal-ubicacion__cerrar"
            onClick={onCerrar}
            disabled={guardando}
            aria-label="Cerrar"
          >
            <IconoCerrar width={20} />
          </button>
        </div>

        <div className="modal-ubicacion__body">
          <MapaErrorBoundary>
            <Suspense fallback={<div className="mapa-cargando mapa-cargando--selector">Cargando selector de mapa...</div>}>
              <MapaMaterialMayor
                modoSelector
                unidadActiva={unidad}
                coordenadaSeleccionada={coordenadaMemo}
                onSeleccionarCoordenada={alSeleccionarEnMapa}
              />
            </Suspense>
          </MapaErrorBoundary>

          <div className="modal-ubicacion__coords">
            <label>
              Latitud
              <input
                type="number"
                step="0.000001"
                min="-90"
                max="90"
                value={latitud}
                onChange={(e) => { setLatitud(e.target.value); setError('') }}
                placeholder="-22.456700"
              />
            </label>
            <label>
              Longitud
              <input
                type="number"
                step="0.000001"
                min="-180"
                max="180"
                value={longitud}
                onChange={(e) => { setLongitud(e.target.value); setError('') }}
                placeholder="-68.923700"
              />
            </label>
            <button
              type="button"
              className="btn-mini"
              onClick={limpiarCoordenadas}
              disabled={guardando || (latitud === '' && longitud === '')}
            >
              Limpiar
            </button>
          </div>

          {error && <p className="modal-ubicacion__error">{error}</p>}
        </div>

        <div className="modal-ubicacion__acciones">
          <button
            type="button"
            className="btn btn-fantasma"
            onClick={onCerrar}
            disabled={guardando}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-primario"
            onClick={confirmar}
            disabled={guardando}
          >
            <IconoCheck width={16} /> {guardando ? 'Guardando...' : 'Guardar ubicación'}
          </button>
        </div>
      </div>
    </div>
  )
}
