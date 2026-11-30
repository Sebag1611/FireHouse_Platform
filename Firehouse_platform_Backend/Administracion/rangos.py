import unicodedata

# Mapa canónico de rangos (clave normalizada sin tildes ni mayúsculas -> nombre oficial en BD)
MAPA_RANGOS_CANONICOS = {
    "bombero": "Bombero",
    "bomberos": "Bombero",
    "voluntario": "Bombero",
    "aspirante": "Aspirante",
    "teniente": "Teniente",
    "teniente 1": "Teniente 1",
    "teniente1": "Teniente 1",
    "teniente primero": "Teniente 1",
    "teniente 1°": "Teniente 1",
    "teniente 1º": "Teniente 1",
    "teniente 2": "Teniente 2",
    "teniente2": "Teniente 2",
    "teniente segundo": "Teniente 2",
    "teniente 2°": "Teniente 2",
    "teniente 2º": "Teniente 2",
    "teniente 3": "Teniente 3",
    "teniente3": "Teniente 3",
    "teniente tercero": "Teniente 3",
    "teniente 3°": "Teniente 3",
    "teniente 3º": "Teniente 3",
    "ayudante 1": "Ayudante 1",
    "ayudante1": "Ayudante 1",
    "ayudante primero": "Ayudante 1",
    "ayudante 2": "Ayudante 2",
    "ayudante2": "Ayudante 2",
    "ayudante segundo": "Ayudante 2",
    "secretario": "Secretario",
    "secretaria": "Secretaria",
    "tesorero": "Tesorero",
    "tesorera": "Tesorera",
    "capitan": "Capitán",
    "director": "Director",
    "directora": "Director",
}


def _clave_rango(valor: str) -> str:
    sin_tildes = "".join(
        c for c in unicodedata.normalize("NFKD", valor) if not unicodedata.combining(c)
    )
    return " ".join(sin_tildes.strip().lower().split())


def normalizar_rango(valor, default="Bombero") -> str:
    """Devuelve el nombre canónico del rango para mantener consistencia en BD y respuestas API."""
    if valor is None:
        return default
    texto = str(valor).strip()
    if not texto:
        return default
    clave = _clave_rango(texto)
    return MAPA_RANGOS_CANONICOS.get(clave, texto)
