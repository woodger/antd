import { expect, expectTypeOf, it } from 'vitest';
import type { DropdownProps, PopconfirmProps, PopoverProps, TooltipProps } from '@woodger/antd';
import type { FocusEventHandler, MouseEventHandler, TouchEventHandler } from 'svelte/elements';
import { renderPopupTriggerEvents } from '../../browser/fixtures/popup-trigger-events.server';

type MouseKeys = 'onMouseEnter' | 'onMouseLeave' | 'onMouseDown' | 'onClick' | 'onContextMenu';
type FocusKeys = 'onFocus' | 'onBlur';
type TriggerKeys = MouseKeys | FocusKeys | 'onTouchStart';

it('publishes the same optional native callbacks for each wrapped trigger', () => {
  expectTypeOf<Pick<TooltipProps, MouseKeys>>()
    .toEqualTypeOf<Partial<Record<MouseKeys, MouseEventHandler<Element>>>>();
  expectTypeOf<Pick<TooltipProps, FocusKeys>>()
    .toEqualTypeOf<Partial<Record<FocusKeys, FocusEventHandler<Element>>>>();
  expectTypeOf<TooltipProps['onTouchStart']>()
    .toEqualTypeOf<TouchEventHandler<Element> | undefined>();
  expectTypeOf<Pick<PopoverProps, TriggerKeys>>()
    .toEqualTypeOf<Pick<TooltipProps, TriggerKeys>>();
  expectTypeOf<Pick<PopconfirmProps, TriggerKeys>>()
    .toEqualTypeOf<Pick<TooltipProps, TriggerKeys>>();
  expectTypeOf<Pick<DropdownProps, TriggerKeys>>()
    .toEqualTypeOf<Pick<TooltipProps, TriggerKeys>>();

  const { body } = renderPopupTriggerEvents('nested');
  expect(body).toContain('id="trigger-events-output" hidden="">[]</output>');
});

it.each(['tooltip', 'popover', 'popconfirm', 'dropdown', 'nested', 'typography'] as const)(
  'renders %s triggers without delivering browser callbacks', profile => {
    const { body } = renderPopupTriggerEvents(profile);

    expect(body).toContain('id="trigger-events-button"');
    expect(body).toContain('id="trigger-events-output" hidden="">[]</output>');
  }
);
