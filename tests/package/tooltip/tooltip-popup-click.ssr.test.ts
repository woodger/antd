import {
  Popover, Slider, Tooltip, type PopoverProps, type SliderTooltipConfig, type TooltipProps
} from '@woodger/antd';
import { createRawSnippet } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it, vi } from 'vitest';

it('exposes the popup click callback and leaves it idle during SSR', () => {
  type PopupClick = ((event: MouseEvent) => void) | undefined;
  expectTypeOf<TooltipProps['onPopupClick']>().toEqualTypeOf<PopupClick>();
  expectTypeOf<PopoverProps['onPopupClick']>().toEqualTypeOf<PopupClick>();
  expectTypeOf<SliderTooltipConfig['onPopupClick']>().toEqualTypeOf<PopupClick>();

  const children = createRawSnippet(() => ({ render: () => '<button type="button">Trigger</button>' }));
  const onPopupClick = vi.fn<(event: MouseEvent) => void>();
  const popup = { open: true, onPopupClick };

  const tooltip = render(Tooltip, { props: { ...popup, children, title: 'Hint' } }).body;
  const popover = render(Popover, { props: { ...popup, children, content: 'Card content' } }).body;
  const slider = render(Slider<false>, { props: {
    defaultValue: 25, tooltip: { ...popup, formatter: () => 'Slider hint' }
  } }).body;

  expect(tooltip).toContain('Hint');
  expect(popover).toContain('Card content');
  expect(slider).toContain('Slider hint');
  expect([tooltip, popover, slider].join('')).not.toContain('onPopupClick');
  expect(onPopupClick).not.toHaveBeenCalled();
});
