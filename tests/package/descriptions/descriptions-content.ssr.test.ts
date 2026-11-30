import { Descriptions, type DescriptionsContent, type RenderEmptyContent } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/DescriptionsContentFixtures.svelte';

it('renders structured header and cell slots without stringifying authored nodes', () => {
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<DescriptionsContent>();
  const { body } = render(Fixture, { props: { sample: 1 } });
  const markup = body.replace(/<!--.*?-->/g, '').replace(/>\s+</g, '><');

  expect(markup).toContain('Project <em>First</em> 0');
  expect(markup).toMatch(/Action <button[^>]*>Copy<\/button> 0/);
  expect(markup).toContain('Name <b>First</b> 0');
  expect(markup).toMatch(/Draft <input[^>]*name="draft"[^>]*>0/);
});

it('keeps empty arrays, true, and zero in their own slots', () => {
  const { body } = render(Descriptions, {
    props: {
      title: true, extra: [], items: [
        { key: 'zero', label: [], children: 0 },
        { key: 'omitted', label: false, children: '' }
      ]
    }
  });
  const markup = body.replace(/<!--.*?-->/g, '');

  expect(markup).toMatch(/class="ant-descriptions-title"[^>]*><\/div>/);
  expect(markup).toMatch(/class="ant-descriptions-extra"[^>]*><\/div>/);
  expect(markup.match(/class="ant-descriptions-item-label"[^>]*><\/span>/g)).toHaveLength(1);
  expect(markup.match(/class="ant-descriptions-item-content"[^>]*>0<\/span>/g)).toHaveLength(1);
});
