import type { Snippet } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import type {
  FormConfig, FormContentRenderer, FormItemRenderContext, FormItemRenderer, FormItemRenderProps,
  FormListFieldData, FormListMeta, FormListOperation, FormListProps, FormListRenderer,
  FormProps, FormRequiredMark, FormRequiredMarkInfo, FormRequiredMarkRenderer, FormRenderContext,
  RenderEmptyContent
} from '@woodger/antd';
import reference from '../../reference/ant-design-form-render-values-reference.json';
import Fixture from '../../browser/fixtures/FormRenderValuesFixture.svelte';
import type { FormRenderProfile } from '../../browser/form/form-render-values-driver';

type Values = { note: string; flag: boolean; reserve: number; };
expectTypeOf<FormProps<Values>['render']>()
  .toEqualTypeOf<Snippet<[FormRenderContext<Values>]> | FormContentRenderer<Values> | undefined>();
expectTypeOf<FormItemRenderProps['render']>()
  .toEqualTypeOf<Snippet<[FormItemRenderContext]> | FormItemRenderer>();
expectTypeOf<FormRequiredMarkRenderer['render']>()
  .toEqualTypeOf<(label: RenderEmptyContent, info: FormRequiredMarkInfo) => RenderEmptyContent>();
expectTypeOf<FormConfig['requiredMark']>().toEqualTypeOf<FormRequiredMark | undefined>();
expectTypeOf<FormListProps['children']>()
  .toEqualTypeOf<Snippet<[FormListFieldData[], FormListOperation, FormListMeta]> | FormListRenderer>();

/** Убирает служебные комментарии SSR, чтобы проверить отражённый текст. */
function markup(profile: FormRenderProfile) {
  return render(Fixture, { props: { profile } }).body.replace(/<!--[\s\S]*?-->/g, '');
}

it('renders a computed Form from the full initial store and suppresses fallback children', () => {
  const { rows, ...initial } = reference.ssr.calls.form.values;
  expect(rows).toEqual(['First']);
  expect(reference.ssr.calls.form.sameValues).toBe(true);
  const html = markup('form');

  expect(html).toContain(`${JSON.stringify(initial)}0`);
  expect(html).not.toContain('Fallback');
});

it('renders a computed FormItem from the initial snapshot before subscribing to store updates', () => {
  const { rows, ...values } = reference.ssr.calls.item;
  expect(rows).toEqual(['First']);
  const content = JSON.stringify({ values, live: values.note });
  expect(markup('item')).toContain(`${content}0`);
});

it('renders computed FormList content with indexed fields and its relative field context', () => {
  expect(reference.ssr.calls.list.fields).toEqual([
    { name: 0, key: 0, isListField: true, fieldKey: 0 }
  ]);
  expect(reference.ssr.calls.list.operations).toEqual(['add', 'remove', 'move']);
  const html = markup('list');
  const editor = html.match(/<input\b[^>]*id="render-editor"[^>]*>/)?.[0];

  expect(html).toContain(reference.profiles.list[0].text);
  expect(editor).toContain('name="rows_0"');
  expect(editor).toContain('value="First"');
});

it('renders computed required marks from trimmed label content with the native association', () => {
  expect(reference.ssr.content).toEqual([true, true, true]);
  expect(reference.ssr.calls.mark).toEqual({ label: 'Name', required: true });
  const html = markup('mark');

  expect(html).toMatch(/<label\b[^>]*for="[^"]+"[^>]*title="Name:">Name0\s*<b>Required<\/b>/);
  expect(html).toContain('ant-form-item-required-mark-optional');
  expect(html).toContain('ant-form-item-tooltip');
  expect(html).toMatch(/<input\b[^>]*\brequired(?:="")?[\s>]/);
});
