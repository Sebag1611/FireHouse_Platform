# Importaciones de Django
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework import status
from django.contrib.auth.hashers import make_password, check_password
from django.db import transaction, connection
from django.db.models import BooleanField, Case, Q, Value, When
from django.http import HttpResponse
from django.views.decorators.clickjacking import xframe_options_exempt
from django.conf import settings
from datetime import datetime
import base64
import mimetypes
import uuid
import random
import re

# Importaciones propias
from Administracion.models import *
from Administracion.serializers import *
from Operacion.models import *
from .servicios_email import enviar_codigo_recuperacion
import jwt
from .jwt_utils import generar_tokens, decodificar_token, obtener_token_de_request, jwt_requerido
from .rangos import normalizar_rango

# 2. CONSTANTES Y CONFIGURACIONES
ROLES_AUTORIZADOS_NOTICIAS = [
    "director",
    "directora",
    "capitan",
    "capitán",
    "teniente",
    "teniente 1",
    "teniente 2",
    "teniente 3",
    "teniente primero",
    "teniente segundo",
    "teniente tercero",
]

# VALIDAR RUT CHILENO
def validar_rut(rut):
    if not rut:
        return False

    rut = rut.replace(".", "").replace("-", "").upper()

    if len(rut) < 2:
        return False

    cuerpo = rut[:-1]
    dv = rut[-1]

    if not cuerpo.isdigit():
        return False

    suma = 0
    multiplicador = 2

    for numero in reversed(cuerpo):
        suma += int(numero) * multiplicador
        multiplicador += 1
        if multiplicador > 7:
            multiplicador = 2

    resto = suma % 11
    resultado = 11 - resto

    if resultado == 11:
        dv_calculado = "0"
    elif resultado == 10:
        dv_calculado = "K"
    else:
        dv_calculado = str(resultado)

    return dv == dv_calculado

# FORMATEAR RUT PARA GUARDAR EN BD
# Formato: 12345678-5
def formatear_rut(rut):
    rut = rut.replace(".", "").replace("-", "").upper()
    cuerpo = rut[:-1]
    dv = rut[-1]
    return f"{cuerpo}-{dv}"

# VERIFICAR PERMISOS DE GESTIÓN (Solo Capitán o Director)
def tiene_permiso_administrativo(rut):
    if not rut:
        return False
    try:
        rut_formateado = formatear_rut(rut)
        persona = Persona.objects.filter(rut=rut_formateado).first() or Persona.objects.filter(rut=rut).first()
        if not persona:
            return False

        bombero = Bombero.objects.filter(rut=persona).first()
        if not bombero:
            return False

        rango = bombero.rango.lower().strip()
        return rango in ["capitan", "capitán", "director", "directora"]
    except Exception:
        return False

# CREAR ASPIRANTE MANUAL
@api_view(['POST'])
def crear_aspirante(request):
    rut_creador = request.data.get('rut_creador')

    if not tiene_permiso_administrativo(rut_creador):
        return Response(
            {"error": "No tiene permisos para crear aspirantes"},
            status=status.HTTP_403_FORBIDDEN
        )

    rut = request.data.get('rut')

    if not validar_rut(rut):
        return Response(
            {"error": "El RUT ingresado no es válido"},
            status=status.HTTP_400_BAD_REQUEST
        )

    rut = formatear_rut(rut)

    if Persona.objects.filter(rut=rut).exists():
        return Response(
            {"error": "El RUT ya está registrado"},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        with transaction.atomic():
            persona = Persona.objects.create(
                rut=rut,
                nombres=request.data.get('nombres'),
                apellidos=request.data.get('apellidos'),
                telefono=request.data.get('telefono'),
                correo=request.data.get('correo'),
                contraseña=make_password(request.data.get('contraseña') or rut),
                direccion=request.data.get('direccion') or 'Calama'
            )

            Aspirante.objects.create(
                rut=persona,
                fecha_ingreso=request.data.get('fecha_ingreso') or datetime.now().date(),
                estado=True
            )

        return Response(
            {
                "mensaje": "Aspirante creado correctamente",
                "rut": persona.rut,
                "nombre": persona.nombres,
                "apellido": persona.apellidos
            },
            status=status.HTTP_201_CREATED
        )
    except Exception as e:
        return Response({"error": f"Error al crear aspirante: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

# CREAR BOMBERO
@api_view(['POST'])
def crear_bombero(request):
    rut_creador = request.data.get('rut_creador')

    if not tiene_permiso_administrativo(rut_creador):
        return Response(
            {"error": "No tiene permisos para crear bomberos"},
            status=status.HTTP_403_FORBIDDEN
        )

    rut = request.data.get('rut')

    if not validar_rut(rut):
        return Response(
            {"error": "El RUT ingresado no es válido"},
            status=status.HTTP_400_BAD_REQUEST
        )

    rut = formatear_rut(rut)

    if Persona.objects.filter(rut=rut).exists():
        return Response(
            {"error": "El RUT ya está registrado"},
            status=status.HTTP_400_BAD_REQUEST
        )

    rango_normalizado = normalizar_rango(request.data.get('rango'))
    nivel_bombero = request.data.get('nivel') or 'Nivel 1'

    try:
        with transaction.atomic():
            persona = Persona.objects.create(
                rut=rut,
                nombres=request.data.get('nombres'),
                apellidos=request.data.get('apellidos'),
                telefono=request.data.get('telefono'),
                correo=request.data.get('correo'),
                contraseña=make_password(request.data.get('contraseña') or rut),
                direccion=request.data.get('direccion') or 'Calama'
            )

            Bombero.objects.create(
                rut=persona,
                fecha_ingreso=request.data.get('fecha_ingreso') or datetime.now().date(),
                rango=rango_normalizado,
                nivel=nivel_bombero,
                estado=True
            )
            
    except Exception as e:
        return Response(
            {"error": f"Error en la base de datos: {str(e)}"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

    return Response(
        {
            "mensaje": "Bombero creado correctamente",
            "rut": persona.rut,
            "nombre": persona.nombres,
            "apellido": persona.apellidos,
            "rango": rango_normalizado,
            "nivel": nivel_bombero
        },
        status=status.HTTP_201_CREATED
    )

# CAMBIAR RANGO DE BOMBERO
@api_view(['PUT'])
def cambiar_rango_bombero(request):
    rut_solicitante = request.data.get('rut_solicitante')
    rut_bombero = request.data.get('rut_bombero')
    nuevo_rango = request.data.get('nuevo_rango')

    if not rut_solicitante or not rut_bombero or not nuevo_rango:
        return Response(
            {"error": "Debe proporcionar todos los datos"},
            status=status.HTTP_400_BAD_REQUEST
        )

    if not validar_rut(rut_solicitante) or not validar_rut(rut_bombero):
        return Response(
            {"error": "Uno de los RUT ingresados no es válido"},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        persona_solicitante = Persona.objects.get(rut=formatear_rut(rut_solicitante))
        bombero_solicitante = Bombero.objects.get(rut=persona_solicitante)

        if bombero_solicitante.rango.lower() not in ["director", "directora", "capitan", "capitán"]:
            return Response(
                {"error": "No tiene permisos para cambiar rangos"},
                status=status.HTTP_403_FORBIDDEN
            )

        persona_bombero = Persona.objects.get(rut=formatear_rut(rut_bombero))
        bombero = Bombero.objects.get(rut=persona_bombero)

        rango_normalizado = normalizar_rango(nuevo_rango)
        bombero.rango = rango_normalizado
        bombero.save()

        return Response(
            {
                "mensaje": "Rango actualizado correctamente",
                "bombero": persona_bombero.nombres,
                "nuevo_rango": rango_normalizado
            },
            status=status.HTTP_200_OK
        )

    except Persona.DoesNotExist:
        return Response({"error": "Persona no encontrada"}, status=status.HTTP_404_NOT_FOUND)
    except Bombero.DoesNotExist:
        return Response({"error": "El usuario no es un bombero"}, status=status.HTTP_404_NOT_FOUND)

# EDITAR BOMBERO OFICIAL (Firma protegida contra variaciones de argumento)
@api_view(['PUT'])
def editar_bombero(request, rut_bombero=None, **kwargs):
    rut_objetivo = rut_bombero or kwargs.get('rut') or request.data.get('rut')
    if not rut_objetivo:
        return Response({"error": "No se proporcionó el RUT."}, status=status.HTTP_400_BAD_REQUEST)

    rut_objetivo = formatear_rut(rut_objetivo)

    try:
        try:
            persona = Persona.objects.get(rut=rut_objetivo)
        except Persona.DoesNotExist:
            return Response({"error": "Persona no encontrada."}, status=status.HTTP_404_NOT_FOUND)

        # Actualizar datos personales
        if 'telefono' in request.data:
            persona.telefono = request.data['telefono']
        if 'correo' in request.data:
            persona.correo = request.data['correo']
        if 'direccion' in request.data:
            persona.direccion = request.data['direccion']
        persona.save()

        # Actualizar datos operativos
        bombero = Bombero.objects.filter(rut=persona).first()
        if not bombero:
            return Response({"error": "El integrante aún es Aspirante. Debe ser ascendido a Bombero para editar su nivel operativo."}, status=status.HTTP_400_BAD_REQUEST)

        if 'nivel' in request.data and request.data['nivel']:
            bombero.nivel = request.data['nivel']
        if 'rango' in request.data and request.data['rango']:
            bombero.rango = normalizar_rango(request.data['rango'])
        if 'estado' in request.data:
            estado_raw = request.data['estado']
            bombero.estado = estado_raw if isinstance(estado_raw, bool) else str(estado_raw).lower() in ['activo', 'true']

        fecha_ingreso = request.data.get('ingreso') or request.data.get('fecha_ingreso')
        if fecha_ingreso:
            bombero.fecha_ingreso = fecha_ingreso
        bombero.save()

        return Response({
            "mensaje": "Bombero actualizado correctamente.",
            "rut": persona.rut,
            "rango": normalizar_rango(bombero.rango),
            "nivel": bombero.nivel,
            "estado": "activo" if bombero.estado else "inactivo",
            "telefono": persona.telefono,
            "correo": persona.correo,
            "direccion": persona.direccion,
            "fecha_ingreso": str(bombero.fecha_ingreso) if bombero.fecha_ingreso else ""
        }, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

# ELIMINAR INTEGRANTE (Bombero o Aspirante)
@api_view(['DELETE'])
def eliminar_bombero(request, rut_bombero=None, **kwargs):
    rut_objetivo = rut_bombero or kwargs.get('rut') or request.data.get('rut')
    if not rut_objetivo:
        return Response({"error": "RUT no proporcionado."}, status=status.HTTP_400_BAD_REQUEST)

    rut_objetivo = formatear_rut(rut_objetivo)

    try:
        persona = Persona.objects.get(rut=rut_objetivo)
    except Persona.DoesNotExist:
        return Response({"error": "Persona no encontrada en el sistema."}, status=status.HTTP_404_NOT_FOUND)

    rut = persona.rut
    nombre_completo = f"{persona.nombres} {persona.apellidos}".strip()

    try:
        with transaction.atomic():
            with connection.cursor() as cursor:
                # 1. Asistencias a actividades y emergencias (Operacion)
                cursor.execute('DELETE FROM "Operacion_asistencia" WHERE "RUT" = %s', [rut])

                # 2. Cursos e inscripciones a cursos (Operacion)
                cursor.execute('DELETE FROM "Operacion_inscripcion_curso" WHERE "RUT_Bombero" = %s', [rut])
                # Reasignar cursos donde es oficial a cargo a otro bombero activo si existe
                cursor.execute('''
                    UPDATE "Operacion_curso"
                    SET "RUT_Oficial" = (SELECT "RUT" FROM "Administracion_bombero" WHERE "RUT" != %s LIMIT 1)
                    WHERE "RUT_Oficial" = %s
                ''', [rut, rut])

                # 3. Tripulaciones en despacho de emergencias (Operacion)
                cursor.execute('DELETE FROM "Operacion_tripulacion" WHERE "RUT" = %s', [rut])

                # 4. Asistencias e inscripciones de guardias (Administracion)
                cursor.execute('''
                    DELETE FROM "Administracion_asistencia_guardia"
                    WHERE "Id_Inscripcion" IN (
                        SELECT "id_inscripcion" FROM "Administracion_inscripcion_guardia" WHERE "RUT" = %s
                    )
                ''', [rut])
                cursor.execute('DELETE FROM "Administracion_inscripcion_guardia" WHERE "RUT" = %s', [rut])

                # Desvincular de guardias donde sea oficial a cargo o maquinista
                cursor.execute('UPDATE "Administracion_guardia" SET "Oficial_A_Cargo" = NULL WHERE "Oficial_A_Cargo" = %s', [rut])
                cursor.execute('UPDATE "Administracion_guardia" SET "Maquinista" = NULL WHERE "Maquinista" = %s', [rut])

                # Reasignar encuestas de guardia creadas por este bombero
                cursor.execute('''
                    UPDATE "Administracion_encuesta_guardia"
                    SET "Creado_Por" = (SELECT "RUT" FROM "Administracion_bombero" WHERE "RUT" != %s LIMIT 1)
                    WHERE "Creado_Por" = %s
                ''', [rut, rut])

                # 5. Equipos asignados y Documentos personales
                cursor.execute('DELETE FROM "Administracion_equipo_asignado" WHERE "RUT" = %s', [rut])
                cursor.execute('DELETE FROM "Administracion_documento" WHERE "RUT" = %s', [rut])

                # 6. Códigos de recuperación de contraseña
                cursor.execute('DELETE FROM "Administracion_recuperacioncontraseña" WHERE "RUT" = %s', [rut])

                # 7. Noticias redactadas: reasignar a otro bombero si existe, o eliminarlas
                cursor.execute('''
                    UPDATE "Administracion_noticias"
                    SET "RUT" = (SELECT "RUT" FROM "Administracion_bombero" WHERE "RUT" != %s LIMIT 1)
                    WHERE "RUT" = %s
                ''', [rut, rut])
                cursor.execute('DELETE FROM "Administracion_noticias" WHERE "RUT" = %s', [rut])

                # 8. Limpiar tablas complementarias si existen en la BD
                cursor.execute("""
                    SELECT table_name 
                    FROM information_schema.tables 
                    WHERE table_name IN ('Administracion_jornada_laboral_bombero', 'Administracion_excepcion_disponibilidad', 'Administracion_comunicado')
                """)
                tablas_existentes = {row[0] for row in cursor.fetchall()}
                if 'Administracion_jornada_laboral_bombero' in tablas_existentes:
                    cursor.execute('DELETE FROM "Administracion_jornada_laboral_bombero" WHERE "RUT" = %s', [rut])
                if 'Administracion_excepcion_disponibilidad' in tablas_existentes:
                    cursor.execute('DELETE FROM "Administracion_excepcion_disponibilidad" WHERE "RUT" = %s', [rut])
                if 'Administracion_comunicado' in tablas_existentes:
                    cursor.execute('''
                        UPDATE "Administracion_comunicado"
                        SET "RUT" = (SELECT "RUT" FROM "Administracion_bombero" WHERE "RUT" != %s LIMIT 1)
                        WHERE "RUT" = %s
                    ''', [rut, rut])
                    cursor.execute('DELETE FROM "Administracion_comunicado" WHERE "RUT" = %s', [rut])

                # 9. Eliminar roles Bombero y Aspirante
                cursor.execute('DELETE FROM "Administracion_bombero" WHERE "RUT" = %s', [rut])
                cursor.execute('DELETE FROM "Administracion_aspirante" WHERE "RUT" = %s', [rut])

                # 10. Eliminar registro base en Persona
                cursor.execute('DELETE FROM "Administracion_persona" WHERE "RUT" = %s', [rut])

        return Response({
            "mensaje": f"{nombre_completo} ha sido eliminado del registro oficial exitosamente.",
            "rut": rut
        }, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": f"Error al eliminar integrante: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

# ASCENDER ASPIRANTE A BOMBERO (Pasa de Aspirante a Bombero)
@api_view(['POST'])
def ascender_aspirante(request, rut_bombero=None, **kwargs):
    rut_objetivo = rut_bombero or kwargs.get('rut') or request.data.get('rut')
    if not rut_objetivo:
        return Response({"error": "RUT no proporcionado."}, status=status.HTTP_400_BAD_REQUEST)

    rut_objetivo = formatear_rut(rut_objetivo)
    rango = normalizar_rango(request.data.get('rango', 'Bombero'))
    nivel = request.data.get('nivel', 'Nivel 1')
    fecha_ingreso = request.data.get('fecha_ingreso') or datetime.now().date()

    try:
        persona = Persona.objects.get(rut=rut_objetivo)
    except Persona.DoesNotExist:
        return Response({"error": "Persona no encontrada."}, status=status.HTTP_404_NOT_FOUND)

    aspirante = Aspirante.objects.filter(rut=persona).first()
    if not aspirante:
        return Response({"error": "El integrante no se encuentra registrado como Aspirante."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        with transaction.atomic():
            # 1. Eliminar de la tabla Aspirante
            aspirante.delete()

            # 2. Insertar en la tabla Bombero
            bombero = Bombero.objects.create(
                rut=persona,
                rango=rango,
                nivel=nivel,
                estado=True,
                fecha_ingreso=fecha_ingreso
            )

        return Response({
            "mensaje": f"{persona.nombres} {persona.apellidos} ha sido ascendido a Bombero oficial exitosamente.",
            "rut": persona.rut,
            "rango": bombero.rango,
            "nivel": bombero.nivel
        }, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

# OBTENER Y ACTUALIZAR PERFIL DEL USUARIO
@api_view(['GET', 'POST', 'PUT'])
def obtener_perfil(request):
    rut = None
    if hasattr(request, 'data') and request.data:
        rut = request.data.get('rut')

    # Si no se envía rut explícito en el body, se obtiene desde el token JWT
    if not rut:
        token = obtener_token_de_request(request)
        if token:
            try:
                payload = decodificar_token(token)
                rut = payload.get('rut')
            except Exception:
                pass

    if not rut:
        return Response({"error": "Falta el RUT o token de autenticación"}, status=status.HTTP_400_BAD_REQUEST)
    
    rut = formatear_rut(rut)

    try:
        persona = Persona.objects.get(rut=rut)

        # Si es petición de actualización (PUT o POST con acción actualizar)
        if request.method == 'PUT' or (request.method == 'POST' and request.data.get('accion') == 'actualizar'):
            if 'nombres' in request.data and request.data['nombres']:
                persona.nombres = str(request.data['nombres']).strip()
            if 'apellidos' in request.data and request.data['apellidos']:
                persona.apellidos = str(request.data['apellidos']).strip()
            if 'correo' in request.data:
                persona.correo = str(request.data['correo']).strip()
            if 'telefono' in request.data:
                persona.telefono = str(request.data['telefono']).strip()
            if 'direccion' in request.data:
                persona.direccion = str(request.data['direccion']).strip()
            persona.save()

        # Determinar rol y datos operativos
        bombero = Bombero.objects.filter(rut=persona).first()
        aspirante = Aspirante.objects.filter(rut=persona).first() if not bombero else None

        tipo_usuario = "Bombero" if bombero else ("Aspirante" if aspirante else "Personal")
        rango = normalizar_rango(bombero.rango) if bombero else (tipo_usuario)
        nivel = bombero.nivel if bombero else None
        fecha_ingreso = None
        if bombero and bombero.fecha_ingreso:
            fecha_ingreso = str(bombero.fecha_ingreso)
        elif aspirante and aspirante.fecha_ingreso:
            fecha_ingreso = str(aspirante.fecha_ingreso)

        return Response({
            "mensaje": "Perfil obtenido correctamente",
            "rut": persona.rut,
            "nombres": persona.nombres,
            "apellidos": persona.apellidos,
            "nombre": persona.nombres,
            "apellido": persona.apellidos,
            "correo": persona.correo,
            "telefono": persona.telefono,
            "direccion": persona.direccion,
            "rango": rango,
            "nivel": nivel,
            "fecha_ingreso": fecha_ingreso,
            "tipo_usuario": tipo_usuario
        }, status=status.HTTP_200_OK)

    except Persona.DoesNotExist:
        return Response({"error": "Usuario no encontrado"}, status=status.HTTP_404_NOT_FOUND)

@api_view(['PUT', 'POST'])
def actualizar_perfil(request):
    """Alias explícito para actualizar datos del perfil personal."""
    return obtener_perfil(request)

# INICIO DE SESIÓN CON JWT
@api_view(['POST'])
def inicio_sesion(request):
    rut = request.data.get('rut')
    contraseña = request.data.get('contraseña')

    if not rut or not contraseña:
        return Response(
            {"error": "Debe proporcionar RUT y contraseña"},
            status=status.HTTP_400_BAD_REQUEST
        )

    if not validar_rut(rut):
        return Response(
            {"error": "El RUT ingresado no es válido"},
            status=status.HTTP_400_BAD_REQUEST
        )

    rut = formatear_rut(rut)

    try:
        persona = Persona.objects.get(rut=rut)

        if not check_password(contraseña, persona.contraseña):
            return Response(
                {"error": "RUT o contraseña incorrectos"},
                status=status.HTTP_401_UNAUTHORIZED
            )

        bombero = Bombero.objects.filter(rut=persona).first()
        if bombero:
            tokens = generar_tokens(persona, bombero=bombero)
            return Response(
                {
                    "mensaje": "Inicio de sesión exitoso",
                    "access_token": tokens["access_token"],
                    "refresh_token": tokens["refresh_token"],
                    "token": tokens["access_token"],
                    "expires_in": tokens["expires_in"],
                    "token_type": "Bearer",
                    "tipo_usuario": "Bombero",
                    "rut": persona.rut,
                    "nombre": persona.nombres,
                    "apellido": persona.apellidos,
                    "nombres": persona.nombres,
                    "apellidos": persona.apellidos,
                    "correo": persona.correo,
                    "telefono": persona.telefono,
                    "direccion": persona.direccion,
                    "rango": normalizar_rango(bombero.rango),
                    "nivel": bombero.nivel
                },
                status=status.HTTP_200_OK
            )

        aspirante = Aspirante.objects.filter(rut=persona).first()
        if aspirante:
            tokens = generar_tokens(persona, aspirante=aspirante)
            return Response(
                {
                    "mensaje": "Inicio de sesión exitoso",
                    "access_token": tokens["access_token"],
                    "refresh_token": tokens["refresh_token"],
                    "token": tokens["access_token"],
                    "expires_in": tokens["expires_in"],
                    "token_type": "Bearer",
                    "tipo_usuario": "Aspirante",
                    "rut": persona.rut,
                    "nombre": persona.nombres,
                    "apellido": persona.apellidos,
                    "nombres": persona.nombres,
                    "apellidos": persona.apellidos,
                    "correo": persona.correo,
                    "telefono": persona.telefono,
                    "direccion": persona.direccion
                },
                status=status.HTTP_200_OK
            )

        else:
            return Response(
                {"error": "La persona no tiene una cuenta habilitada"},
                status=status.HTTP_403_FORBIDDEN
            )

    except Persona.DoesNotExist:
        return Response(
            {"error": "RUT o contraseña incorrectos"},
            status=status.HTTP_401_UNAUTHORIZED
        )

# REFRESCAR TOKEN JWT
@api_view(['POST'])
def refrescar_token(request):
    refresh_token = request.data.get('refresh_token')
    if not refresh_token:
        return Response(
            {"error": "Debe proporcionar el refresh_token"},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        payload = decodificar_token(refresh_token)
        if payload.get('token_type') != 'refresh':
            return Response(
                {"error": "El token proporcionado no es un refresh_token válido"},
                status=status.HTTP_400_BAD_REQUEST
            )

        rut = payload.get('rut')
        try:
            persona = Persona.objects.get(rut=rut)
        except Persona.DoesNotExist:
            return Response(
                {"error": "Usuario asociado al token no existe"},
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception:
            persona = Persona(rut=rut)

        tokens = generar_tokens(persona)

        return Response({
            "mensaje": "Token renovado con éxito",
            "access_token": tokens["access_token"],
            "refresh_token": tokens["refresh_token"],
            "token": tokens["access_token"],
            "expires_in": tokens["expires_in"],
            "token_type": "Bearer"
        }, status=status.HTTP_200_OK)

    except jwt.ExpiredSignatureError:
        return Response(
            {"error": "La sesión ha expirado por completo. Por favor ingresa nuevamente."},
            status=status.HTTP_401_UNAUTHORIZED
        )
    except (jwt.InvalidTokenError, Persona.DoesNotExist):
        return Response(
            {"error": "Token de actualización inválido o usuario inexistente"},
            status=status.HTTP_401_UNAUTHORIZED
        )

# VERIFICAR TOKEN JWT
@api_view(['GET', 'POST'])
def verificar_token(request):
    token = None
    if request.method == 'POST' and hasattr(request, 'data'):
        token = request.data.get('token')
    if not token:
        token = obtener_token_de_request(request)

    if not token:
        return Response(
            {"valido": False, "error": "Token JWT no proporcionado"},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        payload = decodificar_token(token)
        return Response({
            "valido": True,
            "usuario": {
                "rut": payload.get('rut'),
                "nombre": payload.get('nombres'),
                "apellido": payload.get('apellidos'),
                "correo": payload.get('correo'),
                "tipo_usuario": payload.get('tipo_usuario'),
                "rango": payload.get('rango'),
                "nivel": payload.get('nivel')
            }
        }, status=status.HTTP_200_OK)
    except jwt.ExpiredSignatureError:
        return Response(
            {"valido": False, "error": "Token expirado"},
            status=status.HTTP_401_UNAUTHORIZED
        )
    except jwt.InvalidTokenError:
        return Response(
            {"valido": False, "error": "Token inválido"},
            status=status.HTTP_401_UNAUTHORIZED
        )

# VALIDAR COMPLEJIDAD DE CONTRASEÑA
def validar_complejidad_contraseña(password):
    """
    Valida que la contraseña cumpla los requisitos de seguridad:
    - Mínimo 8 caracteres
    - Al menos una letra mayúscula
    - Al menos una letra minúscula
    - Al menos un número
    """
    if not password or len(password) < 8:
        return False, "La contraseña debe tener al menos 8 caracteres"
    if not re.search(r'[A-Z]', password):
        return False, "La contraseña debe incluir al menos una letra mayúscula"
    if not re.search(r'[a-z]', password):
        return False, "La contraseña debe incluir al menos una letra minúscula"
    if not re.search(r'[0-9]', password):
        return False, "La contraseña debe incluir al menos un número"
    return True, ""

# CAMBIAR CONTRASEÑA
@api_view(['PUT'])
def cambiar_contraseña(request):
    rut = request.data.get('rut')
    contraseña_actual = request.data.get('contraseña_actual')
    nueva_contraseña = request.data.get('nueva_contraseña')

    if not rut or not contraseña_actual or not nueva_contraseña:
        return Response(
            {"error": "Debe proporcionar RUT, contraseña actual y nueva contraseña"},
            status=status.HTTP_400_BAD_REQUEST
        )

    if not validar_rut(rut):
        return Response(
            {"error": "El RUT ingresado no es válido"},
            status=status.HTTP_400_BAD_REQUEST
        )

    valida, msg_error = validar_complejidad_contraseña(nueva_contraseña)
    if not valida:
        return Response(
            {"error": msg_error},
            status=status.HTTP_400_BAD_REQUEST
        )

    rut = formatear_rut(rut)

    try:
        persona = Persona.objects.get(rut=rut)

        if not check_password(contraseña_actual, persona.contraseña):
            return Response(
                {"error": "La contraseña actual es incorrecta"},
                status=status.HTTP_401_UNAUTHORIZED
            )

        persona.contraseña = make_password(nueva_contraseña)
        persona.save()

        return Response(
            {"mensaje": "Contraseña cambiada correctamente"},
            status=status.HTTP_200_OK
        )

    except Persona.DoesNotExist:
        return Response({"error": "Usuario no encontrado"}, status=status.HTTP_404_NOT_FOUND)

# SOLICITAR RECUPERACIÓN DE CONTRASEÑA
@api_view(['POST'])
def solicitar_recuperacion(request):
    correo = request.data.get('correo')
    rut = request.data.get('rut')

    if not correo:
        return Response(
            {"error": "Debe ingresar el correo electrónico registrado"},
            status=status.HTTP_400_BAD_REQUEST
        )

    correo_limpio = str(correo).strip().lower()

    # Buscar persona por correo (o correo y rut si ambos fueron provistos)
    personas = Persona.objects.filter(correo__iexact=correo_limpio)
    if rut:
        rut_str = str(rut).strip()
        rut_formateado = formatear_rut(rut_str) if validar_rut(rut_str) else rut_str
        personas = personas.filter(rut=rut_formateado)

    persona = personas.first()

    if not persona:
        return Response(
            {"error": "No se encontró ninguna cuenta asociada a este correo electrónico."},
            status=status.HTTP_404_NOT_FOUND
        )

    try:
        # Generar código numérico de 6 dígitos
        codigo = f"{random.randint(100000, 999999)}"

        # Invalidar códigos anteriores no utilizados de esta persona
        RecuperacionContraseña.objects.filter(persona=persona, usado=False).update(usado=True)

        # Crear nuevo registro usando el modelo RecuperacionContraseña
        RecuperacionContraseña.objects.create(
            persona=persona,
            codigo=codigo
        )

        # Enviar correo vía API HTTP con Resend o Brevo
        nombre_destinatario = f"{persona.nombres} {persona.apellidos}".strip()
        resultado_envio = enviar_codigo_recuperacion(
            destinatario_correo=persona.correo,
            nombre_destinatario=nombre_destinatario,
            codigo=codigo
        )

        if resultado_envio.get("exito"):
            return Response(
                {
                    "mensaje": f"Se ha enviado un código de verificación de 6 dígitos a {persona.correo}.",
                    "correo": persona.correo,
                    "nombre_usuario": nombre_destinatario,
                    "proveedor": resultado_envio.get("proveedor")
                },
                status=status.HTTP_200_OK
            )

        # Si no hay credenciales configuradas en .env o estamos en entorno de desarrollo/prueba
        if resultado_envio.get("sin_configurar"):
            return Response(
                {
                    "mensaje": f"Código generado ({codigo}) para {persona.correo}. No se configuraron claves de Resend o Brevo en .env (código impreso en consola del servidor).",
                    "correo": persona.correo,
                    "nombre_usuario": nombre_destinatario,
                    "advertencia_dev": True,
                    "codigo_dev": codigo
                },
                status=status.HTTP_200_OK
            )

        # Si el envío falló con error de la API
        error_servicio = resultado_envio.get("error", "Error al procesar el envío de correo")
        if getattr(settings, 'DEBUG', False):
            return Response(
                {
                    "mensaje": f"Código generado ({codigo}). La API de correo reportó: {error_servicio}",
                    "correo": persona.correo,
                    "nombre_usuario": nombre_destinatario,
                    "advertencia_dev": True,
                    "codigo_dev": codigo
                },
                status=status.HTTP_200_OK
            )

        return Response(
            {"error": f"Error al enviar el correo con el código: {error_servicio}"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

    except Exception as e:
        return Response(
            {"error": f"Error interno al generar código de recuperación: {str(e)}"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

# CAMBIAR CONTRASEÑA RECUPERADA
@api_view(['POST', 'PUT'])
def cambiar_contraseña_recuperada(request):
    correo = request.data.get('correo')
    rut = request.data.get('rut')
    codigo = request.data.get('codigo')
    nueva_contraseña = request.data.get('nueva_contraseña')
    confirmar_contraseña = request.data.get('confirmar_contraseña')

    if not codigo or not nueva_contraseña:
        return Response(
            {"error": "Debe proporcionar el código de verificación y la nueva contraseña"},
            status=status.HTTP_400_BAD_REQUEST
        )

    if not correo and not rut:
        return Response(
            {"error": "Debe proporcionar su correo o RUT registrado"},
            status=status.HTTP_400_BAD_REQUEST
        )

    codigo_limpio = str(codigo).strip()
    if len(codigo_limpio) != 6 or not codigo_limpio.isdigit():
        return Response(
            {"error": "El código debe contener exactamente 6 dígitos numéricos"},
            status=status.HTTP_400_BAD_REQUEST
        )

    valida, msg_error = validar_complejidad_contraseña(nueva_contraseña)
    if not valida:
        return Response(
            {"error": msg_error},
            status=status.HTTP_400_BAD_REQUEST
        )

    if confirmar_contraseña is not None and nueva_contraseña != confirmar_contraseña:
        return Response(
            {"error": "La nueva contraseña y su confirmación no coinciden"},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        persona = None
        if correo:
            correo_limpio = str(correo).strip().lower()
            persona = Persona.objects.filter(correo__iexact=correo_limpio).first()

        if not persona and rut:
            rut_str = str(rut).strip()
            rut_formateado = formatear_rut(rut_str) if validar_rut(rut_str) else rut_str
            persona = Persona.objects.filter(rut=rut_formateado).first() or Persona.objects.filter(rut=rut_str).first()

        if not persona:
            return Response({"error": "Usuario no encontrado"}, status=status.HTTP_404_NOT_FOUND)

        # Buscar el último código de recuperación válido y no usado
        recuperacion = RecuperacionContraseña.objects.filter(
            persona=persona,
            codigo=codigo_limpio,
            usado=False
        ).order_by('-fecha_creacion').first()

        if recuperacion is None:
            return Response(
                {"error": "El código de verificación es incorrecto o ya fue utilizado."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not recuperacion.valido():
            return Response(
                {"error": "El código de verificación ha expirado (validez de 10 minutos). Solicita uno nuevo."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Actualizar contraseña con hash seguro (Argon2 según settings)
        persona.contraseña = make_password(nueva_contraseña)
        persona.save()

        # Marcar código como usado para evitar reutilizaciones
        recuperacion.usado = True
        recuperacion.save()

        return Response(
            {"mensaje": "Contraseña restablecida exitosamente. Ya puedes iniciar sesión con tu nueva contraseña."},
            status=status.HTTP_200_OK
        )

    except Exception as e:
        return Response(
            {"error": f"Error interno al restablecer contraseña: {str(e)}"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

# LISTAR PERSONAL (Bomberos y Aspirantes combinados)
@api_view(['GET'])
def listar_personal(request):
    try:
        data = []

        # 1. Obtener Bomberos oficiales
        bomberos = Bombero.objects.select_related('rut').all().order_by('rut__nombres')
        for b in bomberos:
            persona = b.rut
            data.append({
                "rut": persona.rut,
                "nombres": persona.nombres,
                "apellidos": persona.apellidos,
                "nombre": f"{persona.nombres} {persona.apellidos}".strip(),
                "telefono": persona.telefono or "",
                "correo": persona.correo or "",
                "direccion": persona.direccion or "",
                "rango": normalizar_rango(b.rango),
                "nivel": b.nivel or "Operativo",
                "tipo_usuario": "Bombero",
                "fecha_ingreso": str(b.fecha_ingreso) if b.fecha_ingreso else "",
                "ingreso": str(b.fecha_ingreso) if b.fecha_ingreso else "",
                "estado": "activo" if b.estado else "inactivo",
                "regimen": "5x2",
                "disponibilidad": "disponible" if b.estado else "libre"
            })

        # 2. Obtener Aspirantes (en formación)
        aspirantes = Aspirante.objects.select_related('rut').all().order_by('rut__nombres')
        for a in aspirantes:
            persona = a.rut
            data.append({
                "rut": persona.rut,
                "nombres": persona.nombres,
                "apellidos": persona.apellidos,
                "nombre": f"{persona.nombres} {persona.apellidos}".strip(),
                "telefono": persona.telefono or "",
                "correo": persona.correo or "",
                "direccion": persona.direccion or "",
                "rango": "Aspirante",
                "nivel": "En formación",
                "tipo_usuario": "Aspirante",
                "fecha_ingreso": str(a.fecha_ingreso) if a.fecha_ingreso else "",
                "ingreso": str(a.fecha_ingreso) if a.fecha_ingreso else "",
                "estado": "activo" if getattr(a, 'estado', True) else "inactivo",
                "regimen": "5x2",
                "disponibilidad": "disponible" if getattr(a, 'estado', True) else "libre"
            })

        return Response(data, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

# NOTICIAS
def tiene_permiso_noticias(rut_bombero):
    if not rut_bombero:
        return False, None
    bombero = Bombero.objects.filter(rut__rut=rut_bombero).first()
    if not bombero:
        return False, None
    
    rango_actual = (bombero.rango or "").lower().strip()
    autorizado = any(rol in rango_actual for rol in ROLES_AUTORIZADOS_NOTICIAS)
    return autorizado, bombero

@api_view(["GET"])
def listar_noticias(request):
    try:
        noticias = Noticias.objects.select_related('bombero__rut').all().order_by('-id_noticias')
        
        data = []
        for n in noticias:
            persona = n.bombero.rut
            autor_nombre = f"{persona.nombres} {persona.apellidos}"
            
            data.append({
                "id": n.id_noticias,
                "titulo": n.titulo_Noticia,
                "cuerpo": n.cuerpo,
                "resumen": n.cuerpo,
                "categoria": n.categoria or "General",
                "foto": n.foto,
                "fecha": n.fecha_publicacion.strftime("%Y-%m-%d") if n.fecha_publicacion else "",
                "autor": autor_nombre,
                "rut_autor": persona.rut
            })
            
        return Response(data, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

def _extraer_foto_noticia(request):
    archivo = None
    if hasattr(request, "FILES"):
        archivo = request.FILES.get("foto") or request.FILES.get("archivo")
    if archivo:
        raw = archivo.read()
        if len(raw) > 8 * 1024 * 1024:
            raise ValueError("La imagen supera el límite máximo permitido de 8 MB.")
        mime = (
            getattr(archivo, "content_type", None)
            or mimetypes.guess_type(archivo.name or "")[0]
            or "image/jpeg"
        )
        b64 = base64.b64encode(raw).decode("ascii")
        return True, f"data:{mime};base64,{b64}"

    if hasattr(request, "data") and "foto" in request.data:
        val = request.data.get("foto")
        if val is None or str(val).strip() == "":
            return True, None
        return True, str(val).strip()

    return False, None


@api_view(["POST"])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def crear_noticia(request):
    try:
        data = request.data
        rut_bombero = data.get("rut")
        
        autorizado, bombero = tiene_permiso_noticias(rut_bombero)
        if not autorizado:
            return Response(
                {"error": "No tienes los permisos requeridos para publicar noticias."},
                status=status.HTTP_403_FORBIDDEN
            )

        titulo = data.get("titulo")
        cuerpo = data.get("cuerpo")
        categoria = data.get("categoria", "General")
        try:
            _, foto = _extraer_foto_noticia(request)
        except ValueError as err_foto:
            return Response({"error": str(err_foto)}, status=status.HTTP_400_BAD_REQUEST)

        if not titulo or not cuerpo:
            return Response(
                {"error": "El título y el cuerpo son obligatorios."},
                status=status.HTTP_400_BAD_REQUEST
            )

        nueva_noticia = Noticias.objects.create(
            bombero=bombero,
            titulo_Noticia=titulo,
            cuerpo=cuerpo,
            categoria=categoria,
            foto=foto
        )

        return Response(
            {"mensaje": "Noticia publicada con éxito.", "id": nueva_noticia.id_noticias},
            status=status.HTTP_201_CREATED
        )
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(["DELETE"])
def eliminar_noticia(request, id_noticia):
    try:
        rut_solicitante = request.query_params.get("rut") or request.data.get("rut")
        
        autorizado, _ = tiene_permiso_noticias(rut_solicitante)
        if not autorizado:
            return Response(
                {"error": "No tienes permisos para eliminar comunicados oficiales."},
                status=status.HTTP_403_FORBIDDEN
            )

        noticia = Noticias.objects.filter(id_noticias=id_noticia).first()
        if not noticia:
            return Response({"error": "La noticia no existe."}, status=status.HTTP_404_NOT_FOUND)

        noticia.delete()
        return Response({"mensaje": "Noticia eliminada correctamente."}, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(["PUT"])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def editar_noticia(request, id_noticia):
    try:
        rut_solicitante = request.data.get("rut")
        
        autorizado, _ = tiene_permiso_noticias(rut_solicitante)
        if not autorizado:
            return Response(
                {"error": "No tienes permisos para editar comunicados oficiales."},
                status=status.HTTP_403_FORBIDDEN
            )

        noticia = Noticias.objects.filter(id_noticias=id_noticia).first()
        if not noticia:
            return Response({"error": "La noticia no existe."}, status=status.HTTP_404_NOT_FOUND)

        titulo = request.data.get("titulo")
        cuerpo = request.data.get("cuerpo")
        categoria = request.data.get("categoria", "General")
        try:
            foto_provista, foto = _extraer_foto_noticia(request)
        except ValueError as err_foto:
            return Response({"error": str(err_foto)}, status=status.HTTP_400_BAD_REQUEST)

        if titulo:
            noticia.titulo_Noticia = titulo
        if cuerpo:
            noticia.cuerpo = cuerpo
        noticia.categoria = categoria
        if foto_provista:
            noticia.foto = foto

        noticia.save()

        return Response({"mensaje": "Noticia editada correctamente."}, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

# POSTULACIONES
POSTULACION_MAX_BYTES = 5 * 1024 * 1024  # 5 MB
POSTULACION_EXTENSIONES = {".pdf", ".jpg", ".jpeg", ".png"}
POSTULACION_CAMPOS_ARCHIVO = {
    "cedula": ("doc_cedula", "doc_cedula_mime", "doc_cedula_contenido"),
    "antecedentes": ("doc_antecedentes", "doc_antecedentes_mime", "doc_antecedentes_contenido"),
    "salud": ("doc_salud", "doc_salud_mime", "doc_salud_contenido"),
}


def _procesar_archivo_postulacion(request, clave_file, clave_nombre):
    archivo_obj = request.FILES.get(clave_file) if hasattr(request, "FILES") else None
    if archivo_obj:
        nombre = str(archivo_obj.name or clave_file).strip()[:255]
        dot_idx = nombre.rfind(".")
        ext = nombre[dot_idx:].lower() if dot_idx != -1 else ""
        if ext and ext not in POSTULACION_EXTENSIONES:
            return None, None, None, "Solo se permiten archivos PDF, JPG o PNG."
        raw = archivo_obj.read()
        if len(raw) > POSTULACION_MAX_BYTES:
            return None, None, None, "Uno de los archivos supera el máximo permitido de 5 MB."
        mime = (
            getattr(archivo_obj, "content_type", None)
            or mimetypes.guess_type(nombre)[0]
            or "application/octet-stream"
        )
        contenido = base64.b64encode(raw).decode("ascii")
        return nombre, mime[:120], contenido, None

    nombre_fallback = str(request.data.get(clave_nombre) or "").strip()[:255]
    return nombre_fallback, None, None, None


@api_view(['POST'])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def postular(request):
    try:
        data = request.data
        rut = data.get('rut')
        if not rut or not validar_rut(rut):
            return Response({"error": "RUT inválido."}, status=status.HTTP_400_BAD_REQUEST)
        
        rut = formatear_rut(rut)

        if Persona.objects.filter(rut=rut).exists():
            return Response({"error": "Este RUT ya pertenece a un integrante registrado."}, status=status.HTTP_400_BAD_REQUEST)

        if Postulacion.objects.filter(rut=rut, estado="PENDIENTE").exists():
            return Response({"error": "Ya tienes una postulación en proceso de revisión."}, status=status.HTTP_400_BAD_REQUEST)

        ced_nom, ced_mime, ced_cont, err_ced = _procesar_archivo_postulacion(request, "archivo_cedula", "doc_cedula")
        if err_ced:
            return Response({"error": f"Cédula: {err_ced}"}, status=status.HTTP_400_BAD_REQUEST)

        ant_nom, ant_mime, ant_cont, err_ant = _procesar_archivo_postulacion(request, "archivo_antecedentes", "doc_antecedentes")
        if err_ant:
            return Response({"error": f"Antecedentes: {err_ant}"}, status=status.HTTP_400_BAD_REQUEST)

        sal_nom, sal_mime, sal_cont, err_sal = _procesar_archivo_postulacion(request, "archivo_salud", "doc_salud")
        if err_sal:
            return Response({"error": f"Examen de salud: {err_sal}"}, status=status.HTTP_400_BAD_REQUEST)

        codigo = f"POST-{datetime.now().year}-{uuid.uuid4().hex[:6].upper()}"

        postulacion = Postulacion.objects.create(
            codigo=codigo,
            rut=rut,
            nombre_completo=data.get('nombre_completo'),
            correo=data.get('correo'),
            telefono=data.get('telefono'),
            numero_documento=data.get('numero_documento'),
            fecha_nacimiento=data.get('fecha_nacimiento'),
            motivacion=data.get('motivacion'),
            doc_cedula=ced_nom,
            doc_cedula_mime=ced_mime,
            doc_cedula_contenido=ced_cont,
            doc_antecedentes=ant_nom,
            doc_antecedentes_mime=ant_mime,
            doc_antecedentes_contenido=ant_cont,
            doc_salud=sal_nom,
            doc_salud_mime=sal_mime,
            doc_salud_contenido=sal_cont,
        )

        return Response({
            "mensaje": "Postulación recibida con éxito.",
            "codigo": postulacion.codigo
        }, status=status.HTTP_201_CREATED)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
def listar_postulaciones(request):
    try:
        rut_solicitante = request.query_params.get('rut')
        if not tiene_permiso_administrativo(rut_solicitante):
            return Response({"error": "No tienes privilegios para ver postulaciones."}, status=status.HTTP_403_FORBIDDEN)

        postulaciones = (
            Postulacion.objects.defer(
                'doc_cedula_contenido',
                'doc_antecedentes_contenido',
                'doc_salud_contenido',
            )
            .annotate(
                tiene_cedula=Case(
                    When(Q(doc_cedula_contenido__isnull=False) & ~Q(doc_cedula_contenido=''), then=Value(True)),
                    default=Value(False),
                    output_field=BooleanField(),
                ),
                tiene_antecedentes=Case(
                    When(Q(doc_antecedentes_contenido__isnull=False) & ~Q(doc_antecedentes_contenido=''), then=Value(True)),
                    default=Value(False),
                    output_field=BooleanField(),
                ),
                tiene_salud=Case(
                    When(Q(doc_salud_contenido__isnull=False) & ~Q(doc_salud_contenido=''), then=Value(True)),
                    default=Value(False),
                    output_field=BooleanField(),
                ),
            )
            .order_by('-fecha_postulacion', '-id_postulacion')
        )
        resultado = []
        for p in postulaciones:
            docs_count = sum(1 for d in [p.doc_cedula, p.doc_antecedentes, p.doc_salud] if d)
            resultado.append({
                "id": p.codigo,
                "db_id": p.id_postulacion,
                "rut": p.rut,
                "nombre": p.nombre_completo,
                "correo": p.correo,
                "telefono": p.telefono,
                "numero_documento": p.numero_documento,
                "fecha_nacimiento": str(p.fecha_nacimiento),
                "fecha": str(p.fecha_postulacion),
                "motivacion": p.motivacion,
                "estado": p.estado.lower(),
                "docs": docs_count,
                "archivos": {
                    "cedula": {
                        "nombre": p.doc_cedula or "",
                        "mime": p.doc_cedula_mime or "",
                        "disponible": bool(p.tiene_cedula),
                    },
                    "antecedentes": {
                        "nombre": p.doc_antecedentes or "",
                        "mime": p.doc_antecedentes_mime or "",
                        "disponible": bool(p.tiene_antecedentes),
                    },
                    "salud": {
                        "nombre": p.doc_salud or "",
                        "mime": p.doc_salud_mime or "",
                        "disponible": bool(p.tiene_salud),
                    },
                }
            })

        return Response(resultado, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@xframe_options_exempt
@api_view(['GET'])
def ver_archivo_postulacion(request, id_postulacion, tipo_doc):
    rut_solicitante = request.query_params.get('rut')
    if not rut_solicitante and getattr(request, "user", None) is not None:
        rut_solicitante = getattr(request.user, "rut", None)
    if not tiene_permiso_administrativo(rut_solicitante):
        return Response({"error": "No tienes privilegios para ver estos archivos."}, status=status.HTTP_403_FORBIDDEN)

    campos = POSTULACION_CAMPOS_ARCHIVO.get(tipo_doc)
    if not campos:
        return Response({"error": "Tipo de documento no válido."}, status=status.HTTP_400_BAD_REQUEST)

    campo_nombre, campo_mime, campo_contenido = campos
    post = (
        Postulacion.objects.only("id_postulacion", campo_nombre, campo_mime, campo_contenido)
        .filter(id_postulacion=id_postulacion)
        .first()
    )
    if not post:
        return Response({"error": "Postulación no encontrada."}, status=status.HTTP_404_NOT_FOUND)

    contenido_b64 = getattr(post, campo_contenido, None)
    if not contenido_b64:
        return Response({"error": "El archivo adjunto no está disponible."}, status=status.HTTP_404_NOT_FOUND)

    try:
        raw = base64.b64decode(contenido_b64)
    except Exception:
        return Response({"error": "No se pudo decodificar el archivo."}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    descargar = request.query_params.get("download") in ("1", "true", "si")
    disposicion = "attachment" if descargar else "inline"
    nombre = (getattr(post, campo_nombre, None) or f"{tipo_doc}_{id_postulacion}").replace('"', "")
    content_type = getattr(post, campo_mime, None) or mimetypes.guess_type(nombre)[0] or "application/octet-stream"

    resp = HttpResponse(raw, content_type=content_type)
    resp["Content-Disposition"] = f'{disposicion}; filename="{nombre}"'
    return resp

@api_view(['PUT'])
def resolver_postulacion(request, id_postulacion):
    """Permite al Capitán o Director Aprobar (convirtiéndolo en Aspirante) o Rechazar"""
    rut_solicitante = request.data.get('rut_solicitante')
    accion = request.data.get('accion')

    if not rut_solicitante:
        return Response({"error": "No se proporcionó el RUT del autorizador."}, status=status.HTTP_400_BAD_REQUEST)

    if not tiene_permiso_administrativo(rut_solicitante):
        return Response({"error": "No tienes permisos administrativos."}, status=status.HTTP_403_FORBIDDEN)

    try:
        post = Postulacion.objects.get(id_postulacion=id_postulacion)

        if accion == 'APROBAR':
            with transaction.atomic():
                post.estado = "APROBADA"
                post.save()

                partes = post.nombre_completo.strip().split(' ')
                nombres = partes[0]
                apellidos = " ".join(partes[1:]) if len(partes) > 1 else ""

                persona, _ = Persona.objects.get_or_create(
                    rut=post.rut,
                    defaults={
                        'nombres': nombres,
                        'apellidos': apellidos,
                        'telefono': post.telefono,
                        'correo': post.correo,
                        'contraseña': make_password(post.rut),
                        'direccion': 'Calama'
                    }
                )

                Aspirante.objects.get_or_create(
                    rut=persona,
                    defaults={
                        'fecha_ingreso': datetime.now().date(),
                        'estado': True
                    }
                )

            return Response({
                "mensaje": f"Postulante {post.nombre_completo} aceptado como Aspirante oficial."
            }, status=status.HTTP_200_OK)

        elif accion == 'RECHAZAR':
            post.estado = "RECHAZADA"
            post.save()
            return Response({"mensaje": "Postulación rechazada."}, status=status.HTTP_200_OK)

        return Response({"error": "Acción no válida."}, status=status.HTTP_400_BAD_REQUEST)

    except Postulacion.DoesNotExist:
        return Response({"error": "Postulación no encontrada."}, status=status.HTTP_404_NOT_FOUND)