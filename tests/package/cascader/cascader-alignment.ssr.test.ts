import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import CascaderAlignmentFixtures from '../../browser/fixtures/CascaderAlignmentFixtures.svelte';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-cascader-alignment-reference.json';

it('accepts popup alignment during SSR and keeps it out of DOM attributes', () => {
  expect(reference.source).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    bundle: 'package/dist/antd.min.js'
  });

  const { body } = render(CascaderAlignmentFixtures, { props: { alignmentName: 'percent-map' } });

  expect(body).toContain('alignment-props-match');
  expect(body).toContain('aria-label="Cascader alignment"');
  expect(body).toContain('popover="manual" hidden');
  expect(body).not.toMatch(/\b(?:popupAlign|builtinPlacements)\s*=/i);
});
