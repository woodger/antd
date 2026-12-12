import type { Snippet } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import {
  Image, ImagePreviewGroup, type ImagePreviewActionsRenderer, type ImagePreviewConfig,
  type ImagePreviewCountRenderer, type ImagePreviewGroupConfig, type ImagePreviewImageRenderer,
  type ImagePreviewImageRenderInfo, type ImagePreviewRenderInfo
} from '@woodger/antd';
import reference from '../../reference/ant-design-image-preview-render-reference.json';

expectTypeOf<ImagePreviewConfig['imageRender']>()
  .toEqualTypeOf<Snippet<[Snippet, ImagePreviewImageRenderInfo]> | ImagePreviewImageRenderer | undefined>();
expectTypeOf<ImagePreviewConfig['actionsRender']>()
  .toEqualTypeOf<Snippet<[Snippet, ImagePreviewRenderInfo]> | ImagePreviewActionsRenderer | undefined>();
expectTypeOf<ImagePreviewGroupConfig['countRender']>()
  .toEqualTypeOf<Snippet<[number, number]> | ImagePreviewCountRenderer | undefined>();

it.each(reference.ssr)('matches React when preview.open is $open on the server', ({ open, ...expected }) => {
  const calls: string[] = [];
  const preview: ImagePreviewConfig = {
    open,
    imageRender: { render() {
      calls.push('image');
      return 'Authored viewer';
    } },
    actionsRender: { render() {
      calls.push('actions');
      return 'Authored toolbar';
    } }
  };
  const groupPreview: ImagePreviewGroupConfig = {
    ...preview,
    countRender: { render() {
      calls.push('count');
      return 'Authored counter';
    } }
  };

  const single = render(Image, { props: { preview } });
  const group = render(ImagePreviewGroup, { props: { preview: groupPreview, items: ['test.png'] } });
  const body = single.body + group.body;

  expect({
    calls, viewer: body.includes('<dialog'), authored: body.includes('Authored')
  }).toEqual(expected);
});
