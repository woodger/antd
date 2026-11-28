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

it.each(reference.families)('$name exposes the referenced members and named exports', entry => {
  const [componentName, parentMember] = entry.name.split('.');
  const root = publicExports.get(componentName);
  if (typeof root !== 'function') {
    throw new Error(`${componentName} must be a component`);
  }
  const parent: unknown = parentMember === undefined ? root : Reflect.get(root, parentMember);
  if (typeof parent !== 'function') {
    throw new Error(`${entry.name} must be a component`);
  }

  for (const [member, exportName] of Object.entries(entry.members)) {
    const value = publicExports.get(exportName);

    expect(value).toBeDefined();
    expect(Object.hasOwn(parent, member)).toBe(true);
    expect(Reflect.get(parent, member)).toBe(value);
  }
});
