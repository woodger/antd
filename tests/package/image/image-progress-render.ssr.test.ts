import type { Snippet } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import { Image, type ImageProgressConfig, type ImageProgressRenderer } from '@woodger/antd';
import {
  imageProgressPercents, imageProgressSource, imageProgressStyles, readImageProgressRenderMarkup
} from '../../browser/image/image-progress-render-driver';
import reference from '../../reference/ant-design-image-progress-render-reference.json';

expectTypeOf<ImageProgressConfig['render']>()
  .toEqualTypeOf<Snippet<[Snippet, number]> | ImageProgressRenderer | undefined>();

const modes = ['rounded', 'busy', 'zero', 'hidden'] as const;

it.each(modes)('matches the React computed %s progress before any image loads', mode => {
  const calls: unknown[][] = [];
  const renderer: ImageProgressRenderer = {
    render(rail, value, props) {
      calls.push(['render', value, props?.class ?? null]);
      return mode === 'hidden' ? null : [rail, ['Rendered progress ', value, '%', 0]];
    }
  };

  const { body } = render(Image, { props: {
    src: imageProgressSource,
    styles: imageProgressStyles,
    placeholder: { progress: { percent: imageProgressPercents[mode], render: renderer } }
  } });

  expect({ calls, view: readImageProgressRenderMarkup(body) }).toEqual(reference.ssr[mode]);
});

it('supplies the declared semantic classes even where React omits them', () => {
  expect(reference.progressClassNames).toEqual({ root: false, content: false, rail: false });
  const renderProgress: ImageProgressRenderer = {
    render: rail => rail
  };

  const { body } = render(Image, { props: {
    classNames: { placeholder: { progress: {
      root: 'authored-progress-root',
      content: 'authored-progress-content',
      rail: 'authored-progress-rail'
    } } },
    placeholder: { progress: { percent: 33, render: renderProgress } }
  } });

  expect(body).toContain('authored-progress-root');
  expect(body).toContain('authored-progress-content');
  expect(body).toContain('authored-progress-rail');
});
