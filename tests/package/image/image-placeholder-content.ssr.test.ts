import { createRawSnippet } from 'svelte';
import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import { Image, type ImageProps } from '@woodger/antd';
import reference from '../../reference/ant-design-image-placeholder-content.json';
import registry from '../../porting-registry';

const source = 'sample.png';
const label = createRawSnippet(() => ({
  render: () => '<strong data-loading-label="yes">photo</strong>'
}));
const nested = ['Loading ', [label, false, null, 0]] as const;
const values = [
  { name: 'default', placeholder: undefined },
  { name: 'true', placeholder: true },
  { name: 'false', placeholder: false },
  { name: 'null', placeholder: null },
  { name: 'empty', placeholder: '' },
  { name: 'zero', placeholder: 0 },
  { name: 'number', placeholder: 25 },
  { name: 'text', placeholder: 'Waiting' },
  { name: 'progressOff', placeholder: { progress: false } },
  { name: 'progress', placeholder: { progress: true } }
] as const satisfies readonly {
  name: keyof typeof reference.results;
  placeholder: ImageProps['placeholder'];
}[];

/** Reads the authored content before a request can resolve on the server. */
function readPlaceholder(placeholder: ImageProps['placeholder'], src?: string) {
  const { body } = render(Image, { props: { src, alt: 'Photo', placeholder } });
  const pattern = /<div[^>]*class="[^"]*\bant-image-(?:placeholder|progress-content)\b[^"]*"[^>]*>([\s\S]*?)<\/div>/;
  const match = body.match(pattern);
  const markup = match?.[1];
  return {
    image: body.includes('<img'),
    background: body.includes('ant-image-img-placeholder'),
    progress: body.includes('ant-image-progress-wrapper'),
    content: markup?.replace(/<!--[\s\S]*?-->/g, '').trim() ?? null
  };
}

it('pins the loading reference and renders nested content like the React Fragment', () => {
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    repeat: 2
  });
  expect(reference.results.array.content).toBeNull();
  expect(readPlaceholder(nested, source)).toEqual(reference.results.fragment);
});

it.each(values)('keeps the $name placeholder behavior while loading', ({ name, placeholder }) => {
  expect(readPlaceholder(placeholder, source)).toEqual(reference.results[name]);
});

it('renders the authored content in the passive placeholder when there is no source', () => {
  const { content } = reference.results.noSource;
  expect(readPlaceholder(nested)).toEqual({ image: false, background: false, progress: false, content });
  expect(readPlaceholder('Waiting').content).toBe(reference.results.noSourceText.content);
});
