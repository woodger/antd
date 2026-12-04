import { createRawSnippet } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import { Image, type ImagePreviewConfig, type RenderEmptyContent } from '@woodger/antd';
import reference from '../../reference/ant-design-image-preview-content.json';
import registry from '../../porting-registry';

const label = createRawSnippet(() => ({
  render: () => '<strong data-cover="label">photo</strong>'
}));
const nested = ['Open ', [label, false, 0]] as const;
const cases = [
  { name: 'default', cover: undefined },
  { name: 'text', cover: 'View' },
  { name: 'zero', cover: 0 },
  { name: 'nested', cover: nested },
  { name: 'empty', cover: '' },
  { name: 'emptyList', cover: [] },
  { name: 'hide', cover: false },
  { name: 'configured', cover: { coverNode: nested, placement: 'top' } }
] as const satisfies readonly {
  name: keyof typeof reference.covers;
  cover: ImagePreviewConfig['cover'];
}[];

/** Reads only the thumbnail cover and keeps the authored markup inside it. */
function readCover(cover: ImagePreviewConfig['cover']) {
  const props = { src: 'sample.png', alt: 'Photo', preview: { cover } };
  const { body } = render(Image, { props });
  const pattern = /<div class="[^"]*\bant-image-cover-(\w+)[^"]*"[^>]*>([\s\S]*?)<\/div>/;
  const match = body.match(pattern);
  if (!match) {
    return null;
  }
  const [, placement, markup] = match;
  return { placement, content: markup.replace(/<!--[\s\S]*?-->/g, '').trim() };
}

it('pins the image content reference and exposes the close icon as renderable content', () => {
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    repeat: 2
  });
  expectTypeOf<ImagePreviewConfig['closeIcon']>().toEqualTypeOf<RenderEmptyContent>();
});

it.each(cases)('renders the $name cover from the React server reference', ({ name, cover }) => {
  expect(readCover(cover)).toEqual(reference.covers[name]);
});

it('renders a placement-only or zero-valued cover that the React delegate rejects', () => {
  expect(reference.covers.placementOnly).toEqual({ invalidChild: true });
  expect(reference.covers.zeroNode).toEqual({ invalidChild: true });

  expect(readCover({ placement: 'bottom' })).toEqual({ placement: 'bottom', content: '' });
  expect(readCover({ coverNode: 0, placement: 'bottom' })).toEqual({
    placement: 'bottom', content: '0'
  });
});
