import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import CascaderMotionFixtures from '../../browser/fixtures/CascaderMotionFixtures.svelte';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-cascader-motion-reference.json';

it('keeps the initially open Cascader shell available for hydration without a running phase', () => {
  expect(reference.source).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    bundle: 'package/dist/antd.min.js'
  });
  expect(reference.ssr).toEqual({ expanded: 'false', popup: false, leaks: [] });

  const { body } = render(CascaderMotionFixtures, { props: { caseName: 'initial-open' } });

  expect(body).toContain('aria-expanded="true"');
  expect(body).toContain('popover="manual" hidden');
  expect(body).toContain('motion-audit-popup');
  expect(body).toContain('value="Initial draft"');
  expect(body).not.toMatch(/\b(?:animation|transitionName)\s*=/i);
  expect(body).not.toContain('audit-cascader-appear');
});
