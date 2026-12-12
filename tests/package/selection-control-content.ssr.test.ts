import {
  Checkbox, Radio, CheckboxGroup, RadioGroup, type CheckboxContent, type CheckboxGroupProps,
  type CheckboxProps, type RadioContent, type RadioGroupProps, type RadioProps, type SwitchContent,
  type SwitchProps
} from '@woodger/antd';
import { createRawSnippet } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import reference from '../browser/fixtures/ant-design-selection-control-content-reference.json'
  with { type: 'json' };
import Fixture from '../browser/fixtures/SelectionContentFixtures.svelte';

it('renders checkbox, radio and switch labels with nested markup and zero on the server', () => {
  expectTypeOf<CheckboxProps['children']>().toEqualTypeOf<CheckboxContent>();
  expectTypeOf<RadioProps['children']>().toEqualTypeOf<RadioContent>();
  expectTypeOf<SwitchProps['checkedChildren']>().toEqualTypeOf<SwitchContent>();

  const markup = render(Fixture, { props: { direction: 'rtl' } }).body.replace(/<!--.*?-->/g, '');

  expect(markup).toContain('data-ant-checkbox-label="">0</span>');
  expect(markup).toContain('Review <strong>First</strong> 0</span>');
  expect(markup).toContain('Advanced <strong>First</strong> 0</span>');
  expect(markup).toContain('On <strong>First</strong> 0</span>');
  expect(markup).toContain('Off 0</span>');
  expect(markup).toContain('title="Review details"');
});

it('preserves source label slot presence for direct scalar and array children', () => {
  const labels: CheckboxContent[] = [undefined, null, false, true, '', ' ', 0, [], [false, null]];
  const { labelPresence } = reference.cases[0];

  const checkbox = labels.map(children => render(Checkbox, { props: { children } }).body);
  const radio = labels.map(children => render(Radio, { props: { children } }).body);

  expect(checkbox.map(body => body.includes('class="ant-checkbox-label"'))).toEqual(labelPresence);
  expect(radio.map(body => /class="ant-radio-label[ "]/.test(body))).toEqual(labelPresence);
});

it('renders authored group children after empty options and retains nonempty option precedence', () => {
  expectTypeOf<CheckboxGroupProps['children']>().toEqualTypeOf<CheckboxContent>();
  expectTypeOf<RadioGroupProps['children']>().toEqualTypeOf<RadioContent>();
  const text = createRawSnippet(() => ({ render: () => '<strong>Group title</strong>' }));
  const children = [false, [text, ' ', 0]] as const;

  const checkbox = render(CheckboxGroup, { props: { options: [], children } });
  const radio = render(RadioGroup, { props: { options: ['Base'], children } });

  expect(checkbox.body.replace(/<!--.*?-->/g, '')).toContain('<strong>Group title</strong> 0');
  expect(radio.body).toContain('Base');
  expect(radio.body).not.toContain('Group title');
});
