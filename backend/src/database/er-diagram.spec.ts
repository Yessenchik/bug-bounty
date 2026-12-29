import { readFileSync } from 'node:fs';
import { is } from 'drizzle-orm';
import { toSnakeCase } from 'drizzle-orm/casing';
import {
  getTableConfig,
  isPgEnum,
  PgTable,
  type PgColumn,
} from 'drizzle-orm/pg-core';
import * as schema from './schema/index.js';

/** T12: the ER diagram in docs/diagrams (DBML and draw.io) matches the schema. */

const read = (file: string) =>
  readFileSync(
    new URL(`../../../docs/diagrams/${file}`, import.meta.url),
    'utf8',
  );
const dbml = read('data-model.dbml');
const drawio = read('data-model.drawio');

const nameOf = (c: PgColumn) => (c.keyAsName ? toSnakeCase(c.name) : c.name);

interface Column {
  name: string;
  type: string;
  required: boolean;
  primary: boolean;
  unique: boolean;
}

const exported = Object.values(schema) as unknown[];
const tables = exported
  .filter((value): value is PgTable => is(value, PgTable))
  .map((table) => getTableConfig(table));

function schemaColumns(table: (typeof tables)[number]): Column[] {
  const composite = new Set(
    table.primaryKeys.flatMap((p) => p.columns.map(nameOf)),
  );
  return table.columns.map((column) => {
    const name = nameOf(column);
    const primary = column.primary || composite.has(name);
    return {
      name,
      type: column
        .getSQLType()
        .replace('timestamp with time zone', 'timestamptz'),
      required: column.notNull || primary,
      primary,
      unique: column.isUnique,
    };
  });
}

function dbmlColumns(body: string): Column[] {
  const composite = /^ {4}\((.+)\) \[pk\]$/m.exec(body)?.[1].split(', ') ?? [];
  return [
    ...body.matchAll(/^ {2}(\w+) ([\w()[\]]+?)(?: \[([^\]]+)\])?$/gm),
  ].map(([, name, type, settings = '']) => {
    const options = settings.split(', ');
    const primary = options.includes('pk') || composite.includes(name);
    return {
      name,
      type,
      required: options.includes('not null') || primary,
      primary,
      unique: options.includes('unique'),
    };
  });
}

const described = new Map(
  [...dbml.matchAll(/^Table (\w+) .*?\{\n(.*?)\n\}/gms)].map(
    ([, table, body]) => [table, dbmlColumns(body)],
  ),
);

const foreignKeys = tables.flatMap((table) =>
  table.foreignKeys.map((key) => {
    const { columns, foreignColumns, foreignTable } = key.reference();
    return {
      from: `${table.name}.${nameOf(columns[0])}`,
      to: `${getTableConfig(foreignTable).name}.${nameOf(foreignColumns[0])}`,
      onDelete: key.onDelete ?? 'no action',
    };
  }),
);

/** The cells of the draw.io file: a table holds rows, a row holds its texts. */
const cells = [...drawio.matchAll(/<mxCell ([^>]*?)\/?>/g)].map(([, tag]) => {
  const attribute = (name: string) =>
    new RegExp(`(?:^| )${name}="([^"]*)"`).exec(tag)?.[1] ?? '';
  return {
    id: attribute('id'),
    value: attribute('value'),
    style: attribute('style'),
    parent: attribute('parent'),
    source: attribute('source'),
    target: attribute('target'),
  };
});
const childrenOf = (id: string) => cells.filter((cell) => cell.parent === id);
const drawnTables = cells.filter((cell) => cell.style.includes('swimlane'));
const drawnRows = drawnTables.flatMap((table) =>
  childrenOf(table.id).map((row) => ({
    id: row.id,
    table: table.value,
    texts: childrenOf(row.id).map((text) => text.value),
  })),
);

describe('ER diagram', () => {
  const names = tables.map((t) => t.name).sort();

  it('has every table, and no other', () => {
    expect([...described.keys()].sort()).toEqual(names);
    expect(drawnTables.map((t) => t.value).sort()).toEqual(names);
  });

  it.each(tables.map((t) => [t.name, t] as const))(
    '%s has the columns, types and keys of the schema',
    (name, table) => {
      const columns = schemaColumns(table);
      expect(described.get(name)).toEqual(columns);

      const drawn = drawnRows.filter((row) => row.table === name);
      expect(drawn.map((row) => row.texts)).toEqual(
        columns.map((c) => [
          c.name,
          c.required ? c.type : `${c.type} ?`,
          [
            c.primary && 'PK',
            c.unique && 'UQ',
            foreignKeys.some((k) => k.from === `${name}.${c.name}`) && 'FK',
          ]
            .filter(Boolean)
            .join(' '),
        ]),
      );
    },
  );

  it('has every foreign key', () => {
    const refs = [
      ...dbml.matchAll(/^Ref: (\S+) > (\S+) \[delete: ([\w ]+)\]$/gm),
    ].map(([, from, to, onDelete]) => `${from} > ${to} ${onDelete}`);
    expect(refs.sort()).toEqual(
      foreignKeys.map((k) => `${k.from} > ${k.to} ${k.onDelete}`).sort(),
    );

    const column = new Map(
      drawnRows.map((row) => [row.id, `${row.table}.${row.texts[0]}`]),
    );
    const lines = cells
      .filter((cell) => cell.source !== '')
      .map((c) => `${column.get(c.source)} > ${column.get(c.target)}`);
    expect(lines.sort()).toEqual(
      foreignKeys.map((k) => `${k.from} > ${k.to}`).sort(),
    );
  });

  it('has every enum with its values', () => {
    const enums = [...dbml.matchAll(/^Enum (\w+) \{\n(.*?)\n\}/gms)].map(
      ([, name, body]) => [name, body.split('\n').map((v) => v.trim())],
    );
    const expected = exported
      .filter(isPgEnum)
      .map((e) => [e.enumName, [...e.enumValues]]);
    expect(Object.fromEntries(enums)).toEqual(Object.fromEntries(expected));
  });
});
