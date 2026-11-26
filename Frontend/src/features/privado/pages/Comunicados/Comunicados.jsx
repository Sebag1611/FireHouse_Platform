import { useState, useEffect, useCallback, useRef } from 'react'
import { useSesion } from '../../context/SesionContext'
import {
  IconoDocumentos, IconoSubir, IconoOjo, IconoSalir,
  IconoCerrar, IconoCheck, IconoBasura, IconoAlerta,
} from '../../../../components/ui/Icono'
import '../../estilos-panel.css'
import './Comunicados.css'

const TIPOS_DOCUMENTO = ['Comunicado', 'Protocolo', 'Citación', 'Circular', 'Documento']
const MAX_MB = 10

function formatearFecha(iso) {
  if (!iso) return ''
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' })
}

function formatearTamano(bytes) {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function Comunicados() {
  const { rut, rango, tipo } = useSesion()
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

  const rangoActual = rango ? rango.toLowerCase() : ''
  const tipoActual = tipo ? tipo.toLowerCase() : ''

  // Solo Teniente, Capitán y Director/a pueden subir o eliminar documentos
  const gestiona = ['capitán', 'capitan', 'director', 'directora', 'teniente'].some(
    (rol) => rangoActual.includes(rol) || tipoActual.includes(rol)
  )

  const [documentos, setDocumentos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [errorCarga, setErrorCarga] = useState('')
  const [subiendoModal, setSubiendoModal] = useState(false)
  const [documentoAbierto, setDocumentoAbierto] = useState(null)
  const [confirmarEliminar, setConfirmarEliminar] = useState(null)
  const [eliminando, setEliminando] = useState(false)
  const [toast, setToast] = useState(null)
  const timerToastRef = useRef(null)

  const mostrarToast = useCallback((mensaje, tipoToast = 'exito') => {
    if (timerToastRef.current) clearTimeout(timerToastRef.current)
    setToast({ mensaje, tipo: tipoToast })
    timerToastRef.current = setTimeout(() => setToast(null), 3500)
  }, [])

  useEffect(() => {
    return () => {
      if (timerToastRef.current) clearTimeout(timerToastRef.current)
    }
  }, [])

  const cargarDocumentos = useCallback(async () => {
    try {
      setCargando(true)
      setErrorCarga('')
      const res = await fetch(`${API_URL}/api/Administracion/comunicados/`)
      if (!res.ok) {
        throw new Error('No se pudieron cargar los documentos.')
      }
      const data = await res.json()
      setDocumentos(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error('Error al cargar comunicados:', error)
      setErrorCarga('No se pudieron obtener los documentos desde el servidor.')
    } finally {
      setCargando(false)
    }
  }, [API_URL])

  useEffect(() => {
    cargarDocumentos()
  }, [cargarDocumentos])

  const descargar = async (doc) => {
    if (!doc.tiene_archivo) {
      setDocumentoAbierto(doc)
      return
    }
    try {
      const res = await fetch(`${API_URL}/api/Administracion/comunicados/${doc.id}/archivo/?download=1`)
      if (!res.ok) {
        mostrarToast('No se pudo descargar el archivo.', 'error')
        return
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = doc.nombre_archivo || `${doc.titulo}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Error al descargar documento:', error)
      mostrarToast('Error de conexión al descargar el documento.', 'error')
    }
  }

  const ejecutarEliminar = async () => {
    if (!confirmarEliminar) return
    try {
      setEliminando(true)
      const res = await fetch(
        `${API_URL}/api/Administracion/comunicados/eliminar/${confirmarEliminar.id}/?rut=${encodeURIComponent(rut)}`,
        { method: 'DELETE' }
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        mostrarToast(data.error || 'No se pudo eliminar el documento.', 'error')
        return
      }
      setDocumentos((prev) => prev.filter((d) => d.id !== confirmarEliminar.id))
      setConfirmarEliminar(null)
      mostrarToast('Documento eliminado correctamente.')
    } catch (error) {
      console.error('Error al eliminar documento:', error)
      mostrarToast('Error de conexión al eliminar el documento.', 'error')
    } finally {
      setEliminando(false)
    }
  }

  const onDocumentoSubido = (nuevoDoc) => {
    setDocumentos((prev) => [nuevoDoc, ...prev])
    setSubiendoModal(false)
    mostrarToast('Documento publicado correctamente.')
  }

  return (
    <>
      <div className="vista-head">
        <h1>Comunicados y documentos</h1>
        <p>Circulares, protocolos y documentación interna de la compañía.</p>
      </div>

      <div className="panel-box">
        <div className="panel-box__titulo">
          <span>Documentos publicados</span>
          {gestiona && (
            <button className="btn-mini btn-mini--primario" onClick={() => setSubiendoModal(true)}>
              <IconoSubir width={14} /> Subir documento
            </button>
          )}
        </div>

        {errorCarga && (
          <p style={{ color: 'var(--rojo-claro)', marginBottom: 14 }}>{errorCarga}</p>
        )}

        <div className="tabla-scroll">
          <table className="tabla">
            <thead>
              <tr>
                <th>Título</th>
                <th>Tipo</th>
                <th>Publicado por</th>
                <th>Fecha</th>
                <th style={{ textAlign: 'right' }}>Acción</th>
              </tr>
            </thead>
            <tbody>
              {cargando ? (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: 24 }}>
                    Cargando comunicados y documentos...
                  </td>
                </tr>
              ) : documentos.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: 24, color: 'var(--gris-tenue)' }}>
                    No hay comunicados ni documentos publicados aún.
                  </td>
                </tr>
              ) : (
                documentos.map((c) => (
                  <tr key={c.id}>
                    <td className="tabla__nombre">
                      <div className="comunicados-subtitulo-cell">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                          <IconoDocumentos width={16} /> {c.titulo}
                        </span>
                        {c.nombre_archivo && (
                          <span className="comunicados-meta">
                            {c.nombre_archivo}
                            {c.tamano_bytes ? ` · ${formatearTamano(c.tamano_bytes)}` : ''}
                          </span>
                        )}
                      </div>
                    </td>
                    <td><span className="comunicados-tipo">{c.tipo}</span></td>
                    <td>{c.autor}</td>
                    <td>{formatearFecha(c.fecha)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div className="comunicados-acciones-cell">
                        <button
                          className="btn-mini btn-mini--primario"
                          onClick={() => setDocumentoAbierto(c)}
                          title="Leer documento"
                        >
                          <IconoOjo width={14} /> Leer
                        </button>
                        {c.tiene_archivo && (
                          <button
                            className="btn-mini"
                            onClick={() => descargar(c)}
                            title="Descargar archivo"
                          >
                            <IconoSalir width={14} style={{ transform: 'rotate(90deg)' }} /> Descargar
                          </button>
                        )}
                        {gestiona && (
                          <button
                            className="btn-mini btn-mini--peligro"
                            onClick={() => setConfirmarEliminar(c)}
                            title="Eliminar documento"
                          >
                            <IconoBasura width={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {gestiona ? (
        <div className="nota-info">
          <IconoSubir width={18} /> Tu rango (Teniente, Capitán o Director/a) puede subir, leer, descargar y eliminar documentos.
        </div>
      ) : (
        <div className="nota-info">
          <IconoOjo width={18} /> Puedes consultar, leer y descargar los comunicados publicados; solo Tenientes, Capitán o Director/a pueden subir documentos.
        </div>
      )}

      {subiendoModal && (
        <ModalSubirDocumento
          apiUrl={API_URL}
          rutCreador={rut}
          onGuardado={onDocumentoSubido}
          onCerrar={() => setSubiendoModal(false)}
        />
      )}

      {documentoAbierto && (
        <ModalLeerDocumento
          apiUrl={API_URL}
          documento={documentoAbierto}
          onDescargar={() => descargar(documentoAbierto)}
          onCerrar={() => setDocumentoAbierto(null)}
        />
      )}

      {confirmarEliminar && (
        <div className="doc-modal-fondo" onClick={() => !eliminando && setConfirmarEliminar(null)}>
          <div className="doc-modal doc-modal--confirm" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="doc-confirm__icono">
              <IconoBasura width={26} />
            </div>
            <h3>¿Eliminar documento?</h3>
            <div className="doc-confirm__chip">
              <strong>{confirmarEliminar.titulo}</strong>
            </div>
            <p className="doc-confirm__desc">
              Esta acción eliminará el comunicado y su archivo adjunto de forma permanente.
            </p>
            <div className="doc-confirm__acciones">
              <button
                type="button"
                className="btn btn-fantasma"
                onClick={() => setConfirmarEliminar(null)}
                disabled={eliminando}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-peligro"
                onClick={ejecutarEliminar}
                disabled={eliminando}
              >
                {eliminando ? 'Eliminando...' : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`doc-toast ${toast.tipo === 'error' ? 'doc-toast--error' : ''}`} role="status">
          <span style={{ color: toast.tipo === 'error' ? 'var(--rojo-claro)' : 'var(--disponible)', display: 'grid' }}>
            {toast.tipo === 'error' ? <IconoAlerta width={20} /> : <IconoCheck width={20} />}
          </span>
          <span style={{ flex: 1 }}>{toast.mensaje}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Cerrar">
            <IconoCerrar width={15} />
          </button>
        </div>
      )}
    </>
  )
}

function ModalSubirDocumento({ apiUrl, rutCreador, onGuardado, onCerrar }) {
  const [titulo, setTitulo] = useState('')
  const [tipo, setTipo] = useState('Comunicado')
  const [descripcion, setDescripcion] = useState('')
  const [archivo, setArchivo] = useState(null)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  const elegirArchivo = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    if (f.size > MAX_MB * 1024 * 1024) {
      setError(`El archivo supera el límite de ${MAX_MB} MB.`)
      return
    }
    setArchivo(f)
    if (!titulo.trim()) {
      const sinExt = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')
      setTitulo(sinExt)
    }
    setError('')
  }

  const guardar = async (e) => {
    e.preventDefault()
    if (!titulo.trim()) {
      setError('Ingresa un título para el documento.')
      return
    }
    if (!archivo && !descripcion.trim()) {
      setError('Adjunta un archivo (PDF, imagen, etc.) o escribe el contenido del comunicado.')
      return
    }

    try {
      setEnviando(true)
      setError('')

      const formData = new FormData()
      formData.append('titulo', titulo.trim())
      formData.append('tipo', tipo)
      formData.append('descripcion', descripcion.trim())
      formData.append('rut_creador', rutCreador)
      if (archivo) {
        formData.append('archivo', archivo)
      }

      const res = await fetch(`${apiUrl}/api/Administracion/comunicados/crear/`, {
        method: 'POST',
        body: formData,
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'No se pudo subir el documento.')
        return
      }

      onGuardado(data.data)
    } catch (err) {
      console.error('Error al subir documento:', err)
      setError('Error de conexión al publicar el documento.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="doc-modal-fondo" onClick={() => !enviando && onCerrar()}>
      <form className="doc-modal" onClick={(e) => e.stopPropagation()} onSubmit={guardar} role="dialog" aria-modal="true">
        <div className="doc-modal__head">
          <h2><IconoSubir width={20} /> Subir documento o comunicado</h2>
          <button type="button" className="doc-modal__cerrar" onClick={onCerrar} disabled={enviando} aria-label="Cerrar">
            <IconoCerrar width={20} />
          </button>
        </div>

        <div className="doc-modal__body">
          <label className="campo-form">
            Título *
            <input
              value={titulo}
              onChange={(e) => { setTitulo(e.target.value); setError('') }}
              placeholder="Ej: Protocolo de respuesta HazMat 2026"
              maxLength={150}
            />
          </label>

          <label className="campo-form">
            Tipo *
            <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
              {TIPOS_DOCUMENTO.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </label>

          <label className="campo-form">
            Contenido o resumen
            <input
              type="text"
              value={descripcion}
              onChange={(e) => { setDescripcion(e.target.value); setError('') }}
              placeholder="Escribe el detalle del comunicado o una breve descripción del documento..."
            />
          </label>

          <label className="doc-dropzone">
            <IconoSubir width={22} />
            <span>Adjuntar archivo (PDF, imagen, TXT, Word o Excel · máx. {MAX_MB} MB)</span>
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.doc,.docx,.xls,.xlsx"
              onChange={elegirArchivo}
            />
            {archivo && (
              <span className="doc-dropzone__archivo">
                {archivo.name} ({formatearTamano(archivo.size)})
              </span>
            )}
          </label>

          {error && <p className="doc-modal__error">{error}</p>}
        </div>

        <div className="doc-modal__acciones">
          <button type="button" className="btn btn-fantasma" onClick={onCerrar} disabled={enviando}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primario" disabled={enviando}>
            <IconoCheck width={16} /> {enviando ? 'Publicando...' : 'Publicar documento'}
          </button>
        </div>
      </form>
    </div>
  )
}

function ModalLeerDocumento({ apiUrl, documento, onDescargar, onCerrar }) {
  const [blobUrl, setBlobUrl] = useState('')
  const [textoPlano, setTextoPlano] = useState('')
  const [cargandoArchivo, setCargandoArchivo] = useState(Boolean(documento.tiene_archivo))
  const [errorArchivo, setErrorArchivo] = useState('')

  useEffect(() => {
    if (!documento.tiene_archivo) return
    let urlActiva = ''
    let cancelado = false

    const cargarArchivo = async () => {
      try {
        setCargandoArchivo(true)
        setErrorArchivo('')
        const res = await fetch(`${apiUrl}/api/Administracion/comunicados/${documento.id}/archivo/`)
        if (!res.ok) {
          throw new Error('No se pudo cargar el archivo.')
        }
        const blob = await res.blob()
        if (cancelado) return

        const mime = (documento.tipo_mime || blob.type || '').toLowerCase()
        if (mime.startsWith('text/')) {
          const txt = await blob.text()
          if (!cancelado) setTextoPlano(txt)
        } else {
          urlActiva = URL.createObjectURL(blob)
          setBlobUrl(urlActiva)
        }
      } catch (err) {
        console.error('Error al cargar visor de documento:', err)
        if (!cancelado) setErrorArchivo('No se pudo previsualizar el archivo en el visor.')
      } finally {
        if (!cancelado) setCargandoArchivo(false)
      }
    }

    cargarArchivo()

    return () => {
      cancelado = true
      if (urlActiva) URL.revokeObjectURL(urlActiva)
    }
  }, [apiUrl, documento])

  const mime = (documento.tipo_mime || '').toLowerCase()
  const esPdf = mime.includes('pdf') || (documento.nombre_archivo || '').toLowerCase().endsWith('.pdf')
  const esImagen = mime.startsWith('image/')
  const esTexto = mime.startsWith('text/') || (documento.nombre_archivo || '').toLowerCase().endsWith('.txt')

  return (
    <div className="doc-modal-fondo" onClick={onCerrar}>
      <div className="doc-modal doc-modal--lector" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="doc-modal__head">
          <div>
            <h2><IconoDocumentos width={20} /> {documento.titulo}</h2>
            <span className="doc-modal__sub">
              {documento.tipo} · Publicado por {documento.autor} · {formatearFecha(documento.fecha)}
            </span>
          </div>
          <button type="button" className="doc-modal__cerrar" onClick={onCerrar} aria-label="Cerrar">
            <IconoCerrar width={20} />
          </button>
        </div>

        <div className="doc-modal__body doc-modal__body--lector">
          {documento.descripcion && (
            <div className="doc-visor__descripcion">{documento.descripcion}</div>
          )}

          {documento.tiene_archivo && (
            <div className="doc-visor__contenedor">
              {cargandoArchivo ? (
                <div className="doc-visor__estado">Cargando vista previa del documento...</div>
              ) : errorArchivo ? (
                <div className="doc-visor__estado">
                  <p>{errorArchivo}</p>
                  <button type="button" className="btn btn-primario" onClick={onDescargar}>
                    Descargar {documento.nombre_archivo}
                  </button>
                </div>
              ) : esTexto ? (
                <pre className="doc-visor__texto">{textoPlano}</pre>
              ) : esPdf && blobUrl ? (
                <iframe
                  src={blobUrl}
                  title={documento.titulo}
                  className="doc-visor__iframe"
                />
              ) : esImagen && blobUrl ? (
                <img src={blobUrl} alt={documento.titulo} className="doc-visor__img" />
              ) : (
                <div className="doc-visor__estado">
                  <p>
                    Vista previa no disponible para este formato ({documento.nombre_archivo}).
                    Puedes descargarlo para abrirlo en tu equipo.
                  </p>
                  <button type="button" className="btn btn-primario" onClick={onDescargar}>
                    Descargar archivo
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="doc-modal__acciones">
          {documento.tiene_archivo && (
            <button type="button" className="btn btn-primario" onClick={onDescargar}>
              <IconoSalir width={15} style={{ transform: 'rotate(90deg)' }} /> Descargar
            </button>
          )}
          <button type="button" className="btn btn-fantasma" onClick={onCerrar}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  )
}
