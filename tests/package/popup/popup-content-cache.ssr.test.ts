import type { DropdownProps, TabsMoreProps } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/PopupContentCacheFixture.svelte';
import { popupCacheCases } from '../../browser/popup/popup-content-cache-driver';

it('exposes the cache controls and defers preparing hidden content until mount', () => {
  expectTypeOf<DropdownProps['fresh']>().toEqualTypeOf<boolean | undefined>();
  expectTypeOf<TabsMoreProps['fresh']>().toEqualTypeOf<boolean | undefined>();
  expectTypeOf<TabsMoreProps['forceRender']>().toEqualTypeOf<boolean | undefined>();

  for (const profile of popupCacheCases.filter(entry => entry.lifecycle === 'forced')) {
    const calls: string[] = [];
    const { body } = render(Fixture, { props: { profile, calls } });

    expect(body).toContain('id="cache-probe-portal"');
    expect(body).not.toContain('aria-label="Cache draft"');
    expect(calls).toEqual([]);
  }
});
