import { readFileSync } from 'node:fs';
import { is } from 'drizzle-orm';
import { toSnakeCase } from 'drizzle-orm/casing';
import { getTableConfig, PgTable, type PgColumn } from 'drizzle-orm/pg-core';
import * as schema from './schema/index.js';

/** T12: the ER diagram in docs/diagrams matches the schema. */

const diagram = readFileSync(
  new URL('../../../docs/diagrams/05-data-model.puml', import.meta.url),
  'utf8',
);

const nameOf = (c: PgColumn) => (c.keyAsName ? toSnakeCase(c.name) : c.name);

const tables = (Object.values(schema) as unknown[])
  .filter((value): value is PgTable => is(value, PgTable))
  .map((table) => getTableConfig(table));

function schemaColumns(table: (typeof tables)[number]): string[] {
  const primary = new Set(
    table.primaryKeys.flatMap((p) => p.columns.map(nameOf)),
  );
  const foreign = new Set(
    table.foreignKeys.flatMap((f) => f.reference().columns.map(nameOf)),
  );
  return table.columns.map((column) => {
    const name = nameOf(column);
    const isPrimary = column.primary || primary.has(name);
    const keys = [
      isPrimary && 'PK',
      foreign.has(name) && 'FK',
      column.isUnique && 'UQ',
    ].filter(Boolean);
    const type = column
      .getSQLType()
      .replace('timestamp with time zone', 'timestamptz');
    return (
      (column.notNull || isPrimary ? '* ' : '') +
      `${name} : ${type}` +
      (keys.length > 0 ? ` <<${keys.join(', ')}>>` : '')
    );
  });
}

const drawn = new Map(
  [...diagram.matchAll(/^ {2}entity (\w+) \{\n(.*?)\n {2}\}/gms)].map(
    ([, table, body]) => [
      table,
      body
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line !== '--'),
    ],
  ),
);

describe('ER diagram', () => {
  it('has every table, and no other', () => {
    expect([...drawn.keys()].sort()).toEqual(tables.map((t) => t.name).sort());
  });

  it.each(tables.map((t) => [t.name, t] as const))(
    '%s has the columns, types and keys of the schema',
    (name, table) => {
      expect([...(drawn.get(name) ?? [])].sort()).toEqual(
        schemaColumns(table).sort(),
      );
    },
  );

  it('draws every foreign key', () => {
    const expected = tables.flatMap((table) =>
      table.foreignKeys.map((key) => {
        const { columns, foreignTable } = key.reference();
        const left = columns[0].notNull ? '||' : '|o';
        return `${getTableConfig(foreignTable).name} ${left}--o{ ${table.name} : ${nameOf(columns[0])}`;
      }),
    );
    const lines = diagram.split('\n').filter((line) => line.includes('--o{'));
    expect(lines.sort()).toEqual(expected.sort());
  });
});
