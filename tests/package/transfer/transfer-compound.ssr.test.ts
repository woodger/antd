import { Transfer, TransferList, TransferSearch, TransferOperation } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import TransferCompoundFixtures from '../../browser/fixtures/TransferCompoundFixtures.svelte';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-transfer-compound-reference.json';

it('exports the three Transfer members from the package entry point', () => {
  expect(reference.source).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    bundle: 'package/dist/antd.min.js'
  });

  const views = { List: TransferList, Search: TransferSearch, Operation: TransferOperation };
  for (const member of reference.api) {
    expect(Object.hasOwn(Transfer, member)).toBe(false);
    expect(Reflect.get(views, member)).toBeTypeOf('function');
  }
});

it('renders standalone Transfer fields, selected rows and actions on the server', () => {
  const defaultState = reference.ssr;
  const { body: markup } = render(TransferCompoundFixtures);
  const body = markup.replace(/<!--[\s\S]*?-->/g, '');
  const section = body.match(/<div\b[^>]*class="[^"]*\bstandalone-list\b[^"]*"[^>]*>/)?.[0];
  const renderedRows = body.match(/<li\b[^>]*class="[^"]*ant-transfer-list-content-item[^>]*>/g);
  const operation = body.match(/<div\b[^>]*class="standalone-operation"[^>]*>[\s\S]*?<\/div>/)?.[0];
  const buttons = operation?.match(/<button\b[^>]*>/g);

  expect(body).toContain('standalone-search');
  expect(body).toContain(`placeholder="${defaultState.search.placeholder}"`);
  expect(body).toContain(`value="${defaultState.search.value}"`);
  expect(body).toContain(`value="${defaultState.list.query}"`);
  expect(body).toContain(defaultState.list.count);
  expect(body).toContain(defaultState.list.title);
  expect(section).toContain(`width:173px;width:${defaultState.list.width}`);
  expect(renderedRows).toHaveLength(defaultState.list.rows.length);
  expect(renderedRows?.[0]).toContain(`title="${defaultState.list.rows[0].text}"`);
  expect(body).toContain('aria-label="Alpha" aria-checked="true"');
  expect(buttons?.map(button => /\bdisabled\b/.test(button)))
    .toEqual(defaultState.operation.disabled);
  expect(operation).toContain(`margin-top:${defaultState.operation.marginTop}`);
  expect(operation).toContain(defaultState.operation.extraText);
  expect(body).toContain(`aria-label="Compound events">${JSON.stringify(defaultState.events)}</output>`);
});
