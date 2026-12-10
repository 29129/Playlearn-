# PlayLearn

Si puedes estudiarlo, puedes jugarlo. Genera misiones educativas 3D a partir de apuntes o temas. Las decisiones cambian las métricas de un sistema: no son cuestionarios. Demo de ecosistema incluida y claramente identificada.

## Configuración rápida
1. En un proyecto Supabase nuevo, ejecutar `supabase/schema.sql` en SQL Editor.
2. Importar este repositorio a Vercel (framework Vite).
3. Configurar las variables **del servidor** SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, OPENAI_API_KEY y, opcionalmente, OPENAI_MODEL.
4. Desplegar y probar una generación real. Verificar un registro en learning_games y un archivo en playlearn-sources. No publicar claves.
5. Para desarrollo local: npm install, npm run dev (solo frontend demo); usar vercel dev para API y variables locales.

## Alcance
Motor 3D con cuatro temas visuales, tres métricas, cuatro acciones y objetivos medibles. El modelo genera reglas JSON verificadas por el servidor, no código arbitrario. La simulación es didáctica y no una predicción científica. Acepta texto y archivos TXT/MD; PDF no implementado. Sin registro. Archivos privados, RLS y cuota global de 60 generaciones/hora. No introducir datos personales en apuntes. Para producción, añadir controles de abuso y política de retención.

## Verificación
`npm test` comprueba la validación del motor; `npm run build` compila el frontend. No se debe afirmar integración real con Supabase hasta verificarla con credenciales del proyecto.


## Development provenance

This repository is a migration of the PlayLearn Builder Day work from https://github.com/29129/PlayLearn-builder-day/commit/43bd530f65c3523218141f2380d6fe166ac6fb65. The original repository was created shortly before the official start according to the participant; the original commit history is retained there for host review. This migration does not establish eligibility; the organizer must confirm whether the entry is accepted.
