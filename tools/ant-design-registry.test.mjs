import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  componentExportNames,
  coverage,
  inspectRegistry,
  publicExports,
  renderReport,
  validateRegistry
} from './ant-design-registry-core.mjs';
import { projectPath, registryFile } from './ant-design-common.mjs';

const revision = 'a'.repeat(40);
// Creates an independent registry that a test can modify without affecting others.
function sample() {
  return {
    schemaVersion: 2,
    upstream: {
      version: '6.6.8',
      revision,
      archiveUrl: 'https://registry.npmjs.org/antd/-/antd-6.6.8.tgz',
      archiveSha256: 'b'.repeat(64)
    },
    supportingExports: [],
    components: [
      {
        id: 'avatar',
        name: 'Avatar',
        category: 'data-display',
        scope: 'target',
        scopeReason: 'Reviewed example',
        upstreamPath: 'components/avatar',
        reviewedRevision: revision,
        exports: [{ upstream: 'Avatar', local: ['Avatar'] }],
        dependencies: [],
        upstreamPackages: [],
        priority: 'unassigned',
        effort: 'unknown',
        fixtures: [],
        evidence: [],
        features: [
          {
            id: 'image',
            title: 'Image fallback',
            state: 'supported',
            requiredForV1: true,
            evidence: ['src/lib/Avatar.svelte'],
            note: ''
          }
        ]
      }
    ]
  };
}
const roots = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map(root => rm(root, { recursive: true, force: true })));
});

describe('Ant Design registry', () => {
  it('counts component exports separately from types and named rune model factories', () => {
    const source = "export { default as Avatar } from './Avatar.svelte'; export { createForm, type FormInstance } from './form.model.svelte'; export type { AvatarProps } from './avatar.types';";

    expect([...publicExports(source).keys()]).toEqual(['Avatar', 'createForm']);
    expect(componentExportNames(source)).toEqual(['Avatar']);
  });
  it('counts default component facades while excluding their helpers and types', () => {
    const source = "export { default as Spin } from './spin.component'; export { default as Other } from './other.component.js'; export { helper, type SpinProps } from './spin.component';";

    expect(componentExportNames(source)).toEqual(['Spin', 'Other']);
  });
  it(
    'keeps v1 readiness separate from future capabilities and forces review on revision changes',
    () => {
      const item = sample().components[0];
      item.features.push(
        {
          ...item.features[0],
          id: 'responsive',
          requiredForV1: false,
          state: 'missing',
          evidence: []
        }
      );

      expect(coverage(item, revision)).toBe('v1-ready');
      expect(coverage(item, 'c'.repeat(40))).toBe('needs-review');
      item.features[0].state = 'partial';

      expect(coverage(item, revision)).toBe('partial');
      item.features[0].state = 'unreviewed';

      expect(coverage(item, revision)).toBe('needs-review');
      item.exports = [];

      expect(coverage(item, revision)).toBe('not-started');
    }
  );
  it('rejects unsupported completion claims without implementation review or evidence', () => {
    const data = sample();
    data.components[0].reviewedRevision = null;
    data.components[0].features[0].evidence = [];

    expect(validateRegistry(data)).toContain(
      'avatar/image: supported requires exports, review revision and evidence'
    );
  });
  it('rejects duplicate component and feature identities and unknown states', () => {
    const data = sample();
    data.components[0].features.push({ ...data.components[0].features[0], state: 'done' });
    data.components.push(structuredClone(data.components[0]));

    expect(validateRegistry(data)).toContain('Duplicate component id: avatar');
    expect(validateRegistry(data)).toContain('avatar: duplicate or invalid feature id');
    expect(validateRegistry(data)).toContain('avatar/image: invalid feature state');
  });
  it('rejects missing and circular dependencies', () => {
    const data = sample();
    data.components[0].dependencies = ['missing'];

    expect(validateRegistry(data)).toContain('avatar: invalid dependency missing');
    const second = {
      ...structuredClone(data.components[0]),
      id: 'popover',
      exports: [],
      dependencies: ['avatar'],
      features: [{ ...data.components[0].features[0], state: 'missing', evidence: [] }]
    };
    data.components[0].dependencies = ['popover'];
    data.components.push(second);

    expect(validateRegistry(data)).toContain('Dependency cycle: avatar');
  });
  it('returns diagnostics for malformed records and rejects paths outside the project', () => {
    const data = sample();
    data.components.push(null);
    data.components[0].dependencies = {};

    expect(validateRegistry(data)).toContain('Component must be an object');
    expect(validateRegistry(data)).toContain('avatar: dependencies must be an array');
    data.components[0].exports = [null, { upstream: 'Avatar', local: 1 }];
    data.components[0].features.push([]);

    expect(validateRegistry(data)).toContain('avatar: invalid export mapping');
    expect(validateRegistry(data)).toContain('avatar: invalid feature');
    data.supportingExports = ['enUS', 'enUS', null];

    expect(validateRegistry(data)).toContain('Duplicate supporting export');
    expect(validateRegistry(data)).toContain('supportingExports must contain nonempty strings');
    for (const path of ['/tmp/file', '../file', 'src/../file', '..\\file'])
      expect(() => projectPath('/project', path)).toThrow();
  });
  it('generates deterministic reports without claiming a test run passed', () => {
    const data = sample();
    const result = renderReport(data, 1);

    expect(result).toBe(renderReport(structuredClone(data), 1));
    expect(result).toContain('**1** cover the reviewed v1 scope');
    expect(result).toContain('test results are tracked separately');
    expect(result).toContain(`/tree/${revision}/components/avatar`);
  });
  it('validates declaration-only families and counts their coverage without a component', async () => {
    const root = await mkdtemp(join(tmpdir(), 'antd-registry-types-'));
    roots.push(root);
    const data = sample();
    const item = data.components[0];
    item.id = 'util';
    item.name = 'Util';
    item.exports = [];
    item.typeExports = [
      { upstream: 'GetProps', local: ['GetProps'] },
      { upstream: 'Breakpoint', local: ['Breakpoint'] }
    ];
    item.features[0].evidence = ['src/lib/component.types.ts'];

    const registry = projectPath(root, registryFile);
    const index = projectPath(root, 'src/lib/index.ts');
    await mkdir(dirname(registry), { recursive: true });
    await mkdir(dirname(index), { recursive: true });
    await writeFile(registry, JSON.stringify(data));
    await writeFile(index, [
      "export type { GetProps, Untracked } from './component.types';",
      "export { type GridBreakpoint as Breakpoint } from './grid.types';"
    ].join('\n'));
    await writeFile(projectPath(root, 'src/lib/component.types.ts'),
      'export type GetProps<T> = T; export type Untracked = never;');
    await writeFile(projectPath(root, 'src/lib/grid.types.ts'), 'export type GridBreakpoint = "md";');

    const result = await inspectRegistry(root);

    expect(result.errors).toEqual([]);
    expect(result.componentExports).toBe(0);
    expect(coverage(item, revision)).toBe('v1-ready');
    expect(renderReport(data, result.componentExports)).toContain('GetProps (type), Breakpoint (type)');

    await writeFile(index, [
      "export { GetProps } from './component.types';",
      "export type { GridBreakpoint as Breakpoint } from './missing.types';"
    ].join('\n'));

    const invalid = await inspectRegistry(root);

    expect(invalid.errors).toEqual([
      'Unregistered local export: GetProps',
      'Missing local type export: GetProps',
      'Missing source for export: Breakpoint'
    ]);
  });
  it('rejects invalid type mapping lists and duplicate public names', () => {
    const data = sample();
    const item = data.components[0];
    item.typeExports = {};

    expect(validateRegistry(data)).toContain('avatar: typeExports must be an array when provided');

    item.typeExports = [{ upstream: 'AvatarProps', local: ['Avatar'] }];

    expect(validateRegistry(data)).toContain('avatar: duplicate or invalid local export Avatar');
  });
  it(
    'validates offline without a clone and detects missing files and unregistered exports',
    async () => {
      const root = await mkdtemp(join(tmpdir(), 'antd-registry-'));
      roots.push(root);
      // Prepares an entry in a temporary project and creates missing directories.
      const put = async (path, content) => {
        const target = join(root, path);
        await mkdir(dirname(target), { recursive: true });
        await writeFile(target, content);
      };
      const data = sample();
      data.supportingExports = ['createForm'];
      await put(registryFile, JSON.stringify(data));
      await put(
        'src/lib/index.ts',
        "export { default as Avatar } from './Avatar.svelte'; export { createForm } from './form.model.svelte.js';"
      );
      await put('src/lib/Avatar.svelte', '<span />');
      await put('src/lib/form.model.svelte.ts', 'export function createForm() {}');

      expect((await inspectRegistry(root)).errors).toEqual([]);
      expect((await inspectRegistry(root, { requireUpstream: true })).errors).toContain(
        'Pinned upstream checkout is required but absent'
      );
      await put(
        'src/lib/index.ts',
        "export { default as Avatar } from './Avatar.svelte'; export { createForm } from './form.model.svelte.js'; export { extra } from './missing';"
      );
      const result = await inspectRegistry(root);

      expect(result.errors).toContain('Unregistered local export: extra');
      expect(result.errors).toContain('Missing source for export: extra');
    }
  );
  it(
    'keeps integration evidence separate from local files without requiring a consuming checkout',
    async () => {
      const root = await mkdtemp(join(tmpdir(), 'antd-registry-'));
      roots.push(root);
      // Writes only the local evidence files in the test's isolated checkout.
      const put = async (path, content) => {
        const target = join(root, path);
        await mkdir(dirname(target), { recursive: true });
        await writeFile(target, content);
      };
      const data = sample();
      data.components[0].evidence = ['integration:avatar'];
      data.components[0].features[0].evidence = ['integration:avatar/image'];
      await put(registryFile, JSON.stringify(data));
      await put('src/lib/index.ts', "export { default as Avatar } from './Avatar.svelte';");
      await put('src/lib/Avatar.svelte', '<span />');
      const result = await inspectRegistry(root);

      expect(result.errors).toEqual([]);
      expect(result.integrationEvidence).toEqual(['avatar', 'avatar/image']);
      for (const ref of [
        'integration:other/image',
        'integration:avatar/missing',
        'integration:avatar/image/extra'
      ]) {
        data.components[0].features[0].evidence = [ref];
        await put(registryFile, JSON.stringify(data));
        expect((await inspectRegistry(root)).errors).toContain(
          `avatar: invalid integration evidence ${ref}`
        );
      }
    }
  );
});
