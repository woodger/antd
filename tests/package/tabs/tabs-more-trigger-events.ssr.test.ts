import { expect, expectTypeOf, it } from 'vitest';
import type { TabsMoreProps } from '@woodger/antd';
import type { FocusEventHandler, MouseEventHandler, TouchEventHandler } from 'svelte/elements';
import { renderTabsMoreTriggerEvents } from '../../browser/fixtures/tabs-more-trigger-events.server';

it('types native More events on the server-rendered button', () => {
  type MouseCallbacks = Pick<TabsMoreProps, 'onClick' | 'onContextMenu' | 'onMouseDown'
    | 'onMouseEnter' | 'onMouseLeave'>;
  expectTypeOf<Required<MouseCallbacks>[keyof MouseCallbacks]>()
    .toEqualTypeOf<MouseEventHandler<HTMLButtonElement>>();
  expectTypeOf<TabsMoreProps['onTouchStart']>()
    .toEqualTypeOf<TouchEventHandler<HTMLButtonElement> | undefined>();
  expectTypeOf<TabsMoreProps['onFocus']>()
    .toEqualTypeOf<FocusEventHandler<HTMLButtonElement> | undefined>();
  expectTypeOf<TabsMoreProps['onBlur']>()
    .toEqualTypeOf<FocusEventHandler<HTMLButtonElement> | undefined>();

  const { body } = renderTabsMoreTriggerEvents('events');

  expect(body).toContain('id="more-events-tabs-more"');
  expect(body).toContain('id="more-events-output" hidden="">[]</output>');
  expect(body).not.toContain('id="more-events-panel"');
});
