import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import type { FormTooltipProps, RenderEmptyContent } from '@woodger/antd';
import reference from '../../reference/ant-design-form-tooltip-icon-reference.json';
import Fixture from '../../browser/fixtures/FormTooltipIconFixture.svelte';

expectTypeOf<FormTooltipProps['icon']>().toEqualTypeOf<RenderEmptyContent>();

it.each(reference.ssr)('matches composed tooltip icons during SSR for $id', ({ id, icon }) => {
  const { body } = render(Fixture, { props: { serverCase: id } });
  const content = body.match(/<span[^>]*class="ant-form-item-tooltip[^>]*>([\s\S]*?)<\/span>/)?.[1];
  const actual = content === undefined ? null : {
    text: content.replace(/<[^>]+>/g, '').trim(),
    parts: Array.from(content.matchAll(/data-form-hint="([^"]+)"/g), match => match[1]),
    glyph: content.includes('anticon-question-circle')
  };

  expect(actual).toEqual(icon);
  expect(body).toContain('for="form-icon-editor"');
  expect(body).not.toContain('popover-open');
});
