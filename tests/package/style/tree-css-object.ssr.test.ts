import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import TreeCssObjects from '../../browser/fixtures/TreeCssObjects.svelte';

test('Tree and DirectoryTree serialize styles on their root, list and rows', () => {
  const { body } = render(TreeCssObjects);
  const roots = [...body.matchAll(/<div data-ant-tree-root[^>]*style="([^"]*)"[^>]*>/g)];
  const lists = [...body.matchAll(/<div(?=[^>]*role="tree")[^>]*style="([^"]*)"/g)];
  const rows = [...body.matchAll(/<div(?=[^>]*class="[^"]*\bprobe-tree-row\b[^"]*")[^>]*style="([^"]*)"/g)];

  expect(roots).toHaveLength(2);
  for (const [, declarations] of roots) {
    expect(declarations.split(';')).toEqual(expect.arrayContaining([
      'outline-offset:0', '--probe-root:provider'
    ]));
    expect(declarations).not.toContain('--probe-list');
  }
  expect(lists).toHaveLength(2);
  for (const [, declarations] of lists) {
    expect(declarations.split(';')).toEqual(expect.arrayContaining([
      'outline-offset:0', 'padding-inline-start:0', '--probe-list:local', 'position:relative'
    ]));
  }
  expect(rows).toHaveLength(6);
  for (const [, declarations] of rows) {
    expect(declarations.split(';')).toEqual(expect.arrayContaining([
      'line-height:24px', 'padding-inline-start:0', '--probe-row:provider'
    ]));
  }
  expect(body).toContain('--probe-node:zero');
  expect(body).not.toContain('[object Object]');
});
