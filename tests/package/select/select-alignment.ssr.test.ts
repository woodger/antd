import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import SelectAlignmentFixtures from '../../browser/fixtures/SelectAlignmentFixtures.svelte';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-select-alignment-reference.json';

it('passes alignment props to Select family semantic producers and renders a closed server editor', () => {
  expect(reference.source).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    bundle: 'package/dist/antd.min.js'
  });

  for (const sample of reference.cases) {
    expect(sample.ssr).toEqual({ expanded: 'false', popup: false, semantic: true, leaks: 0 });
    const { body } = render(SelectAlignmentFixtures, { props: { alignmentName: sample.name } });

    expect(body, sample.name).toContain('alignment-props-match');
    expect(body, sample.name).toContain('aria-expanded="false"');
    expect(body, sample.name).not.toContain('select-alignment-popup');
    expect(body, sample.name).not.toMatch(/\b(?:popupAlign|builtinPlacements|placement|direction)\s*=/i);
  }
});
