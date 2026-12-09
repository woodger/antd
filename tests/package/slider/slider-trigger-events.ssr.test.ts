import { expect, expectTypeOf, it } from 'vitest';
import type { SliderTooltipConfig, TooltipProps } from '@woodger/antd';
import { renderSliderTriggerEvents } from '../../browser/fixtures/slider-trigger-events.server';

type TriggerKeys = 'onMouseEnter' | 'onMouseLeave' | 'onMouseDown' | 'onClick' | 'onContextMenu'
  | 'onTouchStart' | 'onFocus' | 'onBlur';

it('types delegated Slider trigger callbacks without emitting them during SSR', () => {
  expectTypeOf<Pick<SliderTooltipConfig, TriggerKeys>>().toEqualTypeOf<Pick<TooltipProps, TriggerKeys>>();
  expectTypeOf<SliderTooltipConfig['styles']>().toEqualTypeOf<TooltipProps['styles']>();
  const { body } = renderSliderTriggerEvents('pinned-range');
  const controls = body.match(/<input\b[^>]*type="range"/g);

  expect(controls).toHaveLength(2);
  expect(body).toContain('id="slider-events-output" hidden="">[]</output>');
});
