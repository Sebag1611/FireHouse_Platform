from django.test import TestCase
from rest_framework.test import APIClient

from Administracion.models import Bombero, Persona


class CursoCreadorSerializerTestCase(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.persona = Persona.objects.create(
            rut="33333333-3",
            nombres="Ivan",
            apellidos="Villagra Pacan",
            telefono="+56933333333",
            correo="capitan@terceracalama.cl",
            contraseña="hash",
            direccion="Calama",
        )
        self.bombero = Bombero.objects.create(
            rut=self.persona,
            rango="Capitán",
            nivel="Nivel 5",
            estado=True,
        )

    def test_crear_y_listar_curso_incluye_nombre_creador(self):
        res_crear = self.client.post(
            "/api/Operacion/Cursos/crear/",
            {
                "nombre": "Rescate Vehicular",
                "fecha": "2026-12-01T10:00:00Z",
                "cupos": 6,
                "estado": "ABIERTO",
                "oficial_a_cargo": self.persona.rut,
            },
            format="json",
        )
        self.assertEqual(res_crear.status_code, 201)
        data_creado = res_crear.json()["data"]
        self.assertEqual(data_creado["oficial_nombre"], "Ivan Villagra Pacan")
        self.assertEqual(data_creado["oficial_rango"], "Capitán")

        res_listar = self.client.get("/api/Operacion/cursos/")
        self.assertEqual(res_listar.status_code, 200)
        self.assertEqual(res_listar.json()[0]["oficial_nombre"], "Ivan Villagra Pacan")
        self.assertEqual(res_listar.json()[0]["oficial_rango"], "Capitán")

    def test_resumen_emergencias_suma_al_emitir(self):
        # 1. Resumen inicial conserva las cifras base de 2026 (233)
        res_inicial = self.client.get("/api/Operacion/emergencias/resumen/?anio=2026")
        self.assertEqual(res_inicial.status_code, 200)
        self.assertEqual(res_inicial.json()["total"], 233)

        # 2. Emitir emergencia de Incendio (10-0)
        res_inc = self.client.post(
            "/api/Operacion/emergencias/crear/",
            {
                "claveTipo": "10-0",
                "nombreTipo": "Incendio Estructural",
                "sector": "Sector Centro",
                "descripcion": "Fuego en bodega",
                "unidades": [],
                "personal": [],
            },
            format="json",
        )
        self.assertEqual(res_inc.status_code, 201)

        # 3. Emitir emergencia de Rescate (10-4) desde asistencias completas
        res_resc = self.client.post(
            "/api/Operacion/asistencias/crear/",
            {
                "tipos": ["Emergencia"],
                "clave": "10-4",
                "nombreClave": "Rescate Vehicular",
                "sector": "Ruta 25",
                "unidades": [],
                "personal": [],
            },
            format="json",
        )
        self.assertEqual(res_resc.status_code, 201)

        res_final = self.client.get("/api/Operacion/emergencias/resumen/?anio=2026")
        self.assertEqual(res_final.status_code, 200)
        data = res_final.json()
        self.assertEqual(data["total"], 235)
        desglose = {item["tipo"]: item["cantidad"] for item in data["desglose"]}
        self.assertEqual(desglose["Incendios"], 99)
        self.assertEqual(desglose["Rescate"], 65)
        self.assertEqual(desglose["HazMat"], 39)
        self.assertEqual(desglose["Abastecimiento"], 32)
