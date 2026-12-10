# PlayLearn

Si puedes estudiarlo, puedes jugarlo. Genera misiones educativas 3D a partir de apuntes o temas. Las decisiones tienen consecuencias en el mundo 3D. La demo de la reserva natural se puede jugar sin consumir la API.

## Configuración rápida
1. En un proyecto Supabase nuevo, ejecutar `supabase/schema.sql` en SQL Editor.
2. Importar este repositorio a Vercel (framework Vite).
3. Configurar las variables **del servidor** SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, OPENAI_API_KEY y, opcionalmente, OPENAI_MODEL.
4. Desplegar y probar una generación real. Verificar un registro en learning_games y un archivo en playlearn-sources. No publicar claves.
5. Para desarrollo local: npm install, npm run dev (solo frontend demo); usar vercel dev para API y variables locales.

## Cómo jugar
- Muévete con WASD, flechas o el control táctil. El minimapa muestra tu posición y destaca la próxima estación de la ruta.
- Cuando estés cerca de una estación, pulsa E, toca el botón de interacción o selecciona la estación en el mundo.
- **Entregas:** usa las pistas de los destinos para decidir dónde instalar cada objeto. Puedes llevar uno a la vez. Recoger o probar una entrega consume un turno. Devuelve un objeto en su estación de origen si necesitas liberar el inventario.
- **Experimentación:** activa el banco de pruebas, ajusta la altura y el rozamiento y suelta el carro. Compara las distancias medidas y haz que se detenga en la banda objetivo antes de agotar los ensayos. Es un modelo didáctico con unidades simuladas.
- **Reserva natural y misiones anteriores:** sigue la ruta y cumple sus metas dentro del límite de turnos.

## Alcance
El modelo selecciona y configura una mecánica con reglas JSON que valida el servidor. El acceso es sin registro, con archivos privados, RLS y una cuota global de 60 generaciones por hora.

## Documentos y almacenamiento
- Acepta TXT y Markdown de hasta 20 KB, y PDF de hasta 2 MiB y 20 páginas. Se usan hasta 12 000 caracteres. Los PDF requieren texto seleccionable. Para un escaneo, aplica OCR antes de adjuntarlo. Evita incluir datos personales.
- En un proyecto Supabase existente, ejecuta [la migración de Storage](supabase/migrations/20261210000100_allow_private_pdf_sources.sql) en el SQL Editor. Permite guardar el PDF original en el bucket privado `playlearn-sources` conservando sus permisos. Si el bucket solo admite texto, se guarda el texto extraído y la interfaz informa del formato.
- El runtime PDF requiere Node.js 20.19+, 22.13+ o 24+. La extracción sucede en el servidor y el modelo recibe el texto.

## Verificación
`npm test` comprueba la validación del motor; `npm run build` compila el frontend. No se debe afirmar integración real con Supabase hasta verificarla con credenciales del proyecto.


## Development provenance

Migrated from https://github.com/29129/PlayLearn-builder-day/commit/43bd530f65c3523218141f2380d6fe166ac6fb65, including Codex changes from https://github.com/29129/PlayLearn-builder-day/pull/1 (commit 1e0140c1b021c4c2cb9bebfca8d41f942e6b03a8). The original repository was created shortly before the official start according to the participant; original commit history is retained for host review. Eligibility must be confirmed by the organizer.
