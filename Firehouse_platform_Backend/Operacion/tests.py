from django.test import TestCase
from rest_framework.test import APIClient

from Administracion.models import Bombero, Persona
from Operacion.models import MaterialMayor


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

    def test_material_mayor_expone_y_actualiza_coordenadas(self):
        MaterialMayor.objects.create(
            id_material="B-3",
            nombre="Bomba 3",
            especialidad="Agua",
            marca="Rosenbauer",
            descripcion="Unidad de agua",
            anio=2022,
            estado="disponible",
        )

        # Listar expone latitud y longitud (inicialmente None)
        res_listar = self.client.get("/api/Operacion/MaterialMayor/listar/")
        self.assertEqual(res_listar.status_code, 200)
        self.assertEqual(len(res_listar.json()), 1)
        self.assertIsNone(res_listar.json()[0]["latitud"])
        self.assertIsNone(res_listar.json()[0]["longitud"])

        # Actualizar coordenadas via endpoint existente de edición parcial
        res_edit = self.client.put(
            "/api/Operacion/MaterialMayor/B-3/editar/",
            {"latitud": -22.4567, "longitud": -68.9237},
            format="json",
        )
        self.assertEqual(res_edit.status_code, 200)
        self.assertAlmostEqual(res_edit.json()["data"]["latitud"], -22.4567, places=4)
        self.assertAlmostEqual(res_edit.json()["data"]["longitud"], -68.9237, places=4)

        # Obtener y Listar devuelven las coordenadas numéricas actualizadas
        res_obtener = self.client.get("/api/Operacion/MaterialMayor/?id_material=B-3")
        self.assertEqual(res_obtener.status_code, 200)
        self.assertAlmostEqual(res_obtener.json()["latitud"], -22.4567, places=4)
        self.assertAlmostEqual(res_obtener.json()["longitud"], -68.9237, places=4)

        res_listar_despues = self.client.get("/api/Operacion/MaterialMayor/listar/")
        self.assertEqual(res_listar_despues.status_code, 200)
        self.assertAlmostEqual(res_listar_despues.json()[0]["latitud"], -22.4567, places=4)
        self.assertAlmostEqual(res_listar_despues.json()[0]["longitud"], -68.9237, places=4)

        # Coordenada fuera de rango falla con 400
        res_invalida = self.client.put(
            "/api/Operacion/MaterialMayor/B-3/editar/",
            {"latitud": -95.0, "longitud": -68.9237},
            format="json",
        )
        self.assertEqual(res_invalida.status_code, 400)

    def test_inscribir_y_desinscribir_curso_expone_ruts_y_bloquea_cerrado(self):
        # 1. Curso con 2 cupos: permite inscribirse y desinscribirse mientras sigue abierto
        res_crear_abierto = self.client.post(
            "/api/Operacion/Cursos/crear/",
            {
                "nombre": "Curso Trauma",
                "fecha": "2026-12-05T10:00:00Z",
                "cupos": 2,
                "estado": "ABIERTO",
                "oficial_a_cargo": self.persona.rut,
            },
            format="json",
        )
        self.assertEqual(res_crear_abierto.status_code, 201)
        id_abierto = res_crear_abierto.json()["data"]["id_curso"]

        res_ins = self.client.post(
            "/api/Operacion/cursos/inscribir/",
            {"id_curso": id_abierto, "rut_bombero": self.persona.rut},
            format="json",
        )
        self.assertEqual(res_ins.status_code, 201)

        # Volver a inscribirse retorna 400 en vez de 500
        res_dup = self.client.post(
            "/api/Operacion/cursos/inscribir/",
            {"id_curso": id_abierto, "rut_bombero": self.persona.rut},
            format="json",
        )
        self.assertEqual(res_dup.status_code, 400)

        res_listar = self.client.get("/api/Operacion/cursos/")
        self.assertEqual(res_listar.status_code, 200)
        curso = res_listar.json()[0]
        self.assertEqual(curso["estado"], "ABIERTO")
        self.assertEqual(curso["inscritos"], ["Ivan Villagra Pacan"])
        self.assertEqual(curso["inscritos_ruts"], [self.persona.rut])

        # Al seguir abierto permite desinscribirse
        res_des = self.client.delete(
            "/api/Operacion/cursos/desinscribir/",
            {"id_curso": id_abierto, "rut_bombero": self.persona.rut},
            format="json",
        )
        self.assertEqual(res_des.status_code, 200)

        # 2. Curso con 1 cupo: al inscribirse se cierra y al desinscribirse vuelve a abrirse
        res_crear_cerrado = self.client.post(
            "/api/Operacion/Cursos/crear/",
            {
                "nombre": "Curso HazMat",
                "fecha": "2026-12-06T10:00:00Z",
                "cupos": 1,
                "estado": "ABIERTO",
                "oficial_a_cargo": self.persona.rut,
            },
            format="json",
        )
        self.assertEqual(res_crear_cerrado.status_code, 201)
        id_cerrado = res_crear_cerrado.json()["data"]["id_curso"]

        res_ins_llena = self.client.post(
            "/api/Operacion/cursos/inscribir/",
            {"id_curso": id_cerrado, "rut_bombero": self.persona.rut},
            format="json",
        )
        self.assertEqual(res_ins_llena.status_code, 201)

        res_des_cerrado = self.client.delete(
            "/api/Operacion/cursos/desinscribir/",
            {"id_curso": id_cerrado, "rut_bombero": self.persona.rut},
            format="json",
        )
        self.assertEqual(res_des_cerrado.status_code, 200)
        self.assertEqual(res_des_cerrado.json()["estado"], "ABIERTO")
