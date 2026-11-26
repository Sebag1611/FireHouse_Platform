import base64
import mimetypes

from django.http import HttpResponse
from django.views.decorators.clickjacking import xframe_options_exempt
from rest_framework import status
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from Administracion.models import Comunicado
from Administracion.views_guardias import (
    _obtener_bombero,
    _puede_gestionar_guardias,
    _resolver_rut_solicitante,
)

MAX_ARCHIVO_BYTES = 10 * 1024 * 1024  # 10 MB

EXTENSIONES_PERMITIDAS = {
    ".pdf", ".png", ".jpg", ".jpeg", ".webp", ".txt", ".doc", ".docx", ".xls", ".xlsx"
}


def _serializar_comunicado(c):
    persona = c.creado_por.rut if c.creado_por else None
    autor_nombre = f"{persona.nombres} {persona.apellidos}".strip() if persona else "Oficialidad"
    autor_rango = c.creado_por.rango if c.creado_por else ""

    return {
        "id": c.id_comunicado,
        "titulo": c.titulo,
        "tipo": c.tipo or "Comunicado",
        "descripcion": c.descripcion or "",
        "nombre_archivo": c.nombre_archivo or "",
        "tipo_mime": c.tipo_mime or "",
        "tamano_bytes": c.tamano_bytes or 0,
        "tiene_archivo": bool(c.archivo_contenido),
        "fecha": c.fecha_publicacion.isoformat() if c.fecha_publicacion else "",
        "autor": f"{autor_rango} · {autor_nombre}".strip(" ·") if autor_rango else autor_nombre,
        "autor_nombre": autor_nombre,
        "autor_rango": autor_rango,
        "rut_autor": persona.rut if persona else "",
    }


@api_view(["GET"])
def listar_comunicados(request):
    try:
        comunicados = (
            Comunicado.objects.select_related("creado_por__rut")
            .defer("archivo_contenido")
            .all()
            .order_by("-fecha_publicacion", "-id_comunicado")
        )
        return Response([_serializar_comunicado(c) for c in comunicados], status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["POST"])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def crear_comunicado(request):
    rut_creador = _resolver_rut_solicitante(request, "rut_creador")
    bombero = _obtener_bombero(rut_creador)

    if not _puede_gestionar_guardias(bombero):
        return Response(
            {"error": "Solo Tenientes, Capitán o Director/a pueden subir documentos o comunicados."},
            status=status.HTTP_403_FORBIDDEN,
        )

    titulo = str(request.data.get("titulo") or "").strip()
    tipo = str(request.data.get("tipo") or "Comunicado").strip()
    descripcion = str(request.data.get("descripcion") or "").strip()

    if not titulo:
        return Response(
            {"error": "El título del documento es obligatorio."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    archivo_obj = request.FILES.get("archivo") if hasattr(request, "FILES") else None
    nombre_archivo = ""
    tipo_mime = ""
    tamano_bytes = 0
    archivo_contenido = None

    if archivo_obj:
        nombre_archivo = str(archivo_obj.name or "documento").strip()
        dot_idx = nombre_archivo.rfind(".")
        ext = nombre_archivo[dot_idx:].lower() if dot_idx != -1 else ""
        if ext and ext not in EXTENSIONES_PERMITIDAS:
            return Response(
                {"error": "Formato no permitido. Sube archivos PDF, imagen (JPG/PNG/WEBP), TXT o Office."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        raw = archivo_obj.read()
        if len(raw) > MAX_ARCHIVO_BYTES:
            return Response(
                {"error": "El archivo supera el límite máximo permitido de 10 MB."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        tamano_bytes = len(raw)
        tipo_mime = (
            getattr(archivo_obj, "content_type", None)
            or mimetypes.guess_type(nombre_archivo)[0]
            or "application/octet-stream"
        )
        archivo_contenido = base64.b64encode(raw).decode("ascii")
    elif request.data.get("archivo_base64"):
        raw_b64 = str(request.data.get("archivo_base64")).strip()
        if "," in raw_b64 and raw_b64.startswith("data:"):
            header, raw_b64 = raw_b64.split(",", 1)
            if ";" in header:
                tipo_mime = header[5:].split(";", 1)[0]
        try:
            raw = base64.b64decode(raw_b64, validate=True)
        except Exception:
            return Response({"error": "El archivo adjunto no es válido."}, status=status.HTTP_400_BAD_REQUEST)

        if len(raw) > MAX_ARCHIVO_BYTES:
            return Response(
                {"error": "El archivo supera el límite máximo permitido de 10 MB."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        nombre_archivo = str(request.data.get("nombre_archivo") or "documento.pdf").strip()
        tipo_mime = tipo_mime or str(request.data.get("tipo_mime") or "application/pdf")
        tamano_bytes = len(raw)
        archivo_contenido = base64.b64encode(raw).decode("ascii")

    if not archivo_contenido and not descripcion:
        return Response(
            {"error": "Debes adjuntar un archivo o ingresar el contenido del comunicado."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        comunicado = Comunicado.objects.create(
            titulo=titulo,
            tipo=tipo,
            descripcion=descripcion or None,
            nombre_archivo=nombre_archivo or None,
            tipo_mime=tipo_mime or None,
            tamano_bytes=tamano_bytes,
            archivo_contenido=archivo_contenido,
            creado_por=bombero,
        )
        return Response(
            {
                "mensaje": "Documento publicado correctamente.",
                "data": _serializar_comunicado(comunicado),
            },
            status=status.HTTP_201_CREATED,
        )
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@xframe_options_exempt
@api_view(["GET"])
def ver_archivo_comunicado(request, id_comunicado):
    comunicado = Comunicado.objects.filter(id_comunicado=id_comunicado).first()
    if not comunicado or not comunicado.archivo_contenido:
        return Response({"error": "Archivo no encontrado."}, status=status.HTTP_404_NOT_FOUND)

    try:
        raw = base64.b64decode(comunicado.archivo_contenido)
    except Exception:
        return Response({"error": "No se pudo decodificar el archivo."}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    descargar = request.query_params.get("download") in ("1", "true", "si")
    disposicion = "attachment" if descargar else "inline"
    nombre = (comunicado.nombre_archivo or f"documento_{comunicado.id_comunicado}").replace('"', "")
    content_type = comunicado.tipo_mime or "application/octet-stream"

    resp = HttpResponse(raw, content_type=content_type)
    resp["Content-Disposition"] = f'{disposicion}; filename="{nombre}"'
    return resp


@api_view(["DELETE"])
def eliminar_comunicado(request, id_comunicado):
    rut_solicitante = _resolver_rut_solicitante(request, "rut_solicitante")
    bombero = _obtener_bombero(rut_solicitante)

    if not _puede_gestionar_guardias(bombero):
        return Response(
            {"error": "No tienes permisos para eliminar documentos o comunicados."},
            status=status.HTTP_403_FORBIDDEN,
        )

    comunicado = Comunicado.objects.filter(id_comunicado=id_comunicado).first()
    if not comunicado:
        return Response({"error": "Documento no encontrado."}, status=status.HTTP_404_NOT_FOUND)

    comunicado.delete()
    return Response({"mensaje": "Documento eliminado correctamente."}, status=status.HTTP_200_OK)
