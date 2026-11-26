from datetime import timedelta
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from rest_framework.test import APIClient

from Administracion.models import (
    Bombero,
    Comunicado,
    Encuesta_Guardia,
    Guardia,
    Inscripcion_Guardia,
    Instruccion_Guardia,
    Noticias,
    Persona,
)
from Administracion.views_guardias import _ahora_chile


class GuardiasTurnosAPITestCase(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.p_teniente = Persona.objects.create(
            rut="11111111-1",
            nombres="Jeferson",
            apellidos="Araya",
            telefono="+56911111111",
            correo="tte@terceracalama.cl",
            contraseña="hash",
            direccion="Calama",
        )
        self.b_teniente = Bombero.objects.create(
            rut=self.p_teniente,
            rango="Teniente 1",
            nivel="Nivel 3",
            estado=True,
        )

        self.p_bombero = Persona.objects.create(
            rut="22222222-2",
            nombres="Diego",
            apellidos="Fuentes",
            telefono="+56922222222",
            correo="bombero@terceracalama.cl",
            contraseña="hash",
            direccion="Calama",
        )
        self.b_bombero = Bombero.objects.create(
            rut=self.p_bombero,
            rango="Bombero",
            nivel="Nivel 1",
            estado=True,
        )

        self.hoy = _ahora_chile().date()
        self.manana = self.hoy + timedelta(days=1)

    def test_flujo_completo_guardia(self):
        # 1. Bombero sin rango de mando no puede crear guardia
        res_prohibido = self.client.post(
            "/api/Administracion/guardias/crear/",
            {
                "titulo": "Guardia No Autorizada",
                "fecha_inicio": self.hoy.isoformat(),
                "fecha_fin": self.manana.isoformat(),
                "tipo": "nocturno",
                "rut_creador": self.p_bombero.rut,
                "bloques": [
                    {"fecha": self.hoy.isoformat(), "hora_inicio": "21:30", "hora_fin": "09:30", "cupos": 2}
                ],
            },
            format="json",
        )
        self.assertEqual(res_prohibido.status_code, 403)

        # 2. Fecha término anterior a inicio falla con 400
        res_fecha_mala = self.client.post(
            "/api/Administracion/guardias/crear/",
            {
                "titulo": "Guardia Inválida",
                "fecha_inicio": self.manana.isoformat(),
                "fecha_fin": self.hoy.isoformat(),
                "tipo": "nocturno",
                "rut_creador": self.p_teniente.rut,
                "bloques": [
                    {"fecha": self.hoy.isoformat(), "hora_inicio": "21:30", "hora_fin": "09:30", "cupos": 2}
                ],
            },
            format="json",
        )
        self.assertEqual(res_fecha_mala.status_code, 400)

        # 3. Teniente crea guardia nocturna con 1 bloque (cupo 1) y 2 tareas
        res_crear = self.client.post(
            "/api/Administracion/guardias/crear/",
            {
                "titulo": "Guardia Nocturna Test",
                "descripcion": "Guardia de prueba",
                "fecha_inicio": self.hoy.isoformat(),
                "fecha_fin": self.manana.isoformat(),
                "tipo": "nocturno",
                "encargado_rut": self.p_teniente.rut,
                "rut_creador": self.p_teniente.rut,
                "tareas": ["Revisar B-3", "Limpieza cuartel"],
                "bloques": [
                    {"fecha": self.manana.isoformat(), "hora_inicio": "21:30", "hora_fin": "09:30", "cupos": 1}
                ],
            },
            format="json",
        )
        self.assertEqual(res_crear.status_code, 201)
        planilla = res_crear.json()["data"]
        self.assertEqual(planilla["tipo"], "nocturno")
        self.assertEqual(len(planilla["bloques"]), 1)
        self.assertEqual(len(planilla["tareas"]), 2)
        id_encuesta = planilla["id"]
        id_guardia = planilla["bloques"][0]["id"]
        id_tarea = planilla["tareas"][0]["id"]

        # 3b. No se permite asignar como encargado a alguien que no sea Teniente
        res_encargado_invalido = self.client.post(
            "/api/Administracion/guardias/crear/",
            {
                "titulo": "Guardia Encargado Inválido",
                "fecha_inicio": self.hoy.isoformat(),
                "fecha_fin": self.manana.isoformat(),
                "tipo": "nocturno",
                "encargado_rut": self.p_bombero.rut,
                "rut_creador": self.p_teniente.rut,
                "bloques": [
                    {"fecha": self.manana.isoformat(), "hora_inicio": "21:30", "hora_fin": "09:30", "cupos": 2}
                ],
            },
            format="json",
        )
        self.assertEqual(res_encargado_invalido.status_code, 400)

        # 4. Listar guardias y verificar inicio activo
        res_listar = self.client.get("/api/Administracion/guardias/listar/")
        self.assertEqual(res_listar.status_code, 200)
        self.assertEqual(len(res_listar.json()), 1)

        res_activo = self.client.get("/api/Administracion/guardias/activo/")
        self.assertEqual(res_activo.status_code, 200)
        self.assertTrue(res_activo.json()["activo"])
        self.assertEqual(res_activo.json()["titulo"], "Guardia Nocturna Test")

        # 5. Inscribir bombero llena el cupo (estado -> COMPLETA)
        res_ins = self.client.post(
            "/api/Administracion/guardias/inscribir/",
            {"id_guardia": id_guardia, "rut_bombero": self.p_bombero.rut},
            format="json",
        )
        self.assertEqual(res_ins.status_code, 201)
        self.assertEqual(res_ins.json()["estado"], "COMPLETA")
        self.assertEqual(len(res_ins.json()["anotados"]), 1)

        # Segundo bombero no puede inscribirse si está lleno
        res_ins_lleno = self.client.post(
            "/api/Administracion/guardias/inscribir/",
            {"id_guardia": id_guardia, "rut_bombero": self.p_teniente.rut},
            format="json",
        )
        self.assertEqual(res_ins_lleno.status_code, 400)

        # 6. Desinscribir bombero reabre el bloque (estado -> ABIERTA)
        res_des = self.client.delete(
            "/api/Administracion/guardias/desinscribir/",
            {"id_guardia": id_guardia, "rut_bombero": self.p_bombero.rut},
            format="json",
        )
        self.assertEqual(res_des.status_code, 200)
        self.assertEqual(res_des.json()["estado"], "ABIERTA")
        self.assertEqual(len(res_des.json()["anotados"]), 0)

        # 7. Editar bloque, eliminar tarea y eliminar planilla
        res_edit = self.client.put(
            f"/api/Administracion/guardias/bloque/{id_guardia}/editar/",
            {
                "rut_solicitante": self.p_teniente.rut,
                "fecha": self.manana.isoformat(),
                "hora_inicio": "22:00",
                "hora_fin": "08:00",
                "cupos": 4,
            },
            format="json",
        )
        self.assertEqual(res_edit.status_code, 200)
        self.assertEqual(res_edit.json()["cupos"], 4)

        res_del_tarea = self.client.delete(
            f"/api/Administracion/guardias/tarea/{id_tarea}/eliminar/?rut={self.p_teniente.rut}"
        )
        self.assertEqual(res_del_tarea.status_code, 200)
        self.assertEqual(Instruccion_Guardia.objects.filter(encuesta_id=id_encuesta).count(), 1)

        res_del_planilla = self.client.delete(
            f"/api/Administracion/guardias/{id_encuesta}/eliminar/?rut={self.p_teniente.rut}"
        )
        self.assertEqual(res_del_planilla.status_code, 200)
        self.assertEqual(Encuesta_Guardia.objects.count(), 0)
        self.assertEqual(Guardia.objects.count(), 0)

    def test_comunicados_permisos_subida_y_lectura(self):
        pdf_bytes = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF"
        archivo_bombero = SimpleUploadedFile("protocolo.pdf", pdf_bytes, content_type="application/pdf")

        # 1. Bombero sin rango de mando no puede subir documento (403)
        res_prohibido = self.client.post(
            "/api/Administracion/comunicados/crear/",
            {
                "titulo": "Protocolo Interno",
                "tipo": "Protocolo",
                "descripcion": "Intento sin permiso",
                "rut_creador": self.p_bombero.rut,
                "archivo": archivo_bombero,
            },
            format="multipart",
        )
        self.assertEqual(res_prohibido.status_code, 403)

        # 2. Teniente sí puede subir documento PDF (201)
        archivo_teniente = SimpleUploadedFile("protocolo.pdf", pdf_bytes, content_type="application/pdf")
        res_subida = self.client.post(
            "/api/Administracion/comunicados/crear/",
            {
                "titulo": "Protocolo HazMat",
                "tipo": "Protocolo",
                "descripcion": "Lectura obligatoria para la compañía",
                "rut_creador": self.p_teniente.rut,
                "archivo": archivo_teniente,
            },
            format="multipart",
        )
        self.assertEqual(res_subida.status_code, 201)
        doc_id = res_subida.json()["data"]["id"]
        self.assertTrue(res_subida.json()["data"]["tiene_archivo"])

        # 3. Todos pueden listar y leer/descargar el archivo
        res_listar = self.client.get("/api/Administracion/comunicados/")
        self.assertEqual(res_listar.status_code, 200)
        self.assertEqual(len(res_listar.json()), 1)
        self.assertEqual(res_listar.json()[0]["titulo"], "Protocolo HazMat")

        res_archivo = self.client.get(f"/api/Administracion/comunicados/{doc_id}/archivo/")
        self.assertEqual(res_archivo.status_code, 200)
        self.assertEqual(res_archivo["Content-Type"], "application/pdf")
        self.assertIn("inline", res_archivo["Content-Disposition"])
        self.assertEqual(res_archivo.content, pdf_bytes)

        # 4. Bombero no puede eliminar (403); Teniente sí puede (200)
        res_del_bombero = self.client.delete(
            f"/api/Administracion/comunicados/eliminar/{doc_id}/?rut={self.p_bombero.rut}"
        )
        self.assertEqual(res_del_bombero.status_code, 403)

        res_del_teniente = self.client.delete(
            f"/api/Administracion/comunicados/eliminar/{doc_id}/?rut={self.p_teniente.rut}"
        )
        self.assertEqual(res_del_teniente.status_code, 200)
        self.assertEqual(Comunicado.objects.count(), 0)

    def test_noticias_foto_dispositivo_y_edicion(self):
        data_url = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7+8k0AAAAASUVORK5CYII="
        res_crear = self.client.post(
            "/api/Administracion/noticias/crear/",
            {
                "rut": self.p_teniente.rut,
                "titulo": "Nueva Unidad",
                "cuerpo": "Llegó nueva unidad de rescate",
                "categoria": "Público",
                "foto": data_url,
            },
            format="json",
        )
        self.assertEqual(res_crear.status_code, 201)
        noticia_id = res_crear.json()["id"]

        res_listar = self.client.get("/api/Administracion/noticias/")
        self.assertEqual(res_listar.status_code, 200)
        self.assertEqual(res_listar.json()[0]["foto"], data_url)
        self.assertEqual(res_listar.json()[0]["categoria"], "Público")

        # Quitar foto al editar deja foto en None
        res_editar = self.client.put(
            f"/api/Administracion/noticias/editar/{noticia_id}/",
            {
                "rut": self.p_teniente.rut,
                "titulo": "Nueva Unidad",
                "cuerpo": "Actualizado",
                "categoria": "Público",
                "foto": None,
            },
            format="json",
        )
        self.assertEqual(res_editar.status_code, 200)
        self.assertIsNone(Noticias.objects.get(id_noticias=noticia_id).foto)
