from datetime import datetime, time, timedelta, timezone as dt_timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.db import transaction
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from Administracion.models import (
    Bombero,
    Encuesta_Guardia,
    Guardia,
    Inscripcion_Guardia,
    Instruccion_Guardia,
    Persona,
)
from Administracion.jwt_utils import decodificar_token, obtener_token_de_request


def _zona_chile():
    try:
        return ZoneInfo("America/Santiago")
    except ZoneInfoNotFoundError:
        return dt_timezone(timedelta(hours=-3))


def _ahora_chile():
    return datetime.now(_zona_chile())


def _formatear_rut_seguro(rut):
    if not rut:
        return ""
    limpio = str(rut).strip().replace(".", "").replace("-", "").upper()
    if len(limpio) < 2:
        return str(rut).strip()
    return f"{limpio[:-1]}-{limpio[-1]}"


def _resolver_rut_solicitante(request, *claves_extra):
    if getattr(request, "user", None) is not None and getattr(request.user, "rut", None):
        return request.user.rut

    token = obtener_token_de_request(request)
    if token:
        try:
            payload = decodificar_token(token)
            if payload.get("rut"):
                return payload.get("rut")
        except Exception:
            pass

    if hasattr(request, "data") and isinstance(request.data, dict):
        for clave in (*claves_extra, "rut_solicitante", "rut_creador", "rut_bombero", "rut"):
            val = request.data.get(clave)
            if val:
                return val

    if hasattr(request, "query_params"):
        for clave in (*claves_extra, "rut_solicitante", "rut"):
            val = request.query_params.get(clave)
            if val:
                return val

    return None


def _obtener_bombero(rut_raw):
    if not rut_raw:
        return None
    rut_fmt = _formatear_rut_seguro(rut_raw)
    return (
        Bombero.objects.select_related("rut").filter(rut__rut=rut_fmt).first()
        or Bombero.objects.select_related("rut").filter(rut__rut=str(rut_raw).strip()).first()
    )


def _puede_gestionar_guardias(bombero):
    if not bombero:
        return False
    rango = (bombero.rango or "").lower().strip()
    return any(r in rango for r in ["director", "directora", "capitan", "capitán", "teniente"])


def _es_teniente(bombero):
    if not bombero:
        return False
    return "teniente" in (bombero.rango or "").lower()


def _parsear_fecha(valor):
    if not valor:
        return None
    try:
        return datetime.strptime(str(valor).strip()[:10], "%Y-%m-%d").date()
    except ValueError:
        return None


def _parsear_hora(valor):
    if not valor:
        return None
    txt = str(valor).strip()
    for fmt in ("%H:%M", "%H:%M:%S"):
        try:
            return datetime.strptime(txt, fmt).time()
        except ValueError:
            continue
    return None


def _ahora_local_naive():
    return _ahora_chile().replace(tzinfo=None)


def _rango_bloque_dt(fecha, hora_inicio, hora_fin):
    inicio = datetime.combine(fecha, hora_inicio)
    if hora_fin > hora_inicio:
        fin = datetime.combine(fecha, hora_fin)
    else:
        fin = datetime.combine(fecha + timedelta(days=1), hora_fin)
    return inicio, fin


def _bloques_se_superponen(b1_fecha, b1_inicio, b1_fin, b2_fecha, b2_inicio, b2_fin):
    i1, f1 = _rango_bloque_dt(b1_fecha, b1_inicio, b1_fin)
    i2, f2 = _rango_bloque_dt(b2_fecha, b2_inicio, b2_fin)
    return i1 < f2 and i2 < f1


def _planilla_vencida(encuesta, ahora=None):
    ahora_ref = ahora or _ahora_chile()
    hoy = ahora_ref.date() if isinstance(ahora_ref, datetime) else ahora_ref
    return hoy > encuesta.fecha_fin


def _bloque_vencido(guardia, ahora=None):
    ahora_dt = (ahora or _ahora_chile()).replace(tzinfo=None)
    if _planilla_vencida(guardia.encuesta, ahora_dt):
        return True
    _, fin_dt = _rango_bloque_dt(guardia.fecha, guardia.hora_inicio, guardia.hora_fin)
    return ahora_dt >= fin_dt


def _serializar_anotado(bombero):
    persona = bombero.rut
    return {
        "rut": persona.rut,
        "nombre": f"{persona.nombres} {persona.apellidos}".strip(),
        "rango": bombero.rango or "Bombero",
    }


def _serializar_planillas(encuestas):
    encuestas = list(encuestas)
    if not encuestas:
        return []

    encuesta_ids = [e.id_encuesta for e in encuestas]

    guardias = list(
        Guardia.objects.filter(encuesta_id__in=encuesta_ids)
        .select_related("oficial_a_cargo__rut", "maquinista__rut")
        .order_by("fecha", "hora_inicio", "numero", "id_guardia")
    )
    guardia_ids = [g.id_guardia for g in guardias]

    inscripciones = list(
        Inscripcion_Guardia.objects.filter(guardia_id__in=guardia_ids)
        .select_related("bombero__rut")
        .order_by("fecha_inscripcion", "id_inscripcion")
    )

    instrucciones = list(
        Instruccion_Guardia.objects.filter(encuesta_id__in=encuesta_ids)
        .order_by("id_instruccion")
    )

    guardias_por_encuesta = {}
    for g in guardias:
        guardias_por_encuesta.setdefault(g.encuesta_id, []).append(g)

    inscripciones_por_guardia = {}
    for ins in inscripciones:
        inscripciones_por_guardia.setdefault(ins.guardia_id, []).append(ins)

    instrucciones_por_encuesta = {}
    for inst in instrucciones:
        instrucciones_por_encuesta.setdefault(inst.encuesta_id, []).append(inst)

    ahora_dt = _ahora_local_naive()
    resultado = []
    for enc in encuestas:
        g_list = guardias_por_encuesta.get(enc.id_encuesta, [])
        inst_list = instrucciones_por_encuesta.get(enc.id_encuesta, [])
        planilla_vencida = _planilla_vencida(enc, ahora_dt)
        planilla_bloqueada = enc.estado == "CERRADA" or planilla_vencida

        es_nocturno = any(g.tipo == "NOCHE" for g in g_list) or (
            not g_list and "nocturn" in (enc.titulo or "").lower()
        )
        tipo_planilla = "nocturno" if es_nocturno else "diurno"

        encargado_bombero = next(
            (g.oficial_a_cargo for g in g_list if _es_teniente(g.oficial_a_cargo)),
            enc.creado_por if _es_teniente(enc.creado_por) else None,
        )
        encargado_info = _serializar_anotado(encargado_bombero) if encargado_bombero else None
        creador_info = _serializar_anotado(enc.creado_por) if enc.creado_por else None

        bloques_data = []
        for g in g_list:
            anotados_list = [
                _serializar_anotado(ins.bombero)
                for ins in inscripciones_por_guardia.get(g.id_guardia, [])
            ]
            _, fin_dt = _rango_bloque_dt(g.fecha, g.hora_inicio, g.hora_fin)
            bloque_vencido = planilla_vencida or (ahora_dt >= fin_dt)
            bloque_bloqueado = planilla_bloqueada or g.estado == "CERRADA" or bloque_vencido
            bloques_data.append({
                "id": g.id_guardia,
                "fecha": g.fecha.isoformat(),
                "tipo": g.tipo,
                "numero": g.numero,
                "hora_inicio": g.hora_inicio.strftime("%H:%M"),
                "hora_fin": g.hora_fin.strftime("%H:%M"),
                "horario": f"{g.hora_inicio.strftime('%H:%M')} a {g.hora_fin.strftime('%H:%M')}",
                "cupos": g.cupos,
                "estado": g.estado,
                "vencido": bloque_vencido,
                "bloqueado": bloque_bloqueado,
                "oficial_a_cargo_rut": g.oficial_a_cargo.rut.rut if g.oficial_a_cargo else None,
                "anotados": anotados_list,
            })

        resultado.append({
            "id": enc.id_encuesta,
            "titulo": enc.titulo,
            "descripcion": enc.descripcion or "",
            "fecha_inicio": enc.fecha_inicio.isoformat(),
            "fecha_fin": enc.fecha_fin.isoformat(),
            "estado": enc.estado,
            "vencida": planilla_vencida,
            "bloqueada": planilla_bloqueada,
            "fecha_creacion": enc.fecha_creacion.isoformat() if enc.fecha_creacion else "",
            "tipo": tipo_planilla,
            "creado_por": creador_info,
            "encargado": encargado_info,
            "encargado_rut": encargado_info["rut"] if encargado_info else "",
            "tareas": [
                {"id": inst.id_instruccion, "texto": inst.descripcion}
                for inst in inst_list
            ],
            "bloques": bloques_data,
        })

    return resultado


def _guardia_en_curso(guardia, hoy, ayer, hora_actual):
    if guardia.fecha == hoy:
        if guardia.hora_inicio <= guardia.hora_fin:
            return guardia.hora_inicio <= hora_actual <= guardia.hora_fin
        return hora_actual >= guardia.hora_inicio
    if guardia.fecha == ayer and guardia.hora_fin < guardia.hora_inicio:
        return hora_actual <= guardia.hora_fin
    return False


@api_view(["GET"])
def listar_guardias(request):
    try:
        encuestas = (
            Encuesta_Guardia.objects.select_related("creado_por__rut")
            .all()
            .order_by("-fecha_inicio", "-id_encuesta")
        )
        return Response(_serializar_planillas(encuestas), status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["GET"])
def guardia_activa_inicio(request):
    try:
        ahora = _ahora_chile()
        hoy = ahora.date()
        ayer = hoy - timedelta(days=1)
        hora_actual = ahora.time()

        guardias_qs = (
            Guardia.objects.select_related(
                "encuesta",
                "encuesta__creado_por__rut",
                "oficial_a_cargo__rut",
            )
            .exclude(encuesta__estado="CERRADA")
            .filter(encuesta__fecha_fin__gte=ayer)
            .order_by("fecha", "hora_inicio", "numero")
        )
        guardias = list(guardias_qs)

        # Fallback si todas las encuestas están cerradas o vencidas pero existen registros
        if not guardias:
            guardias = list(
                Guardia.objects.select_related(
                    "encuesta",
                    "encuesta__creado_por__rut",
                    "oficial_a_cargo__rut",
                ).order_by("-fecha", "hora_inicio", "numero")
            )

        seleccionada = None
        en_servicio = False

        for g in guardias:
            if g.estado != "CERRADA" and _guardia_en_curso(g, hoy, ayer, hora_actual):
                seleccionada = g
                en_servicio = True
                break

        if not seleccionada:
            proximas = [
                g for g in guardias
                if g.fecha >= hoy and g.estado != "CERRADA" and not _planilla_vencida(g.encuesta, ahora)
            ]
            if proximas:
                seleccionada = proximas[0]

        if not seleccionada and guardias:
            seleccionada = guardias[0]

        if not seleccionada:
            ultima_encuesta = (
                Encuesta_Guardia.objects.select_related("creado_por__rut")
                .order_by("-fecha_inicio", "-id_encuesta")
                .first()
            )
            if not ultima_encuesta:
                return Response({"activo": False}, status=status.HTTP_200_OK)

            encargado_p = (
                ultima_encuesta.creado_por.rut
                if _es_teniente(ultima_encuesta.creado_por)
                else None
            )
            esta_abierta = ultima_encuesta.estado == "ABIERTA" and not _planilla_vencida(ultima_encuesta, ahora)
            return Response({
                "activo": True,
                "en_servicio": False,
                "etiqueta_estado": "PLANILLA ACTIVA" if esta_abierta else "CERRADA",
                "encuesta_id": ultima_encuesta.id_encuesta,
                "titulo": ultima_encuesta.titulo,
                "tipo": "Guardia Nocturna" if "nocturn" in ultima_encuesta.titulo.lower() else "Turno Diurno",
                "fecha": ultima_encuesta.fecha_inicio.isoformat(),
                "fecha_inicio_semana": ultima_encuesta.fecha_inicio.isoformat(),
                "fecha_fin_semana": ultima_encuesta.fecha_fin.isoformat(),
                "hora_inicio": "",
                "hora_fin": "",
                "horario": f"Del {ultima_encuesta.fecha_inicio.strftime('%d/%m/%Y')} al {ultima_encuesta.fecha_fin.strftime('%d/%m/%Y')}",
                "encargado": f"{ultima_encuesta.creado_por.rango} · {encargado_p.nombres} {encargado_p.apellidos}".strip()
                if encargado_p
                else "",
                "anotados_count": 0,
                "cupos": 0,
            }, status=status.HTTP_200_OK)

        anotados_count = Inscripcion_Guardia.objects.filter(guardia=seleccionada).count()
        encargado_b = (
            seleccionada.oficial_a_cargo
            if _es_teniente(seleccionada.oficial_a_cargo)
            else (seleccionada.encuesta.creado_por if _es_teniente(seleccionada.encuesta.creado_por) else None)
        )
        encargado_txt = ""
        if encargado_b and encargado_b.rut:
            encargado_txt = f"{encargado_b.rango} · {encargado_b.rut.nombres} {encargado_b.rut.apellidos}".strip()

        tipo_legible = "Guardia Nocturna" if seleccionada.tipo == "NOCHE" else "Turno Diurno"
        if en_servicio:
            etiqueta_estado = "EN SERVICIO"
        elif seleccionada.estado == "COMPLETA":
            etiqueta_estado = "CUPOS COMPLETOS"
        else:
            etiqueta_estado = "PRÓXIMO TURNO"

        return Response({
            "activo": True,
            "en_servicio": en_servicio,
            "etiqueta_estado": etiqueta_estado,
            "encuesta_id": seleccionada.encuesta.id_encuesta,
            "guardia_id": seleccionada.id_guardia,
            "titulo": seleccionada.encuesta.titulo or tipo_legible,
            "tipo": tipo_legible,
            "fecha": seleccionada.fecha.isoformat(),
            "fecha_inicio_semana": seleccionada.encuesta.fecha_inicio.isoformat(),
            "fecha_fin_semana": seleccionada.encuesta.fecha_fin.isoformat(),
            "hora_inicio": seleccionada.hora_inicio.strftime("%H:%M"),
            "hora_fin": seleccionada.hora_fin.strftime("%H:%M"),
            "horario": f"{seleccionada.hora_inicio.strftime('%H:%M')} — {seleccionada.hora_fin.strftime('%H:%M')} hrs",
            "encargado": encargado_txt,
            "anotados_count": anotados_count,
            "cupos": seleccionada.cupos,
        }, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["POST"])
def crear_guardia(request):
    rut_creador = _resolver_rut_solicitante(request, "rut_creador")
    bombero_creador = _obtener_bombero(rut_creador)

    if not _puede_gestionar_guardias(bombero_creador):
        return Response(
            {"error": "No tienes permisos para crear planillas de guardia."},
            status=status.HTTP_403_FORBIDDEN,
        )

    titulo = str(request.data.get("titulo") or "").strip()
    descripcion = str(request.data.get("descripcion") or "").strip()
    fecha_inicio = _parsear_fecha(request.data.get("fecha_inicio"))
    fecha_fin = _parsear_fecha(request.data.get("fecha_fin"))
    tipo_raw = str(request.data.get("tipo") or "diurno").strip().lower()
    tipo_guardia = "NOCHE" if ("noct" in tipo_raw or tipo_raw == "noche") else "DIA"

    if not titulo or not fecha_inicio or not fecha_fin:
        return Response(
            {"error": "Debes indicar título, fecha de inicio y fecha de término válidas."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if fecha_fin < fecha_inicio:
        return Response(
            {"error": "La fecha de término no puede ser anterior a la fecha de inicio."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    bloques_raw = request.data.get("bloques") or []
    if not isinstance(bloques_raw, list) or len(bloques_raw) == 0:
        return Response(
            {"error": "Debes agregar al menos un bloque de guardia."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    bloques_validados = []
    for idx, b in enumerate(bloques_raw, start=1):
        b_fecha = _parsear_fecha(b.get("fecha"))
        b_inicio = _parsear_hora(b.get("hora_inicio"))
        b_fin = _parsear_hora(b.get("hora_fin"))
        try:
            b_cupos = int(b.get("cupos", 4))
        except (TypeError, ValueError):
            b_cupos = 0

        if not b_fecha or not b_inicio or not b_fin or b_cupos < 1:
            return Response(
                {"error": f"El bloque #{idx} tiene fecha, horario o cupos inválidos."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if b_inicio == b_fin:
            return Response(
                {"error": f"El bloque #{idx} no puede tener la misma hora de inicio y término."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if b_fecha < fecha_inicio or b_fecha > fecha_fin:
            return Response(
                {"error": f"La fecha del bloque #{idx} debe estar dentro del rango de la guardia."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        for prev in bloques_validados:
            if _bloques_se_superponen(
                prev["fecha"], prev["hora_inicio"], prev["hora_fin"],
                b_fecha, b_inicio, b_fin,
            ):
                return Response(
                    {"error": f"Los bloques #{prev['numero']} y #{idx} se superponen en fecha y horario."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        bloques_validados.append({
            "fecha": b_fecha,
            "hora_inicio": b_inicio,
            "hora_fin": b_fin,
            "cupos": b_cupos,
            "numero": idx,
        })

    encargado_rut = request.data.get("encargado_rut")
    if encargado_rut:
        encargado_bombero = _obtener_bombero(encargado_rut)
        if not encargado_bombero or not _es_teniente(encargado_bombero):
            return Response(
                {"error": "El encargado de turno debe ser un Teniente válido."},
                status=status.HTTP_400_BAD_REQUEST,
            )
    else:
        encargado_bombero = bombero_creador if _es_teniente(bombero_creador) else None

    tareas_raw = request.data.get("tareas") or []
    tareas_limpias = [str(t).strip() for t in tareas_raw if str(t).strip()]

    try:
        with transaction.atomic():
            encuesta = Encuesta_Guardia.objects.create(
                titulo=titulo,
                descripcion=descripcion or None,
                fecha_inicio=fecha_inicio,
                fecha_fin=fecha_fin,
                estado="ABIERTA",
                creado_por=bombero_creador,
            )

            for b in bloques_validados:
                Guardia.objects.create(
                    encuesta=encuesta,
                    fecha=b["fecha"],
                    tipo=tipo_guardia,
                    numero=b["numero"],
                    hora_inicio=b["hora_inicio"],
                    hora_fin=b["hora_fin"],
                    cupos=b["cupos"],
                    oficial_a_cargo=encargado_bombero,
                    estado="ABIERTA",
                )

            for texto_tarea in tareas_limpias:
                Instruccion_Guardia.objects.create(
                    encuesta=encuesta,
                    descripcion=texto_tarea,
                )

        planilla = _serializar_planillas([encuesta])[0]
        return Response(
            {"mensaje": "Planilla de guardia creada correctamente.", "data": planilla},
            status=status.HTTP_201_CREATED,
        )
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["POST"])
def inscribir_guardia(request):
    id_guardia = request.data.get("id_guardia")
    rut_bombero = _resolver_rut_solicitante(request, "rut_bombero")

    if not id_guardia or not rut_bombero:
        return Response(
            {"error": "Faltan datos para registrar la inscripción en la guardia."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    bombero = _obtener_bombero(rut_bombero)
    if not bombero:
        return Response(
            {"error": "Solo los bomberos registrados pueden inscribirse en turnos de guardia."},
            status=status.HTTP_403_FORBIDDEN,
        )

    try:
        with transaction.atomic():
            guardia = (
                Guardia.objects.select_for_update()
                .select_related("encuesta")
                .get(id_guardia=id_guardia)
            )

            if guardia.encuesta.estado == "CERRADA" or guardia.estado == "CERRADA":
                return Response(
                    {"error": "Esta guardia se encuentra cerrada."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if _planilla_vencida(guardia.encuesta):
                return Response(
                    {"error": "Esta planilla superó su fecha límite y se encuentra bloqueada."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if _bloque_vencido(guardia):
                return Response(
                    {"error": "Este bloque ya finalizó y se encuentra bloqueado."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if Inscripcion_Guardia.objects.filter(guardia=guardia, bombero=bombero).exists():
                return Response(
                    {"error": "Ya estás inscrito en este bloque de guardia."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            inscripciones_existentes = (
                Inscripcion_Guardia.objects.filter(bombero=bombero)
                .exclude(guardia=guardia)
                .select_related("guardia")
            )
            for ins in inscripciones_existentes:
                otro = ins.guardia
                if _bloques_se_superponen(
                    guardia.fecha, guardia.hora_inicio, guardia.hora_fin,
                    otro.fecha, otro.hora_inicio, otro.hora_fin,
                ):
                    return Response(
                        {"error": "Ya estás inscrito en otro bloque que se superpone con este horario."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

            inscritos_actuales = Inscripcion_Guardia.objects.filter(guardia=guardia).count()
            if inscritos_actuales >= guardia.cupos:
                if guardia.estado != "COMPLETA":
                    guardia.estado = "COMPLETA"
                    guardia.save(update_fields=["estado"])
                return Response(
                    {"error": "No quedan cupos disponibles en este bloque."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            Inscripcion_Guardia.objects.create(guardia=guardia, bombero=bombero)

            nuevo_total = inscritos_actuales + 1
            if nuevo_total >= guardia.cupos:
                guardia.estado = "COMPLETA"
                guardia.save(update_fields=["estado"])

            inscripciones = (
                Inscripcion_Guardia.objects.filter(guardia=guardia)
                .select_related("bombero__rut")
                .order_by("fecha_inscripcion", "id_inscripcion")
            )
            anotados = [_serializar_anotado(ins.bombero) for ins in inscripciones]

        return Response(
            {
                "mensaje": "Inscripción a guardia registrada con éxito.",
                "id_guardia": guardia.id_guardia,
                "estado": guardia.estado,
                "anotados": anotados,
            },
            status=status.HTTP_201_CREATED,
        )
    except Guardia.DoesNotExist:
        return Response({"error": "Bloque de guardia no encontrado."}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["DELETE", "POST"])
def desinscribir_guardia(request):
    id_guardia = request.data.get("id_guardia")
    rut_bombero = _resolver_rut_solicitante(request, "rut_bombero")

    if not id_guardia or not rut_bombero:
        return Response(
            {"error": "Faltan datos para anular la inscripción."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    bombero = _obtener_bombero(rut_bombero)
    if not bombero:
        return Response(
            {"error": "Bombero no encontrado."},
            status=status.HTTP_404_NOT_FOUND,
        )

    try:
        with transaction.atomic():
            guardia = (
                Guardia.objects.select_for_update()
                .select_related("encuesta")
                .get(id_guardia=id_guardia)
            )

            if guardia.encuesta.estado == "CERRADA" or guardia.estado == "CERRADA":
                return Response(
                    {"error": "La guardia ya está cerrada."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if _planilla_vencida(guardia.encuesta):
                return Response(
                    {"error": "Esta planilla superó su fecha límite y se encuentra bloqueada."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            inscripcion = Inscripcion_Guardia.objects.filter(
                guardia=guardia, bombero=bombero
            ).first()
            if not inscripcion:
                return Response(
                    {"error": "No estás inscrito en este bloque."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            if _bloque_vencido(guardia):
                return Response(
                    {"error": "Este bloque ya finalizó y no se puede anular la inscripción."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            inscripcion.delete()

            restantes = Inscripcion_Guardia.objects.filter(guardia=guardia).count()
            if guardia.estado == "COMPLETA" and restantes < guardia.cupos:
                guardia.estado = "ABIERTA"
                guardia.save(update_fields=["estado"])

            inscripciones = (
                Inscripcion_Guardia.objects.filter(guardia=guardia)
                .select_related("bombero__rut")
                .order_by("fecha_inscripcion", "id_inscripcion")
            )
            anotados = [_serializar_anotado(ins.bombero) for ins in inscripciones]

        return Response(
            {
                "mensaje": "Inscripción anulada correctamente.",
                "id_guardia": guardia.id_guardia,
                "estado": guardia.estado,
                "anotados": anotados,
            },
            status=status.HTTP_200_OK,
        )
    except Guardia.DoesNotExist:
        return Response({"error": "Bloque de guardia no encontrado."}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["PUT"])
def editar_bloque_guardia(request, id_guardia):
    rut_solicitante = _resolver_rut_solicitante(request, "rut_solicitante")
    bombero = _obtener_bombero(rut_solicitante)
    if not _puede_gestionar_guardias(bombero):
        return Response(
            {"error": "No tienes permisos para editar bloques de guardia."},
            status=status.HTTP_403_FORBIDDEN,
        )

    try:
        with transaction.atomic():
            guardia = (
                Guardia.objects.select_for_update()
                .select_related("encuesta")
                .get(id_guardia=id_guardia)
            )
            if guardia.encuesta.estado == "CERRADA" or _planilla_vencida(guardia.encuesta):
                return Response(
                    {"error": "Esta planilla superó su fecha límite y se encuentra bloqueada."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            inscritos_count = Inscripcion_Guardia.objects.filter(guardia=guardia).count()

            if "fecha" in request.data and request.data["fecha"]:
                nueva_fecha = _parsear_fecha(request.data["fecha"])
                if not nueva_fecha:
                    return Response({"error": "Fecha inválida."}, status=status.HTTP_400_BAD_REQUEST)
                guardia.fecha = nueva_fecha

            if "hora_inicio" in request.data and request.data["hora_inicio"]:
                nueva_hi = _parsear_hora(request.data["hora_inicio"])
                if not nueva_hi:
                    return Response({"error": "Hora de inicio inválida."}, status=status.HTTP_400_BAD_REQUEST)
                guardia.hora_inicio = nueva_hi

            if "hora_fin" in request.data and request.data["hora_fin"]:
                nueva_hf = _parsear_hora(request.data["hora_fin"])
                if not nueva_hf:
                    return Response({"error": "Hora de término inválida."}, status=status.HTTP_400_BAD_REQUEST)
                guardia.hora_fin = nueva_hf

            if guardia.fecha < guardia.encuesta.fecha_inicio or guardia.fecha > guardia.encuesta.fecha_fin:
                return Response(
                    {"error": "La fecha del bloque debe estar dentro del rango de la planilla."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if guardia.hora_inicio == guardia.hora_fin:
                return Response(
                    {"error": "La hora de inicio y término no pueden ser iguales."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            otros_bloques = Guardia.objects.filter(encuesta=guardia.encuesta).exclude(id_guardia=guardia.id_guardia)
            for otro in otros_bloques:
                if _bloques_se_superponen(
                    guardia.fecha, guardia.hora_inicio, guardia.hora_fin,
                    otro.fecha, otro.hora_inicio, otro.hora_fin,
                ):
                    return Response(
                        {"error": "Este bloque se superpone en fecha y horario con otro bloque de la planilla."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

            if "cupos" in request.data and request.data["cupos"] is not None:
                try:
                    nuevos_cupos = int(request.data["cupos"])
                except (TypeError, ValueError):
                    return Response({"error": "Cupos inválidos."}, status=status.HTTP_400_BAD_REQUEST)
                if nuevos_cupos < inscritos_count or nuevos_cupos < 1:
                    return Response(
                        {"error": f"Los cupos no pueden ser menores a los {inscritos_count} ya inscritos."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                guardia.cupos = nuevos_cupos

            if guardia.estado != "CERRADA":
                guardia.estado = "COMPLETA" if inscritos_count >= guardia.cupos else "ABIERTA"

            guardia.save()

        return Response({
            "mensaje": "Bloque actualizado correctamente.",
            "id": guardia.id_guardia,
            "fecha": guardia.fecha.isoformat(),
            "hora_inicio": guardia.hora_inicio.strftime("%H:%M"),
            "hora_fin": guardia.hora_fin.strftime("%H:%M"),
            "horario": f"{guardia.hora_inicio.strftime('%H:%M')} a {guardia.hora_fin.strftime('%H:%M')}",
            "cupos": guardia.cupos,
            "estado": guardia.estado,
        }, status=status.HTTP_200_OK)
    except Guardia.DoesNotExist:
        return Response({"error": "Bloque de guardia no encontrado."}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["DELETE"])
def eliminar_bloque_guardia(request, id_guardia):
    rut_solicitante = _resolver_rut_solicitante(request, "rut_solicitante")
    bombero = _obtener_bombero(rut_solicitante)
    if not _puede_gestionar_guardias(bombero):
        return Response(
            {"error": "No tienes permisos para eliminar bloques de guardia."},
            status=status.HTTP_403_FORBIDDEN,
        )

    guardia = Guardia.objects.filter(id_guardia=id_guardia).first()
    if not guardia:
        return Response({"error": "Bloque de guardia no encontrado."}, status=status.HTTP_404_NOT_FOUND)

    guardia.delete()
    return Response({"mensaje": "Bloque eliminado correctamente."}, status=status.HTTP_200_OK)


@api_view(["PUT"])
def cambiar_encargado_planilla(request, id_encuesta):
    rut_solicitante = _resolver_rut_solicitante(request, "rut_solicitante")
    bombero = _obtener_bombero(rut_solicitante)
    if not _puede_gestionar_guardias(bombero):
        return Response(
            {"error": "No tienes permisos para cambiar el encargado."},
            status=status.HTTP_403_FORBIDDEN,
        )

    encargado_rut = request.data.get("encargado_rut")
    nuevo_encargado = _obtener_bombero(encargado_rut)
    if not nuevo_encargado or not _es_teniente(nuevo_encargado):
        return Response(
            {"error": "El encargado de turno debe ser un Teniente válido."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    encuesta = Encuesta_Guardia.objects.filter(id_encuesta=id_encuesta).first()
    if not encuesta:
        return Response({"error": "Planilla de guardia no encontrada."}, status=status.HTTP_404_NOT_FOUND)
    if encuesta.estado == "CERRADA" or _planilla_vencida(encuesta):
        return Response(
            {"error": "Esta planilla superó su fecha límite y se encuentra bloqueada."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    Guardia.objects.filter(encuesta=encuesta).update(oficial_a_cargo=nuevo_encargado)
    return Response({
        "mensaje": "Encargado actualizado correctamente.",
        "encargado": _serializar_anotado(nuevo_encargado),
    }, status=status.HTTP_200_OK)


@api_view(["DELETE"])
def eliminar_tarea_guardia(request, id_instruccion):
    rut_solicitante = _resolver_rut_solicitante(request, "rut_solicitante")
    bombero = _obtener_bombero(rut_solicitante)
    if not _puede_gestionar_guardias(bombero):
        return Response(
            {"error": "No tienes permisos para eliminar tareas."},
            status=status.HTTP_403_FORBIDDEN,
        )

    tarea = Instruccion_Guardia.objects.select_related("encuesta").filter(id_instruccion=id_instruccion).first()
    if not tarea:
        return Response({"error": "Tarea no encontrada."}, status=status.HTTP_404_NOT_FOUND)
    if tarea.encuesta.estado == "CERRADA" or _planilla_vencida(tarea.encuesta):
        return Response(
            {"error": "Esta planilla superó su fecha límite y se encuentra bloqueada."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    tarea.delete()
    return Response({"mensaje": "Tarea eliminada correctamente."}, status=status.HTTP_200_OK)


@api_view(["DELETE"])
def eliminar_planilla_guardia(request, id_encuesta):
    rut_solicitante = _resolver_rut_solicitante(request, "rut_solicitante")
    bombero = _obtener_bombero(rut_solicitante)
    if not _puede_gestionar_guardias(bombero):
        return Response(
            {"error": "No tienes permisos para eliminar planillas de guardia."},
            status=status.HTTP_403_FORBIDDEN,
        )

    encuesta = Encuesta_Guardia.objects.filter(id_encuesta=id_encuesta).first()
    if not encuesta:
        return Response({"error": "Planilla de guardia no encontrada."}, status=status.HTTP_404_NOT_FOUND)

    encuesta.delete()
    return Response({"mensaje": "Planilla de guardia eliminada correctamente."}, status=status.HTTP_200_OK)
