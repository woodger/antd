import { Cascader, type CascaderProps, type SelectInputContext } from '@woodger/antd';
import type { ComponentProps } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/CascaderEditorFixtures.svelte';
import reference from '../../reference/ant-design-cascader-editor-ssr-reference.json';

it('renders authored Cascader editor attributes and controlled text on the server', () => {
  const { body } = render(Fixture, { props: { profile: 'controlled', initiallyOpen: true } });
  const editor = body.match(/<textarea[^>]*>Or<\/textarea>/)?.[0];

  expect(editor).toContain('name="query"');
  expect(editor).toContain('rows="2"');
  expect(editor).toContain('placeholder="Authored filter"');
  expect(editor).toContain('width:96px');
  expect(editor).toContain('aria-expanded="true"');
  expect(editor).not.toContain('border-color');
  expect(body).toContain('data-ant-native-select-component-ssr');
  expect(body).toContain('ant-cascader-menu-item-content');
});

it('keeps default input bindings typed and supports a typed registered textarea', () => {
  type Props = ComponentProps<typeof Cascader>;
  expectTypeOf<Props['inputElement']>().toEqualTypeOf<HTMLInputElement | undefined>();
  type TextareaProps = CascaderProps<{ value: 0; label: string; }, false, 'value', HTMLTextAreaElement>;
  expectTypeOf<TextareaProps['inputElement']>()
    .toEqualTypeOf<HTMLTextAreaElement | HTMLInputElement | undefined>();
  expectTypeOf<SelectInputContext<HTMLTextAreaElement>['attributes']['rows']>()
    .toEqualTypeOf<number | null | undefined>();

  const { body } = render(Fixture, { props: { profile: 'trigger' } });
  expect(body).toContain('Choose with trigger');
  expect(body).not.toContain('<textarea');
  expect(body).not.toContain('data-ant-native-select-component-ssr');
});

it('serializes the source closed multiple query according to autoClearSearchValue', () => {
  type Choice = { value: number; label: string; };
  const options = [{ value: 0, label: 'Origin' }];

  for (const sample of reference.cases.filter(sample => sample.id.startsWith('multiple-'))) {
    const props: CascaderProps<Choice, true, 'value', HTMLTextAreaElement> = {
      options, id: 'probe-path', 'aria-label': 'Select path', placeholder: 'Find path', multiple: true,
      components: { input: { element: 'textarea', props: {
        name: 'query', rows: 2, placeholder: 'Authored filter',
        style: { width: 96, color: 'rgb(20, 65, 90)' }
      } } },
      showSearch: { searchValue: 'Or', autoClearSearchValue: sample.id !== 'multiple-retained' }
    };
    const { body } = render(Cascader<Choice, true, 'value', HTMLTextAreaElement>, { props });
    const text = /<textarea[^>]*>(.*?)<\/textarea>/;
    const editor = body.match(text);

    expect(editor?.[1]).toBe(sample.html.match(text)?.[1]);
    expect(editor?.[0]).toContain('width:96px');
  }
});
