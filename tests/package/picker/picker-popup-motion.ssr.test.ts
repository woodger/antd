import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import PickerPopupMotionFixtures from '../../browser/fixtures/PickerPopupMotionFixtures.svelte';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-picker-popup-motion-reference.json';

it('renders the initially open Native picker shell without CSS phases or motion attributes', () => {
  expect(reference.source).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    bundle: 'package/dist/antd.min.js'
  });

  for (const sample of reference.cases) {
    expect(sample.ssr).toMatchObject({ domFree: true, leaks: 0, popup: false });
    const { body } = render(PickerPopupMotionFixtures, { props: { caseName: sample.name } });

    expect(body, sample.name).toContain(`value="${sample.ssr.editor.value}"`);
    expect(body, sample.name).not.toMatch(/\btransitionname=/i);
    expect(body, sample.name).not.toMatch(/(?:audit-custom|ant-slide-up)-(?:appear|enter|leave)/);
    if (sample.name === 'date-motion-disabled') {
      expect(body).toContain('aria-expanded="true"');
      expect(body).toContain('popover="manual"');
      expect(body).toContain('hidden');
      expect(body).toContain('motion-audit-popup');
    }
    else {
      expect(body, sample.name).not.toContain('motion-audit-popup');
    }
  }
});
