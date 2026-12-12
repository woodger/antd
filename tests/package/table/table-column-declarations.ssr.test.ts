import { Table, TableColumn, TableColumnGroup } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import TableColumnDeclarationFixtures from '../../browser/fixtures/TableColumnDeclarationFixtures.svelte';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-table-column-declarations-reference.json';

it('pins the current Table declaration members to the published Ant Design archive', () => {
  expect(reference.source).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    bundle: 'package/dist/antd.min.js'
  });

  const views = { Column: TableColumn, ColumnGroup: TableColumnGroup };
  for (const member of reference.members) {
    expect(Object.hasOwn(Table, member)).toBe(false);
    expect(Reflect.get(views, member)).toBeTypeOf('function');
  }
});

it('renders declared groups, initial filters and sorting before hydration', () => {
  const { body } = render(TableColumnDeclarationFixtures);
  const keys = Array.from(body.matchAll(/<tr\b[^>]*data-row-key="([^"]+)"/g), match => match[1]);
  const headers = body.match(/<th\b[\s\S]*?<\/th>/g) ?? [];
  const details = headers.find(header => header.includes('>Details<'));

  expect(body).toContain('table-input-columns-3');
  expect(details).toContain('colspan="2"');
  expect(body).toContain('aria-sort="ascending"');
  expect(keys).toEqual(reference.ssr.children.rows.map(row => row.key));
  expect(body).toContain('data-testid="declared-table-events">[]</output>');
});

it('applies declared columns before initializing virtual rows and expanded tree defaults', () => {
  const { body } = render(TableColumnDeclarationFixtures, { props: { tree: true } });

  expect(body).toContain('table-input-columns-3');
  expect(body).toContain('data-row-key="c"');
  expect(body).not.toContain('data-row-key="b"');
});

it('gives an explicit array precedence and retains validation for empty arrays', () => {
  const { body } = render(TableColumnDeclarationFixtures, { props: { initialMode: 'explicit' } });
  const keys = Array.from(body.matchAll(/<tr\b[^>]*data-row-key="([^"]+)"/g), match => match[1]);

  expect(body).toContain(reference.ssr.explicit.heads[0][0].text);
  expect(keys).toEqual(reference.ssr.explicit.rows.map(row => row.key));
  expect(body).not.toContain('data-ant-table-column-declarations');
  expect(() => render(TableColumnDeclarationFixtures, { props: { initialMode: 'empty' } }).body)
    .toThrow('Table requires at least one column');
});
