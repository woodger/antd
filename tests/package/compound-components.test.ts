import { expect, it } from 'vitest';
import * as library from '@woodger/antd';
import registry from '../porting-registry';
import reference from '../reference/ant-design-compound-components-reference.json';

const publicExports = new Map<string, unknown>(Object.entries(library));

it('pins compound API names to the published Ant Design archive', () => {
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    source: 'package/dist/antd.min.js'
  });
});

it.each(reference.families)('maps $name members to the public Svelte API', entry => {
  const name = entry.name === 'Form.Item' ? 'FormItem' : entry.name;
  const parent = publicExports.get(name);
  if (typeof parent !== 'function') {
    throw new Error(`${name} must be a component`);
  }

  for (const [member, exportName] of Object.entries(entry.members)) {
    const value = publicExports.get(exportName);
    expect(value).toBeDefined();

    if (/^[A-Z][a-z]/.test(member)) {
      expect(typeof value).toBe('function');
      expect(parent).not.toHaveProperty(member);
      expect(value).not.toBe(parent);
    }
    else {
      expect(Object.hasOwn(parent, member)).toBe(true);
      expect(Reflect.get(parent, member)).toBe(value);
    }
  }
});

// Table.Summary.Row and Table.Summary.Cell belong to the independently exported TableSummary.
const mappings = registry.components.flatMap(family => family.exports);
const namedViews = mappings.filter(({ upstream, local }) =>
  upstream.includes('.') && /^[A-Z][a-z]/.test(local[0])
);

it.each(namedViews)('exports $upstream without retaining it on its parent', ({ upstream, local }) => {
  const separator = upstream.lastIndexOf('.');
  const owner = upstream.slice(0, separator);
  const member = upstream.slice(separator + 1);
  const parentName = mappings.find(entry => entry.upstream === owner)?.local[0];
  if (!parentName) {
    throw new Error(`Missing component mapping for ${owner}`);
  }

  const parent = publicExports.get(parentName);
  const view = publicExports.get(local[0]);
  expect(parent).toBeTypeOf('function');
  expect(parent).not.toHaveProperty(member);
  expect(view).toBeTypeOf('function');
  expect(view).not.toBe(parent);
});
