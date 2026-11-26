import { useState } from 'react'
import { IconoCerrar, IconoCheck, IconoSubir, IconoBasura } from '../../../../components/ui/Icono'

const MAX_MB = 8
const MAX_DIMENSION = 1280

function leerImagenComoDataUrl(archivo) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'))
    reader.onload = () => {
      const dataUrl = reader.result
      const img = new Image()
      img.onerror = () => resolve(dataUrl)
      img.onload = () => {
        const { width, height } = img
        if (width <= MAX_DIMENSION && height <= MAX_DIMENSION && archivo.size <= 600 * 1024) {
          resolve(dataUrl)
          return
        }
        const escala = Math.min(1, MAX_DIMENSION / Math.max(width, height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(width * escala)
        canvas.height = Math.round(height * escala)
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(dataUrl)
          return
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        const tipoSalida = archivo.type === 'image/png' ? 'image/png' : 'image/jpeg'
        resolve(canvas.toDataURL(tipoSalida, 0.85))
      }
      img.src = dataUrl
    }
    reader.readAsDataURL(archivo)
  })
}

export default function FormNoticia({ noticia, onGuardar, onCerrar }) {
  const esEdicion = Boolean(noticia)

  const [form, setForm] = useState({
    titulo: noticia?.titulo ?? '',
    cuerpo: noticia?.cuerpo ?? '',
    categoria: noticia?.categoria ?? 'Público',
    foto: noticia?.foto ?? '',
  })
  const [nombreArchivo, setNombreArchivo] = useState('')
  const [procesandoFoto, setProcesandoFoto] = useState(false)
  const [error, setError] = useState('')

  const cambiar = (campo, valor) => {
    setForm((prev) => ({ ...prev, [campo]: valor }))
    setError('')
  }

  const seleccionarFoto = async (e) => {
    const archivo = e.target.files?.[0]
    if (!archivo) return

    if (!archivo.type.startsWith('image/')) {
      setError('Selecciona un archivo de imagen válido (JPG, PNG, WEBP, etc.).')
      return
    }
    if (archivo.size > MAX_MB * 1024 * 1024) {
      setError(`La imagen supera el máximo permitido de ${MAX_MB} MB.`)
      return
    }

    try {
      setProcesandoFoto(true)
      setError('')
      const dataUrl = await leerImagenComoDataUrl(archivo)
      setForm((prev) => ({ ...prev, foto: dataUrl }))
      setNombreArchivo(archivo.name)
    } catch (err) {
      console.error(err)
      setError('No se pudo procesar la imagen seleccionada.')
    } finally {
      setProcesandoFoto(false)
    }
  }

  const quitarFoto = () => {
    setForm((prev) => ({ ...prev, foto: '' }))
    setNombreArchivo('')
  }

  const guardar = () => {
    if (!form.titulo.trim() || !form.cuerpo.trim()) {
      setError('Completa el título y el contenido de la noticia.')
      return
    }
    onGuardar({
      ...(esEdicion ? { id: noticia.id } : {}),
      titulo: form.titulo.trim(),
      cuerpo: form.cuerpo.trim(),
      categoria: form.categoria,
      foto: form.foto ? form.foto : null,
    })
  }

  return (
    <div className="modal-fondo" onClick={onCerrar}>
      <div className="form-noticia" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="form-noticia__head">
          <h2>{esEdicion ? 'Editar noticia' : 'Publicar noticia'}</h2>
          <button className="form-noticia__cerrar" onClick={onCerrar} aria-label="Cerrar">
            <IconoCerrar width={20} />
          </button>
        </div>

        <div className="form-noticia__body">
          <label className="campo-form">
            Título *
            <input
              value={form.titulo}
              onChange={(e) => cambiar('titulo', e.target.value)}
              placeholder="Título de la noticia"
              maxLength={150}
            />
          </label>

          <label className="campo-form">
            Visibilidad / Categoría *
            <select
              value={form.categoria}
              onChange={(e) => cambiar('categoria', e.target.value)}
            >
              <option value="Público">Público (visible en Inicio para todos)</option>
              <option value="Internas">Internas (solo personal del panel)</option>
            </select>
            <span className="campo-form__ayuda">
              Las noticias en &ldquo;Público&rdquo; se muestran en la página de Inicio y en el portal público para todos.
            </span>
          </label>

          <label className="campo-form">
            Contenido *
            <textarea
              rows={5}
              value={form.cuerpo}
              onChange={(e) => cambiar('cuerpo', e.target.value)}
              placeholder="Escribe el contenido de la noticia..."
              maxLength={300}
            />
          </label>

          <div className="campo-form">
            <span>Foto (opcional)</span>
            {form.foto ? (
              <div className="noticia-preview">
                <img src={form.foto} alt="Vista previa de la noticia" />
                <div className="noticia-preview__acciones">
                  <label className="btn-mini" style={{ cursor: 'pointer' }}>
                    <IconoSubir width={13} /> Cambiar foto
                    <input
                      type="file"
                      accept="image/*"
                      onChange={seleccionarFoto}
                      style={{ display: 'none' }}
                    />
                  </label>
                  <button type="button" className="btn-mini btn-mini--peligro" onClick={quitarFoto}>
                    <IconoBasura width={13} /> Quitar foto
                  </button>
                </div>
                {nombreArchivo && <span className="campo-form__ayuda">{nombreArchivo}</span>}
              </div>
            ) : (
              <label className="noticia-dropzone">
                <IconoSubir width={20} />
                <span>{procesandoFoto ? 'Procesando imagen...' : 'Seleccionar foto desde tu dispositivo (JPG, PNG, WEBP)'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={seleccionarFoto}
                  disabled={procesandoFoto}
                />
              </label>
            )}
            <span className="campo-form__ayuda">
              La noticia puede publicarse sin foto. Máximo {MAX_MB} MB.
            </span>
          </div>

          {error && <p className="form-noticia__error">{error}</p>}
        </div>

        <div className="form-noticia__acciones">
          <button type="button" className="btn btn-fantasma" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn btn-primario" onClick={guardar} disabled={procesandoFoto}>
            <IconoCheck width={16} /> {esEdicion ? 'Guardar cambios' : 'Publicar'}
          </button>
        </div>
      </div>
    </div>
  )
}
