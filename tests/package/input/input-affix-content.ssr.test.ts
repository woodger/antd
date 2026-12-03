import { RangePicker } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import InputAffixContentFixture from '../../browser/fixtures/InputAffixContentFixture.svelte';

it('renders composed Input affixes and provider icons in the package on the server', () => {
  const { body } = render(InputAffixContentFixture, { props: { group: 'editors' } });
  const markup = body.replace(/<!--[\s\S]*?-->/g, '');

  for (const label of ['Prefix', 'Suffix', 'Clear', 'Mention clear', 'Show', 'Search']) {
    expect(markup).toContain(`${label} 0: 0 <strong data-affix-fragment`);
  }
  expect(markup).toContain('<span>Submit 0: </span><span>0 </span><span><strong data-affix-fragment');
});

it('renders composed picker affixes, separators, and multiple remove icons on the server', () => {
  const { body } = render(InputAffixContentFixture, { props: { group: 'pickers' } });
  const markup = body.replace(/<!--[\s\S]*?-->/g, '');

  for (const label of ['Prefix', 'Suffix', 'Clear', 'Clock', 'Local separator', 'Provider separator', 'Remove']) {
    expect(markup).toContain(`${label} 0: 0 <strong data-affix-fragment`);
  }
});

it('keeps zero and false separators without substituting the default arrow', () => {
  const zero = render(RangePicker, { props: { separator: 0 } }).body;
  const empty = render(RangePicker, { props: { separator: false } }).body;
  const defaultSeparator = render(RangePicker, { props: { separator: null } }).body;

  expect(zero.replace(/<!--[\s\S]*?-->/g, '')).toContain('<span class="ant-picker-separator">0</span>');
  expect(empty.replace(/<!--[\s\S]*?-->/g, '')).toContain('<span class="ant-picker-separator"></span>');
  expect(defaultSeparator).toContain('data-icon="swap-right"');
});
