import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import OverlayStyleFixtures from '../../browser/fixtures/OverlayStyleFixtures.svelte';

describe('Overlay CSS object styles through the public package', () => {
  for (const kind of ['tooltip', 'popover', 'popconfirm'] as const) {
    it(`renders ${kind} with authored declarations and theme color on the server`, () => {
      const { body } = render(OverlayStyleFixtures, { props: { initialKind: kind } });

      expect(body).toContain('id="styled-trigger"');
      expect(body).toContain('padding-inline:10px');
      expect(body).toContain('--popup-root:local-slot');
      expect(body).toContain('padding-inline-start:21px');
      expect(body).toContain('background:rgb(40, 50, 60)');
      expect(body).toContain('--popup-arrow:2');
      if (kind !== 'tooltip') expect(body).toContain('margin-top:6px');
      if (kind === 'popconfirm') expect(body).toContain('margin-inline-end:32px');
    });
  }
});
