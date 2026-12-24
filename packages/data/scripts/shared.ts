import type { Client, Filters } from '../src/client.ts';

const PAGE = 1000;

export const plain = (name: string) =>
  name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]/g, '');

export async function all<Row>(client: Client, table: string, filters: Filters): Promise<Row[]> {
  const rows: Row[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const page = await client.select<Row>(table, { ...filters, order: 'id', limit: PAGE, offset });
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}
