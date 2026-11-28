from django.shortcuts import render
from Operacion.models import *
from Administracion.models import *
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework.views import status
from Operacion.serializers import *
from datetime import datetime, timedelta, timezone as dt_timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from django.db import transaction
from django.db.models import Q

# Create your views here.

#Material mayor
@api_view(['GET'])
def Obtener_Material_Mayor(request):
    id_material = request.query_params.get('id_material')
    
    if not id_material:
        return Response({"error": "Debes proporcionar un id_material válido."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        # Se guarda el objeto
        material = MaterialMayor.objects.get(id_material=id_material)
    except MaterialMayor.DoesNotExist:
        return Response({"error": "Material mayor no encontrado."}, status=status.HTTP_404_NOT_FOUND)

    serializer = MaterialMayorSerializer(material)
    
    # Extraer solo las columnas especificas
    datos_especificos = {
        "id_material": serializer.data.get("id_material"),
        "nombre": serializer.data.get("nombre"),
        "especialidad": serializer.data.get("especialidad"),
        "marca": serializer.data.get("marca"),
        "descripcion": serializer.data.get("descripcion"),
        "anio": serializer.data.get("anio"),
        "estado": serializer.data.get("estado"),
        "latitud": serializer.data.get("latitud"),
        "longitud": serializer.data.get("longitud"),
    }
    
    return Response(datos_especificos, status=status.HTTP_200_OK)

@api_view(['GET'])
def Listar_Material_Mayor(request):
    materiales = MaterialMayor.objects.all().order_by('id_material')
    
    serializer = MaterialMayorSerializer(materiales, many=True)
    
    datos = [
        {
            "id_material": item.get("id_material"),
            "nombre": item.get("nombre"),
            "especialidad": item.get("especialidad"),
            "marca": item.get("marca"),
            "descripcion": item.get("descripcion"),
            "anio": item.get("anio"),
            "estado": item.get("estado"),
            "latitud": item.get("latitud"),
            "longitud": item.get("longitud"),
        }
        for item in serializer.data
    ]
    
    return Response(datos, status=status.HTTP_200_OK)

@api_view(['PUT'])
def Editar_material_mayor(request, id_material):
    try:
        material = MaterialMayor.objects.get(id_material=id_material)
    except MaterialMayor.DoesNotExist:
        return Response(
            {"error": "Material mayor no encontrado."}, 
            status=status.HTTP_404_NOT_FOUND
        )
    serializer = MaterialMayorSerializer(material, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response(
            {"mensaje": "Estado actualizado con éxito", "data": serializer.data}, 
            status=status.HTTP_200_OK
        )
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

#cursos
@api_view(['POST'])
def inscribir_bombero(request):
    curso_id = request.data.get('id_curso')
    bombero_rut = request.data.get('rut_bombero')

    curso = Curso.objects.get(id_curso=curso_id)

    # 1. Verificar si ya está inscrito
    if Inscripcion_Curso.objects.filter(curso=curso, bombero_id=bombero_rut).exists():
        return Response({"error": "Ya estás inscrito en este curso."}, status=status.HTTP_400_BAD_REQUEST)

    # 2. Verificar si ya está cerrado
    if curso.estado == "CERRADO":
        return Response({"error": "El curso ya está cerrado."}, status=status.HTTP_400_BAD_REQUEST)

    # 2. Contar inscritos actuales
    cantidad_inscritos = curso.inscritos.count()

    # 3. Verificar cupos
    if cantidad_inscritos >= curso.cupos:
        # Si se llenó justo ahora, lo cerramos por seguridad
        curso.estado = "CERRADO"
        curso.save()
        return Response({"error": "No quedan cupos disponibles."}, status=status.HTTP_400_BAD_REQUEST)

    # 4. Inscribir al bombero
    Inscripcion_Curso.objects.create(curso=curso, bombero_id=bombero_rut)

    # 5. Cierre automático post-inscripción si se alcanzó el límite
    if (cantidad_inscritos + 1) >= curso.cupos:
        curso.estado = "CERRADO"
        curso.save()

    return Response({"mensaje": "Inscrito con éxito"}, status=status.HTTP_201_CREATED)

@api_view(['GET'])
def listar_cursos(request):
    # Traemos todos los cursos de la base de datos
    cursos = (
        Curso.objects.select_related('oficial_a_cargo__rut')
        .prefetch_related('inscritos__bombero__rut')
        .all()
        .order_by('-fecha')
    )
    serializer = CursoSerializer(cursos, many=True)
    return Response(serializer.data)

@api_view(['POST'])
def crear_curso(request):
    serializer = CursoSerializer(data=request.data)
    
    if serializer.is_valid():
        serializer.save()
        return Response(
            {"mensaje": "Curso creado con éxito", "data": serializer.data}, 
            status=status.HTTP_201_CREATED
        )
        
    # Si falta algún dato o el formato es incorrecto, devuelve el error
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

@api_view(['DELETE'])
def eliminar_curso(request, id_curso):
    try:
        curso = Curso.objects.get(id_curso=id_curso) 
        curso.delete()
        
        return Response(
            {"mensaje": "Curso eliminado correctamente"},
            status=status.HTTP_200_OK
        )
    except Curso.DoesNotExist:
        return Response(
            {"error": "El curso no existe o ya fue eliminado"},
            status=status.HTTP_404_NOT_FOUND
        )
    except Exception as e:
        return Response(
            {"error": f"Error al eliminar: {str(e)}"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

@api_view(['DELETE'])
def desinscribir_curso(request):
    rut_bombero = request.data.get('rut_bombero')
    id_curso = request.data.get('id_curso')

    if not rut_bombero or not id_curso:
        return Response(
            {"error": "Faltan datos para desinscribir."},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        inscripcion = Inscripcion_Curso.objects.select_related('curso').get(
            bombero_id=rut_bombero,
            curso_id=id_curso
        )
        curso = inscripcion.curso
        if curso.estado == "CERRADO" or curso.inscritos.count() >= curso.cupos:
            return Response(
                {"error": "El curso ya está cerrado y no permite desinscribirse."},
                status=status.HTTP_400_BAD_REQUEST
            )
        inscripcion.delete()
        
        return Response(
            {"mensaje": "Desinscripción realizada con éxito"},
            status=status.HTTP_200_OK
        )
    except Inscripcion_Curso.DoesNotExist:
        return Response(
            {"error": "El bombero no está inscrito en este curso."},
            status=status.HTTP_404_NOT_FOUND
        )
    except Exception as e:
        return Response(
            {"error": f"Error del servidor: {str(e)}"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

def _zona_chile_op():
    try:
        return ZoneInfo("America/Santiago")
    except ZoneInfoNotFoundError:
        return dt_timezone(timedelta(hours=-3))


BASE_HISTORICA_ANUAL = {
    2026: {
        "Incendios": 98,
        "Rescate": 64,
        "HazMat": 39,
        "Abastecimiento": 32,
    }
}


def _clasificar_emergencia_resumen(clave, nombre):
    c = str(clave or "").strip().upper()
    n = str(nombre or "").strip().lower()

    if c.startswith(("10-0", "10-1", "10-2", "10-7")) or any(
        k in n for k in ("incend", "fuego", "pastizal", "forestal", "eléctric", "electric")
    ):
        return "Incendios"
    if c.startswith(("10-3", "10-4")) or any(
        k in n for k in ("rescate", "colisi", "atrapad", "vehicular", "altura")
    ):
        return "Rescate"
    if c.startswith(("10-5", "10-6")) or any(
        k in n for k in ("hazmat", "peligros", "gas", "derrame", "químic", "quimic")
    ):
        return "HazMat"
    return "Abastecimiento"


@api_view(['GET'])
def resumen_emergencias(request):
    try:
        ahora_cl = datetime.now(_zona_chile_op())
        anio_param = request.query_params.get('anio')
        try:
            anio = int(anio_param) if anio_param else ahora_cl.year
        except (TypeError, ValueError):
            anio = ahora_cl.year

        emergencias_qs = Emergencia.objects.filter(
            Q(fecha__year=anio) | Q(fecha__isnull=True)
        ).only('clave', 'nombre', 'fecha')

        base = BASE_HISTORICA_ANUAL.get(anio, {})
        conteos = {
            "Incendios": base.get("Incendios", 0),
            "Rescate": base.get("Rescate", 0),
            "HazMat": base.get("HazMat", 0),
            "Abastecimiento": base.get("Abastecimiento", 0),
        }
        total = sum(conteos.values())

        for e in emergencias_qs:
            cat = _clasificar_emergencia_resumen(e.clave, e.nombre)
            conteos[cat] += 1
            total += 1

        meses = [
            "enero", "febrero", "marzo", "abril", "mayo", "junio",
            "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
        ]
        corte_al = f"{ahora_cl.day} de {meses[ahora_cl.month - 1]} de {ahora_cl.year}"

        return Response({
            "anio": anio,
            "corteAl": corte_al,
            "total": total,
            "desglose": [
                {"tipo": "Incendios", "cantidad": conteos["Incendios"], "icono": "fuego"},
                {"tipo": "Rescate", "cantidad": conteos["Rescate"], "icono": "rescate"},
                {"tipo": "HazMat", "cantidad": conteos["HazMat"], "icono": "hazmat"},
                {"tipo": "Abastecimiento", "cantidad": conteos["Abastecimiento"], "icono": "agua"},
            ],
        }, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


#Emergencias
@api_view(['GET'])
def listar_emergencias(request):
    try:
        emergencias = list(Emergencia.objects.select_related('id_actividad').all().order_by('-id_emergencia'))
        if not emergencias:
            return Response([], status=status.HTTP_200_OK)

        emerg_ids = [e.id_emergencia for e in emergencias]
        act_ids = [e.id_actividad_id for e in emergencias if e.id_actividad_id]

        # 1. Batch fetch de despachos con material mayor en 1 sola consulta
        despachos = list(Despacho.objects.filter(id_emergencia_id__in=emerg_ids).select_related('id_material_mayor'))
        despachos_por_emerg = {}
        despacho_ids = []
        for d in despachos:
            despachos_por_emerg.setdefault(d.id_emergencia_id, []).append(d)
            despacho_ids.append(d.id_despacho)

        # 2. Batch fetch de tripulaciones en 1 sola consulta
        tripulaciones = list(Tripulacion.objects.filter(id_despacho_id__in=despacho_ids).select_related('rut__rut'))
        trip_por_despacho = {}
        for t in tripulaciones:
            trip_por_despacho.setdefault(t.id_despacho_id, []).append(t)

        # 3. Batch fetch de asistencias en 1 sola consulta
        asistencias = list(Asistencia.objects.filter(id_actividad_id__in=act_ids).select_related('rut'))
        asistencias_por_act = {}
        for a in asistencias:
            asistencias_por_act.setdefault(a.id_actividad_id, []).append(a)

        datos = []
        for e in emergencias:
            desps = despachos_por_emerg.get(e.id_emergencia, [])
            unidades_list = []
            tripulantes_list = []
            for d in desps:
                mat = d.id_material_mayor
                unidades_list.append({
                    "id": mat.id_material,
                    "nombre": mat.nombre,
                    "especialidad": mat.especialidad,
                    "cupos": 6
                })
                trips = trip_por_despacho.get(d.id_despacho, [])
                for t in trips:
                    p = t.rut.rut
                    tripulantes_list.append({
                        "rut": p.rut,
                        "nombre": f"{p.nombres} {p.apellidos}".strip(),
                        "rango": t.rut.rango,
                        "unidad": mat.id_material,
                        "rol": t.funcion,
                        "etiquetas": ["En Carro"]
                    })

            if e.id_actividad_id:
                asis_qs = asistencias_por_act.get(e.id_actividad_id, [])
                for a in asis_qs:
                    p = a.rut
                    if not any(item['rut'] == p.rut for item in tripulantes_list):
                        tripulantes_list.append({
                            "rut": p.rut,
                            "nombre": f"{p.nombres} {p.apellidos}".strip(),
                            "unidad": "Sin carro",
                            "rol": "Bombero",
                            "etiquetas": [a.estado] if a.estado.startswith("En ") or a.estado == "Al Lugar" else ["En La Compañía"]
                        })

            datos.append({
                "id": e.id_emergencia,
                "id_emergencia": e.id_emergencia,
                "clave": f"{e.clave} · {e.nombre}",
                "claveCodigo": e.clave,
                "nombreClave": e.nombre,
                "descripcion": e.descripcion,
                "sector": e.sector,
                "fecha": str(e.fecha) if e.fecha else "",
                "hora": str(e.hora)[:5] if e.hora else "",
                "unidades": unidades_list,
                "personal": tripulantes_list,
                "cuposCompletos": True,
                "estado": "EMITIDA"
            })
        return Response(datos, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

def resolver_persona_y_bombero(rut_raw, nombre_raw=""):
    """
    Busca o resuelve una Persona y un Bombero en la BD sin importar formato de RUT (puntos, guión o espacios)
    o mediante coincidencia por nombre. Si no existe, genera registro para garantizar integridad referencial.
    """
    if not rut_raw and not nombre_raw:
        return None, None

    rut_str = str(rut_raw or "").replace(".", "").replace(" ", "").strip()
    sin_guion = rut_str.replace("-", "").upper()
    con_guion = f"{sin_guion[:-1]}-{sin_guion[-1]}" if len(sin_guion) >= 2 else rut_str

    candidatos_rut = [r for r in [rut_raw, rut_str, con_guion, sin_guion] if r]

    # 1. Búsqueda por candidatos de RUT en Persona
    persona = Persona.objects.filter(rut__in=candidatos_rut).first()

    # 2. Búsqueda por coincidencia de nombre si no se encontró por RUT
    if not persona and nombre_raw:
        nom_busq = str(nombre_raw).strip().lower()
        for per in Persona.objects.all():
            nom_per = f"{per.nombres} {per.apellidos}".strip().lower()
            if nom_busq and (nom_busq in nom_per or nom_per in nom_busq):
                persona = per
                break

    # 3. Si aún no existe la persona y viene un RUT, crear registro mínimo en Persona
    if not persona and (con_guion or rut_str):
        partes = str(nombre_raw or "Voluntario Bombero").strip().split(" ", 1)
        nombres = partes[0] if partes else "Voluntario"
        apellidos = partes[1] if len(partes) > 1 else "Bombero"
        persona, _ = Persona.objects.get_or_create(
            rut=con_guion or rut_str,
            defaults={
                "nombres": nombres,
                "apellidos": apellidos,
                "telefono": "",
                "correo": "",
                "contraseña": "",
                "direccion": ""
            }
        )

    # 4. Resolver o asegurar registro en Bombero (FK obligatoria para Tripulación)
    bombero = None
    if persona:
        bombero = Bombero.objects.filter(rut=persona).first()
        if not bombero:
            bombero, _ = Bombero.objects.get_or_create(
                rut=persona,
                defaults={
                    "rango": "Bombero",
                    "nivel": "Operativo",
                    "estado": True
                }
            )

    return persona, bombero

@api_view(['POST'])
def crear_emergencia(request):
    clave = request.data.get('claveTipo') or request.data.get('clave') or '10-0'
    nombre = request.data.get('nombreTipo') or request.data.get('nombreClave') or request.data.get('nombre') or 'Emergencia'
    descripcion = request.data.get('descripcion', '')
    sector = request.data.get('sector') or 'Sin sector'
    unidades = request.data.get('unidades', [])
    personal = request.data.get('personal', [])
    
    # Las emergencias utilizan exclusivamente la fecha y hora exacta en cuanto se crearon
    ahora = datetime.now()
    fecha = ahora.date()
    hora = ahora.time()

    try:
        with transaction.atomic():
            actividad = Actividad.objects.create(
                tipo="Emergencia",
                descripcion=descripcion or f"Llamado {clave} en {sector}",
                fecha=fecha,
                hora=hora
            )

            emergencia = Emergencia.objects.create(
                clave=clave,
                nombre=nombre,
                descripcion=descripcion,
                sector=sector,
                fecha=fecha,
                hora=hora,
                id_actividad=actividad
            )

            for u in unidades:
                id_mat = u.get('id')
                if not id_mat:
                    continue
                mat, _ = MaterialMayor.objects.get_or_create(
                    id_material=id_mat,
                    defaults={
                        'nombre': u.get('nombre') or id_mat,
                        'especialidad': u.get('especialidad') or 'Apoyo',
                        'marca': 'Standard',
                        'descripcion': f'Unidad {id_mat} convocada',
                        'anio': 2020,
                        'estado': 'Operativo'
                    }
                )
                despacho = Despacho.objects.create(
                    id_emergencia=emergencia,
                    id_material_mayor=mat,
                    hora_despacho=hora
                )
                for p in personal:
                    if p.get('unidad') == id_mat:
                        _, bombero = resolver_persona_y_bombero(p.get('rut'), p.get('nombre'))
                        if bombero:
                            Tripulacion.objects.create(
                                id_despacho=despacho,
                                rut=bombero,
                                funcion=p.get('rol') or 'Bombero'
                            )

            for p in personal:
                persona, _ = resolver_persona_y_bombero(p.get('rut'), p.get('nombre'))
                if persona:
                    estado_p = (p.get('etiquetas') and p.get('etiquetas')[0]) or p.get('rol') or 'Asistió'
                    Asistencia.objects.get_or_create(
                        rut=persona,
                        id_actividad=actividad,
                        defaults={'estado': estado_p}
                    )
            
        return Response({
            "mensaje": "Emergencia y registros vinculados guardados con éxito en la base de datos.",
            "id_emergencia": emergencia.id_emergencia,
            "id_actividad": actividad.id_actividad
        }, status=status.HTTP_201_CREATED)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['DELETE', 'POST'])
def eliminar_emergencia(request, id_emergencia=None):
    id_param = id_emergencia or request.data.get('id') or request.data.get('id_emergencia')
    if not id_param:
        return Response({"error": "Debe especificar el id de la emergencia a eliminar."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        id_str = str(id_param).replace('ASIS-', '').strip()
        id_num = int(id_str)

        emergencia = Emergencia.objects.filter(id_emergencia=id_num).first()
        actividad = None
        if emergencia:
            actividad = emergencia.id_actividad
        else:
            actividad = Actividad.objects.filter(id_actividad=id_num).first()
            if actividad:
                emergencia = Emergencia.objects.filter(id_actividad=actividad).first()

        if not emergencia and not actividad:
            return Response({"error": "La emergencia o asistencia no existe."}, status=status.HTTP_404_NOT_FOUND)

        with transaction.atomic():
            if emergencia:
                despachos = Despacho.objects.filter(id_emergencia=emergencia)
                for d in despachos:
                    Tripulacion.objects.filter(id_despacho=d).delete()
                despachos.delete()
                emergencia.delete()

            if actividad:
                Asistencia.objects.filter(id_actividad=actividad).delete()
                actividad.delete()

        return Response({"mensaje": "Emergencia y registros vinculados eliminados correctamente"}, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['DELETE', 'POST'])
def eliminar_asistencia(request, id_actividad=None):
    """
    Elimina una asistencia/actividad de la base de datos de forma completa:
    Elimina la Actividad, Asistencias asociadas, y si es Emergencia: Despacho y Tripulacion.
    Garantiza sincronización total entre Asistencias y Emergencias.
    """
    id_param = id_actividad or request.data.get('id') or request.data.get('id_actividad')
    if not id_param:
        return Response({"error": "Debe especificar el id de la asistencia a eliminar."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        id_str = str(id_param).replace('ASIS-', '').strip()
        id_num = int(id_str)

        actividad = Actividad.objects.filter(id_actividad=id_num).first()
        if not actividad:
            emerg = Emergencia.objects.filter(id_emergencia=id_num).first()
            if emerg:
                actividad = emerg.id_actividad

        if not actividad:
            return Response({"error": f"No se encontró el registro de asistencia con ID {id_param}."}, status=status.HTTP_404_NOT_FOUND)

        with transaction.atomic():
            # 1. Eliminar emergencias, despachos y tripulaciones vinculadas
            emergencias = Emergencia.objects.filter(id_actividad=actividad)
            for emerg in emergencias:
                despachos = Despacho.objects.filter(id_emergencia=emerg)
                for desp in despachos:
                    Tripulacion.objects.filter(id_despacho=desp).delete()
                despachos.delete()
            emergencias.delete()

            # 2. Eliminar votos/asistencias registradas
            Asistencia.objects.filter(id_actividad=actividad).delete()

            # 3. Eliminar la actividad raíz
            id_eliminado = actividad.id_actividad
            actividad.delete()

        return Response({
            "mensaje": "Asistencia y actividad eliminadas correctamente con sincronización total.",
            "id_eliminado": f"ASIS-{id_eliminado}",
            "id_actividad": id_eliminado
        }, status=status.HTTP_200_OK)

    except ValueError:
        return Response({"error": "El identificador proporcionado no es válido."}, status=status.HTTP_400_BAD_REQUEST)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

# ASISTENCIAS Y DESPACHO
@api_view(['GET'])
def listar_asistencias(request):
    try:
        actividades = list(Actividad.objects.all().order_by('-fecha', '-hora'))
        if not actividades:
            return Response([], status=status.HTTP_200_OK)

        act_ids = [act.id_actividad for act in actividades]

        # 1. Batch fetch todas las emergencias vinculadas en 1 sola consulta
        emergencias = list(Emergencia.objects.filter(id_actividad_id__in=act_ids))
        emergencia_por_act = {e.id_actividad_id: e for e in emergencias}
        emerg_ids = [e.id_emergencia for e in emergencias]

        # 2. Batch fetch todos los despachos vinculados con su material mayor en 1 consulta
        despachos = list(Despacho.objects.filter(id_emergencia_id__in=emerg_ids).select_related('id_material_mayor'))
        despachos_por_emerg = {}
        despacho_ids = []
        for d in despachos:
            despachos_por_emerg.setdefault(d.id_emergencia_id, []).append(d)
            despacho_ids.append(d.id_despacho)

        # 3. Batch fetch todas las tripulaciones vinculadas en 1 consulta
        tripulaciones = list(Tripulacion.objects.filter(id_despacho_id__in=despacho_ids).select_related('rut__rut'))
        trip_por_despacho = {}
        for t in tripulaciones:
            trip_por_despacho.setdefault(t.id_despacho_id, []).append(t)

        # 4. Batch fetch todas las asistencias registradas con su persona en 1 consulta
        asistencias = list(Asistencia.objects.filter(id_actividad_id__in=act_ids).select_related('rut'))
        asistencias_por_act = {}
        for a in asistencias:
            asistencias_por_act.setdefault(a.id_actividad_id, []).append(a)

        datos = []
        for act in actividades:
            emergencia = emergencia_por_act.get(act.id_actividad)
            despachos_list = []
            tripulacion_map = {}

            if emergencia:
                desps = despachos_por_emerg.get(emergencia.id_emergencia, [])
                for d in desps:
                    mat_id = d.id_material_mayor.id_material if d.id_material_mayor else "Sin carro"
                    mat_nom = d.id_material_mayor.nombre if d.id_material_mayor else mat_id
                    despachos_list.append({
                        "id": mat_id,
                        "nombre": mat_nom,
                        "cupos": 6,
                        "hora_despacho": str(d.hora_despacho)[:5] if d.hora_despacho else ""
                    })
                    trips = trip_por_despacho.get(d.id_despacho, [])
                    for t in trips:
                        rut_t = ""
                        try:
                            rut_t = t.rut.rut.rut if hasattr(t.rut, 'rut') and hasattr(t.rut.rut, 'rut') else str(getattr(t, 'rut_id', ''))
                        except Exception:
                            rut_t = str(getattr(t, 'rut_id', ''))

                        if rut_t:
                            tripulacion_map[rut_t] = {
                                "unidad": mat_id,
                                "rol": t.funcion or "Bombero",
                                "etiquetas": ["En Carro"]
                            }

            asistentes = asistencias_por_act.get(act.id_actividad, [])
            personal_data = []
            for asis in asistentes:
                persona = asis.rut
                if not persona:
                    continue
                p_rut = persona.rut
                p_nombre = f"{persona.nombres} {persona.apellidos}".strip() if persona.nombres else p_rut
                t_info = tripulacion_map.get(p_rut, {})
                etiquetas_val = t_info.get("etiquetas")
                if not etiquetas_val:
                    if asis.estado in ["En Carro", "Al Lugar", "En La Compañía", "En Acto de Servicio", "En Junta de Oficiales", "En Junta de Comandancia", "En Central"]:
                        etiquetas_val = [asis.estado]
                    else:
                        etiquetas_val = ["En La Compañía"]
                personal_data.append({
                    "rut": p_rut,
                    "nombre": p_nombre,
                    "unidad": t_info.get("unidad", "Sin carro"),
                    "rol": t_info.get("rol", asis.estado or "Bombero"),
                    "etiquetas": etiquetas_val,
                    "estado": asis.estado,
                })

            datos.append({
                "id": f"ASIS-{act.id_actividad}",
                "tipos": [act.tipo],
                "fecha": str(act.fecha) if act.fecha else "",
                "hora": str(act.hora)[:5] if act.hora else "",
                "sector": emergencia.sector if emergencia else "",
                "clave": emergencia.clave if emergencia else "",
                "nombreClave": emergencia.nombre if emergencia else act.descripcion,
                "descripcion": act.descripcion,
                "unidades": despachos_list,
                "personal": personal_data,
                "estado": "EMITIDA" if emergencia else "FINALIZADA"
            })
        return Response(datos, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
def crear_asistencia_completa(request):
    tipos = request.data.get('tipos', ['Emergencia'])
    es_emergencia = "Emergencia" in tipos

    if es_emergencia:
        # Para emergencias: se utiliza siempre la fecha y hora exacta en cuanto se creó
        ahora = datetime.now()
        fecha = ahora.date()
        hora = ahora.time()
    else:
        # Para actividades programadas (Academia, Citación, Acto de Servicio): se usa la seleccionada
        fecha = request.data.get('fecha') or datetime.now().date()
        hora = request.data.get('hora') or datetime.now().time()

    sector = request.data.get('sector', '')
    descripcion = request.data.get('descripcion', '')
    clave = request.data.get('clave', '')
    nombre_clave = request.data.get('nombreClave', '')
    unidades = request.data.get('unidades', [])
    personal = request.data.get('personal', [])

    try:
        with transaction.atomic():
            tipo_principal = tipos[0] if tipos else "Emergencia"
            actividad = Actividad.objects.create(
                tipo=tipo_principal,
                descripcion=descripcion or f"Asistencia a {nombre_clave or tipo_principal}",
                fecha=fecha,
                hora=hora
            )

            emergencia = None
            if es_emergencia:
                emergencia = Emergencia.objects.create(
                    clave=clave or '10-0',
                    nombre=nombre_clave or 'Emergencia',
                    descripcion=descripcion,
                    sector=sector or 'Sin sector',
                    fecha=fecha,
                    hora=hora,
                    id_actividad=actividad
                )

                for u in unidades:
                    id_mat = u.get('id')
                    if not id_mat:
                        continue
                    mat, _ = MaterialMayor.objects.get_or_create(
                        id_material=id_mat,
                        defaults={
                            'nombre': u.get('nombre') or id_mat,
                            'especialidad': u.get('especialidad') or 'Apoyo',
                            'marca': 'Standard',
                            'descripcion': f'Unidad {id_mat} convocada',
                            'anio': 2020,
                            'estado': 'Operativo'
                        }
                    )
                    despacho = Despacho.objects.create(
                        id_emergencia=emergencia,
                        id_material_mayor=mat,
                        hora_despacho=hora
                    )
                    for p in personal:
                        if p.get('unidad') == id_mat:
                            _, bombero = resolver_persona_y_bombero(p.get('rut'), p.get('nombre'))
                            if bombero:
                                Tripulacion.objects.create(
                                    id_despacho=despacho,
                                    rut=bombero,
                                    funcion=p.get('rol') or 'Bombero'
                                )

            # Guardar asistencia de todos los voluntarios en la tabla Asistencia
            for p in personal:
                persona, _ = resolver_persona_y_bombero(p.get('rut'), p.get('nombre'))
                if persona:
                    estado_p = (p.get('etiquetas') and p.get('etiquetas')[0]) or p.get('rol') or 'Asistió'
                    Asistencia.objects.get_or_create(
                        rut=persona,
                        id_actividad=actividad,
                        defaults={'estado': estado_p}
                    )

        return Response({
            "mensaje": "Asistencia y despacho registrados y guardados con éxito en la base de datos.",
            "id_actividad": actividad.id_actividad,
            "id_emergencia": emergencia.id_emergencia if emergencia else None,
            "id": f"ASIS-{actividad.id_actividad}"
        }, status=status.HTTP_201_CREATED)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
def votar_asistencia(request):
    """
    Permite a los bomberos de fila únicamente votar/marcar si asisten o no a la convocatoria.
    No emiten, no agregan, no editan ni eliminan la asistencia.
    """
    id_actividad = request.data.get('id_actividad')
    rut_raw = request.data.get('rut', '')
    nombre_raw = request.data.get('nombre', '')
    asiste = request.data.get('asiste', True)

    if not id_actividad or (not rut_raw and not nombre_raw):
        return Response({"error": "Faltan parámetros requeridos (id_actividad, rut o nombre)."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        id_num = int(str(id_actividad).replace('ASIS-', ''))
        actividad = Actividad.objects.get(id_actividad=id_num)

        # Normalización robusta del RUT
        rut_str = str(rut_raw).replace(".", "").replace(" ", "").strip()
        rut_sin_guion = rut_str.replace("-", "").upper()
        rut_con_guion = f"{rut_sin_guion[:-1]}-{rut_sin_guion[-1]}" if len(rut_sin_guion) >= 2 else rut_str

        persona = Persona.objects.filter(rut=rut_con_guion).first() or \
                  Persona.objects.filter(rut=rut_sin_guion).first() or \
                  Persona.objects.filter(rut=rut_raw).first()

        # Fallback de búsqueda por nombre si el RUT no coincidió directamente
        if not persona and nombre_raw:
            nom_busqueda = str(nombre_raw).strip().lower()
            for p in Persona.objects.all():
                nom_completo = f"{p.nombres} {p.apellidos}".strip().lower()
                if nom_completo == nom_busqueda or nom_busqueda in nom_completo or nom_completo in nom_busqueda:
                    persona = p
                    break

        if not persona:
            return Response({"error": "Persona no encontrada con el RUT o nombre proporcionado."}, status=status.HTTP_404_NOT_FOUND)

        if asiste:
            asistencia, created = Asistencia.objects.get_or_create(
                id_actividad=actividad,
                rut=persona,
                defaults={'estado': 'Asiste'}
            )
            if not created:
                asistencia.estado = 'Asiste'
                asistencia.save()
            mensaje = "Asistencia confirmada."
        else:
            Asistencia.objects.filter(id_actividad=actividad, rut=persona).delete()
            mensaje = "Has cancelado tu asistencia a esta convocatoria."

        total_asistentes = Asistencia.objects.filter(id_actividad=actividad).count()

        return Response({
            "mensaje": mensaje,
            "asiste": asiste,
            "rut": persona.rut,
            "nombre": f"{persona.nombres} {persona.apellidos}".strip(),
            "total_asistentes": total_asistentes
        }, status=status.HTTP_200_OK)

    except Actividad.DoesNotExist:
        return Response({"error": "La actividad no existe."}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

