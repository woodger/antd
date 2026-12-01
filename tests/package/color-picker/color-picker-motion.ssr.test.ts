import { render } from 'svelte/server';
import { expect, it, vi } from 'vitest';
import ColorPickerMotionFixtures from '../../browser/fixtures/ColorPickerMotionFixtures.svelte';
import registry from '../../porting-registry';
import { colorPickerMotionReference as reference } from '../../reference/color-picker-motion-reference';

it('renders the native shell and the initial palette without starting popup motion on the server', () => {
  expect(reference.source).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    bundle: 'package/dist/antd.min.js'
  });

  vi.useFakeTimers();
  try {
    for (const sample of reference.cases) {
      expect(sample.ssr).toEqual({ domFree: true, trigger: true, popup: false, draft: false });
      const { body } = render(ColorPickerMotionFixtures, { props: { caseName: sample.profile } });

      expect(body, sample.profile).toContain('data-color-motion-trigger');
      expect(body, sample.profile).toMatch(/popover="manual"\s+hidden\b/);
      expect(body, sample.profile).toContain('motion-audit-popup');
      expect(body, sample.profile).not.toContain('data-ant-overlay-motion=');
      expect(body, sample.profile).not.toContain('-zoom-big-');
      expect(body.includes('data-color-motion-draft'), sample.profile)
        .toBe(sample.profile === 'initially-open');
      expect(vi.getTimerCount(), sample.profile).toBe(0);
    }
  }
  finally {
    vi.useRealTimers();
  }
});
