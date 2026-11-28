import { render } from 'svelte/server';
import { expect, expectTypeOf, it, vi } from 'vitest';
import type { PopconfirmProps, PopoverProps, TooltipProps } from '@woodger/antd';
import registry from '../../porting-registry';
import OverlayPointFixtures from '../../browser/fixtures/OverlayPointFixtures.svelte';
import reference from '../../browser/fixtures/ant-design-overlay-point-reference.json';

it('publishes alignPoint in all three overlay contracts and pins the reference', () => {
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256
  });
  expectTypeOf<TooltipProps['alignPoint']>().toEqualTypeOf<boolean | undefined>();
  expectTypeOf<PopoverProps['alignPoint']>().toEqualTypeOf<boolean | undefined>();
  expectTypeOf<PopconfirmProps['alignPoint']>().toEqualTypeOf<boolean | undefined>();
});

for (const family of ['tooltip', 'popover', 'popconfirm']) {
  it(`server renders an initially open ${family} point popup without viewport work`, () => {
    vi.useFakeTimers();
    try {
      const { body } = render(OverlayPointFixtures, {
        props: { initialCase: `${family}-point`, initialOpen: true }
      });
      const surface = body.match(
        /<(?:span|div)\b[^>]*class="[^"]*\breference-point-panel\b[^"]*"[^>]*>/
      )?.[0];

      expect(surface).toMatch(/\shidden(?:\s|=|>)/);
      expect(body).toContain('Overlay title');
      expect(vi.getTimerCount()).toBe(0);
    }
    finally {
      vi.useRealTimers();
    }
  });
}
