import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import TreeSelectNodeCssObjects from '../../browser/fixtures/TreeSelectNodeCssObjects.svelte';

test('TreeSelect puts data and declared node styles on popup rows on the server', () => {
  const { body } = render(TreeSelectNodeCssObjects);
  const rows = [...body.matchAll(/<div(?=[^>]*class="[^"]*\bprobe-option\b[^"]*")[^>]*style="([^"]*)"/g)];

  expect(rows.map(([, declarations]) => declarations.split(';'))).toEqual([
    expect.arrayContaining(['line-height:24px', '--probe-node:a', '--probe-slot:local']),
    expect.arrayContaining(['line-height:24px', '--probe-node:b', '--probe-slot:local']),
    expect.arrayContaining(['line-height:24px', '--probe-node:a', '--probe-slot:local']),
    expect.arrayContaining(['line-height:24px', '--probe-node:b', '--probe-slot:local'])
  ]);
  expect(body).not.toContain('--probe-ignored');
  expect(body).not.toContain('[object Object]');
});
