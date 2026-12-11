import type { DropdownProps, TooltipProps } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/DropdownTriggerActionsFixture.svelte';
import reference from '../../browser/fixtures/ant-design-dropdown-trigger-actions-reference.json';
import registry from '../../porting-registry';

it('exposes independent Dropdown actions and leaves focus timing to the browser', () => {
  expectTypeOf<DropdownProps['showAction']>().toEqualTypeOf<TooltipProps['showAction']>();
  expectTypeOf<DropdownProps['hideAction']>().toEqualTypeOf<TooltipProps['hideAction']>();
  expectTypeOf<DropdownProps['focusDelay']>().toEqualTypeOf<TooltipProps['focusDelay']>();
  expectTypeOf<DropdownProps['blurDelay']>().toEqualTypeOf<TooltipProps['blurDelay']>();

  const { body } = render(Fixture, { props: { profile: 'focus-delays' } });
  expect(body).toContain('id="dropdown-action-trigger"');
  expect(body).not.toContain('id="dropdown-action-input"');
  expect(body).toMatch(/id="dropdown-action-events"[^>]*>\[\]<\/output>/);
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision
  });
});
