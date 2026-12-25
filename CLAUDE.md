# Project Instructions for AI Agents

This file provides instructions and context for AI coding agents working on this project.

<!-- BEGIN BEADS INTEGRATION v:1 profile:minimal hash:1105d646 -->
## Beads Issue Tracker

This project uses **bd (beads)** for issue tracking. Run `bd prime` to see full workflow context and commands.

### Quick Reference

```bash
bd ready              # Find available work
bd show <id>          # View issue details
bd update <id> --claim  # Claim work
bd close <id>         # Complete work
```

### Rules

- Use `bd` for ALL task tracking — do NOT use TodoWrite, TaskCreate, or markdown TODO lists
- Run `bd prime` for detailed command reference and session close protocol
- Use `bd remember` for persistent knowledge — do NOT use MEMORY.md files

**Architecture in one line:** issues live in a local Dolt DB; sync uses `refs/dolt/data` on your git remote; `.beads/issues.jsonl` is a passive export. See https://github.com/gastownhall/beads/blob/main/docs/core-concepts/sync-concepts.md for details and anti-patterns.

## Agent Context Profiles

The managed Beads block is task-tracking guidance, not permission to override repository, user, or orchestrator instructions.

- **Conservative (default)**: Use `bd` for task tracking. Do not run git commits, git pushes, or Dolt remote sync unless explicitly asked. At handoff, report changed files, validation, and suggested next commands.
- **Minimal**: Keep tool instruction files as pointers to `bd prime`; use the same conservative git policy unless active instructions say otherwise.
- **Team-maintainer**: Only when the repository explicitly opts in, agents may close beads, run quality gates, commit, and push as part of session close. A current "do not commit" or "do not push" instruction still wins.

## Session Completion

This protocol applies when ending a Beads implementation workflow. It is subordinate to explicit user, repository, and orchestrator instructions.

1. **File issues for remaining work** - Create beads for anything that needs follow-up
2. **Run quality gates** (if code changed) - Tests, linters, builds
3. **Update issue status** - Close finished work, update in-progress items
4. **Handle git/sync by active profile**:
   ```bash
   # Conservative/minimal/default: report status and proposed commands; wait for approval.
   git status

   # Team-maintainer opt-in only, unless current instructions forbid it:
   git pull --rebase
   git push
   git status
   ```
5. **Hand off** - Summarize changes, validation, issue status, and any blocked sync/commit/push step

**Critical rules:**
- Explicit user or orchestrator instructions override this Beads block.
- Do not commit or push without clear authority from the active profile or the current user request.
- If a required sync or push is blocked, stop and report the exact command and error.
<!-- END BEADS INTEGRATION -->


## Build & Test

App estática con ES modules (sin paso de build). Comandos de verificación:

```bash
node scripts/check-sw-assets.js   # Verifica que todos los módulos JS estén en sw.js
npm run lint                      # ESLint en src/**/*.js
npm test                          # Playwright E2E (tests/smoke.spec.js, flow.spec.js, regression.spec.js)
```

## Architecture Overview

PWA offline-first de autoexploración y regulación emocional basada en ACT/DBT. Toda la persistencia vive en `localStorage` (sin backend).

- `index.html`, `style.css`, `outfit.css`, `galaxy.js`, `sw.js` (`valores-del-valle-v36`).
- `src/main.js` coordina la inicialización de los módulos (`ui_values`, `bullseye`, `ui_path`, `leaves`, `exposure`, `sos`, `avatar`, `guide`, `achievements`, `notifications`, `offlineIndicator`, `onboarding`, `glossary`, `export`).
- `src/dom.js` centraliza referencias DOM; `src/utils.js` concentra claves `LS`, `toast` y modales accesibles (`attachModalKeyboard`); `src/art.js`, `src/scenes.js` e `src/icons.js` contienen el arte/iconografía SVG en código.

## Conventions & Patterns

- Al añadir un archivo en `src/` o `assets/`, listarlo en `ASSETS` de `sw.js` e incrementar `CACHE_NAME`.
- No reutilizar ni cambiar los `id` de valores en `src/values.js` (ver `VALORES_REVISION.md`).
- Documentos de seguimiento vigentes: `ASSETS_PENDIENTES.md`, `VALORES_REVISION.md` y `DIAGNOSTICO.md`.
- El tono clínico debe ser ACT/DBT en español, sobrio, sin emojis en la UI y respetando `prefers-reduced-motion`.

## Revisiones (Beads)
- Antes de crear una tarea, ejecuta `bd search "<palabras clave>"` (incluye cerradas).
  Si existe, actualizala o reabrela; no crees otra.
- Una revision del proyecto empieza con `bd ready` y `bd list --status=open`, no releyendo todo el codigo.
- Nunca pongas datos personales o sensibles en titulos ni descripciones de tareas.
