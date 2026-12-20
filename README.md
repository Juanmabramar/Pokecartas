# Mi colección Pokémon

Web para registrar mi colección de cartas Pokémon TCG.

- Vista por **colecciones** (expansiones) y por **Pokémon** (Pokédex de 1025).
- **Escáner** con la cámara del móvil: compara la ilustración con las ~20.700 cartas del catálogo mediante una huella de color (funciona en cualquier idioma). Índice en `scan/`, regenerable con `tools/scan/build_index.py`.
- Copias por **idioma**, foto opcional de cada copia.
- **Precios**: raw de mercado (Cardmarket / TCGplayer vía pokemontcg.io) y PSA 8/9/10 estimados a partir del raw.
- **Login con Google** (Firebase): la colección se sincroniza entre dispositivos. Sin login se guarda solo en el navegador.

## Configuración
1. `config.js` ya tiene la configuración del proyecto Firebase `pokecartas-ee4f0`.
2. Copia `firestore.rules` en Firestore → Reglas.
3. Activa GitHub Pages (Settings → Pages → rama `main`, carpeta `/`).

Datos del catálogo: [PokemonTCG/pokemon-tcg-data](https://github.com/PokemonTCG/pokemon-tcg-data). Sprites: [PokeAPI/sprites](https://github.com/PokeAPI/sprites). Pokémon y sus imágenes © Nintendo / Creatures / GAME FREAK / The Pokémon Company; proyecto personal sin ánimo de lucro.
