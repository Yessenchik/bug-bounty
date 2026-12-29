# Diagrams

PlantUML sources (`.puml`) with their exports in `png/` and `svg/`.

| Source | Export | Shows |
|---|---|---|
| `01-system-context.puml` | `system-context` | users and external systems (C4 level 1) |
| `02-use-case.puml` | `use-case` | use cases per role |
| `03-component.puml` | `component` | target architecture, including modules that are not built yet |
| `04-report-workflow.puml` | `report-workflow` | lifecycle of a report |
| `05-data-model.puml` | `data-model` | ER diagram of the current database schema |

The export name is the one after `@startuml`. Render again after a change, from this folder:

```bash
docker run --rm -v "$PWD:/data" -w /data plantuml/plantuml -tpng -o png 05-data-model.puml
docker run --rm -v "$PWD:/data" -w /data plantuml/plantuml -tsvg -o svg 05-data-model.puml
```

**ER diagram:** `backend/src/database/er-diagram.spec.ts` compares the source with the Drizzle schema (tables,
columns, types, keys). It fails in CI when a table changes and the diagram doesn't.
