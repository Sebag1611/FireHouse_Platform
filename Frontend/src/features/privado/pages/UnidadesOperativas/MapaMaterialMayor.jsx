import { memo, useEffect, useMemo } from 'react'
import L from 'leaflet'
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from 'react-leaflet'
import { useTema } from '../../../../app/TemaContext'
import 'leaflet/dist/leaflet.css'
import './MapaMaterialMayor.css'

const CENTRO_CALAMA = [-22.4567, -68.9237]
const ZOOM_CALAMA = 13

const CONFIG_ESTADOS = {
  disponible: { etiqueta: 'Disponible', color: '#27c26e' },
  emergencia: { etiqueta: 'En Emergencia', color: '#e63946' },
  servicio: { etiqueta: 'Acto de Servicio', color: '#eab308' },
  taller: { etiqueta: 'Fuera de Servicio', color: '#8b949e' },
}

const CACHE_ICONOS = new Map()

function resolverEstadoUnidad(estadoRaw) {
  const texto = String(estadoRaw || '').trim().toLowerCase()
  if (texto === 'disponible' || texto === 'operativo') return CONFIG_ESTADOS.disponible
  if (texto === 'emergencia' || texto === 'en emergencia') return CONFIG_ESTADOS.emergencia
  if (texto === 'servicio' || texto === 'acto de servicio' || texto === 'en servicio') return CONFIG_ESTADOS.servicio
  if (texto === 'taller' || texto === 'fuera de servicio') return CONFIG_ESTADOS.taller
  return CONFIG_ESTADOS.taller
}

function escaparHtml(valor) {
  return String(valor || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function extraerCoordenadasUnidad(unidad) {
  if (!unidad) return null
  const { latitud, longitud } = unidad
  if (
    latitud === null || latitud === undefined || latitud === '' ||
    longitud === null || longitud === undefined || longitud === ''
  ) {
    return null
  }
  const lat = Number(latitud)
  const lng = Number(longitud)
  if (
    !Number.isFinite(lat) || !Number.isFinite(lng) ||
    lat < -90 || lat > 90 ||
    lng < -180 || lng > 180
  ) {
    return null
  }
  return [lat, lng]
}

function obtenerDivIconUnidad(codigo, color, esSeleccion = false) {
  const key = `${codigo}|${color}|${esSeleccion ? 1 : 0}`
  const existente = CACHE_ICONOS.get(key)
  if (existente) return existente

  const icono = L.divIcon({
    className: 'mapa-unidad-marker-wrapper',
    html: `<div class="mapa-unidad-pin ${esSeleccion ? 'mapa-unidad-pin--seleccion' : ''}" style="--pin-color:${color}"><span class="mapa-unidad-pin__dot"></span><span class="mapa-unidad-pin__code">${escaparHtml(codigo)}</span></div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    popupAnchor: [0, -34],
  })
  CACHE_ICONOS.set(key, icono)
  return icono
}

function AjustarTamanoMapa() {
  const map = useMap()
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      map.invalidateSize({ pan: false })
    })
    const container = map.getContainer()
    let observer = null
    if (typeof ResizeObserver !== 'undefined' && container) {
      observer = new ResizeObserver(() => {
        map.invalidateSize({ pan: false })
      })
      observer.observe(container)
    }
    return () => {
      cancelAnimationFrame(raf)
      if (observer) observer.disconnect()
    }
  }, [map])
  return null
}

function SelectorClicMapa({ onSeleccionar }) {
  useMapEvents({
    click(e) {
      if (!onSeleccionar) return
      const lat = Number(e.latlng.lat.toFixed(6))
      const lng = Number(e.latlng.lng.toFixed(6))
      onSeleccionar(lat, lng)
    },
  })
  return null
}

function CapaTeselas({ tema }) {
  return (
    <TileLayer
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      className={tema !== 'claro' ? 'mapa-tiles-osm-dark' : undefined}
      maxZoom={19}
      keepBuffer={6}
      updateWhenZooming={false}
      updateWhenIdle={false}
    />
  )
}

function MapaMaterialMayor({
  unidades = [],
  modoSelector = false,
  unidadActiva = null,
  coordenadaSeleccionada = null,
  onSeleccionarCoordenada = null,
}) {
  const { tema } = useTema()

  const marcadores = useMemo(() => {
    return (Array.isArray(unidades) ? unidades : [])
      .map((u) => {
        const coords = extraerCoordenadasUnidad(u)
        if (!coords) return null
        const est = resolverEstadoUnidad(u.estado)
        return {
          unidad: u,
          coords,
          est,
          icono: obtenerDivIconUnidad(u.id_material, est.color, false),
        }
      })
      .filter(Boolean)
  }, [unidades])

  const coordSel = useMemo(() => {
    if (!modoSelector || !coordenadaSeleccionada) return null
    return extraerCoordenadasUnidad(coordenadaSeleccionada)
  }, [modoSelector, coordenadaSeleccionada])

  const iconoSeleccion = useMemo(() => {
    if (!modoSelector) return null
    const est = resolverEstadoUnidad(unidadActiva?.estado)
    const codigo = unidadActiva?.id_material || 'Unidad'
    return obtenerDivIconUnidad(codigo, est.color, true)
  }, [modoSelector, unidadActiva])

  const centroInicial = coordSel || CENTRO_CALAMA
  const zoomInicial = coordSel ? 15 : ZOOM_CALAMA

  if (modoSelector) {
    return (
      <div className="mapa-contenedor mapa-contenedor--selector">
        <MapContainer
          center={centroInicial}
          zoom={zoomInicial}
          scrollWheelZoom
          preferCanvas
          className="mapa-leaflet"
        >
          <AjustarTamanoMapa />
          <CapaTeselas tema={tema} />
          <SelectorClicMapa onSeleccionar={onSeleccionarCoordenada} />
          {coordSel && iconoSeleccion && (
            <Marker
              position={coordSel}
              icon={iconoSeleccion}
              draggable
              eventHandlers={{
                dragend: (e) => {
                  if (!onSeleccionarCoordenada) return
                  const pos = e.target.getLatLng()
                  onSeleccionarCoordenada(
                    Number(pos.lat.toFixed(6)),
                    Number(pos.lng.toFixed(6))
                  )
                },
              }}
            >
              <Popup>
                <div className="mapa-popup">
                  <div className="mapa-popup__head">
                    <span className="mapa-popup__codigo">{unidadActiva?.id_material}</span>
                  </div>
                  <strong className="mapa-popup__nombre">{unidadActiva?.nombre}</strong>
                  <span className="mapa-popup__coords">
                    {coordSel[0].toFixed(6)}, {coordSel[1].toFixed(6)}
                  </span>
                </div>
              </Popup>
            </Marker>
          )}
        </MapContainer>
      </div>
    )
  }

  const totalUnidades = Array.isArray(unidades) ? unidades.length : 0

  return (
    <section className="mapa-material-card" aria-label="Mapa operativo de Material Mayor">
      <div className="mapa-material-card__head">
        <div className="mapa-material-card__titulo">
          <h2>Mapa Operativo · Calama</h2>
          <span>
            {marcadores.length} de {totalUnidades} unidades con coordenadas registradas
          </span>
        </div>

        <div className="mapa-material-leyenda">
          {Object.entries(CONFIG_ESTADOS).map(([clave, cfg]) => (
            <span
              key={clave}
              className="mapa-material-leyenda__item"
              style={{ '--c': cfg.color }}
            >
              <i /> {cfg.etiqueta}
            </span>
          ))}
        </div>
      </div>

      <div className="mapa-contenedor">
        <MapContainer
          center={CENTRO_CALAMA}
          zoom={ZOOM_CALAMA}
          scrollWheelZoom
          preferCanvas
          className="mapa-leaflet"
        >
          <AjustarTamanoMapa />
          <CapaTeselas tema={tema} />

          {marcadores.map(({ unidad, coords, est, icono }) => (
            <Marker
              key={unidad.id_material}
              position={coords}
              icon={icono}
            >
              <Popup>
                <div className="mapa-popup">
                  <div className="mapa-popup__head">
                    <span className="mapa-popup__codigo">{unidad.id_material}</span>
                    <span className="mapa-popup__estado" style={{ '--c': est.color }}>
                      {est.etiqueta}
                    </span>
                  </div>
                  <strong className="mapa-popup__nombre">{unidad.nombre}</strong>
                  <p className="mapa-popup__detalle">
                    {unidad.especialidad || 'Sin especialidad'}
                    {unidad.marca ? ` · ${unidad.marca}` : ''}
                    {unidad.anio ? ` (${unidad.anio})` : ''}
                  </p>
                  <span className="mapa-popup__coords">
                    Lat: {coords[0].toFixed(6)} · Lng: {coords[1].toFixed(6)}
                  </span>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
    </section>
  )
}

export default memo(MapaMaterialMayor)
