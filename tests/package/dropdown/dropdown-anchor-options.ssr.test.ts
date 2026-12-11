import type { DropdownProps, TooltipProps } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/DropdownAnchorOptionsFixture.svelte';
import reference from '../../browser/fixtures/ant-design-dropdown-anchor-options-reference.json';
import registry from '../../porting-registry';

it('exposes Dropdown geometry options without aligning before mount', () => {
  expectTypeOf<DropdownProps['alignPoint']>().toEqualTypeOf<boolean | undefined>();
  expectTypeOf<DropdownProps['minOverlayWidthMatchTrigger']>().toEqualTypeOf<boolean | undefined>();
  expectTypeOf<DropdownProps['onPopupAlign']>().toEqualTypeOf<TooltipProps['onPopupAlign']>();

  const { body } = render(Fixture, { props: { profile: 'click-point-stretch' } });
  expect(body).toContain('id="dropdown-anchor-button"');
  expect(body).toMatch(/id="dropdown-anchor-calls"[^>]*>0<\/output>/);
  expect(body).not.toContain('dropdown-anchor-probe');
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision
  });
});
