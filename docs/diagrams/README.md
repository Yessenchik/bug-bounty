# Diagrams

Each diagram has an editable source and its exports in `png/` and `svg/`. The export has the name of the source.

| Source | Shows |
|---|---|
| `system-context.drawio` | users and external systems (C4 level 1) |
| `use-case.drawio` | use cases per role |
| `component.drawio` | target architecture; dashed modules are planned or mocked |
| `report-workflow.drawio` | lifecycle of a report |
| `data-model.dbml`, `data-model.drawio` | database schema (ER diagram) |

- **`.drawio`**: open in [app.diagrams.net](https://app.diagrams.net) or the draw.io desktop app.
- **`.dbml`**: import in [dbdiagram.io](https://dbdiagram.io). It also has the enums, notes and delete rules. The
  exported picture comes from `data-model.drawio`, so change both files together.

Export again after a change, from this folder:

```bash
docker run --rm -v "$PWD:/data" -w /data rlespinasse/drawio-desktop-headless -x -f png -s 2 -b 20 -o /data/png/ /data/
docker run --rm -v "$PWD:/data" -w /data rlespinasse/drawio-desktop-headless -x -f svg -b 20 --svg-theme light -o /data/svg/ /data/
```

**ER diagram:** in `data-model`, PK is a primary key, FK a foreign key, UQ a unique value and `?` a column that may be
empty. A dashed line is an optional reference. `backend/src/database/er-diagram.spec.ts` compares both sources with
the Drizzle schema and fails in CI when a table changes and the diagram doesn't.
