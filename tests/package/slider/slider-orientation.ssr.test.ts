import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import { Slider } from '@woodger/antd';
import {
  sliderOrientationCases, sliderOrientationClasses
} from '../../browser/fixtures/slider-orientation-cases';
import source from '../../reference/ant-design-slider-orientation.json' with { type: 'json' };

it.each(sliderOrientationCases.map((props, phase) => ({ props, phase })))(
  'matches the source axis and callbacks before hydration for Slider orientation profile $phase',
  ({ props, phase }) => {
    const single = render(Slider<false>, {
      props: { ...props, classNames: sliderOrientationClasses }
    });
    const range = render(Slider<true>, { props: {
      ...props, range: true, defaultValue: [15, 75], classNames: sliderOrientationClasses
    } });
    const [expected] = source.frames[phase];
    const orientation = expected.vertical ? 'vertical' : 'horizontal';
    const semanticClass = `probe-orientation-${expected.authored} probe-vertical-${expected.effective}`;

    for (const { body } of [single, range]) {
      expect(body).toContain(`ant-slider-${orientation}`);
      expect(body).toContain(`aria-orientation="${orientation}"`);
      expect(body).toContain(semanticClass);
      expect(body).not.toMatch(/\svertical(?:=|\s|>)/);
    }
  }
);
