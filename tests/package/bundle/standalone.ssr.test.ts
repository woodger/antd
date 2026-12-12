import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import Standalone from './Standalone.svelte';

test('standalone controls inherit scoped prefixes and Grid media without leaking into the next render', () => {
  const custom = render(Standalone, { props: { prefix: 'suite' } });
  const standard = render(Standalone);

  for (const slot of ['input', 'checkbox', 'select', 'btn', 'col']) {
    expect(custom.body).toContain('suite-' + slot);
    expect(standard.body).toContain('ant-' + slot);
  }

  expect(custom.body).toContain('value="Ada"');
  expect(custom.body).toContain('type="password"');
  expect(custom.body).toContain('First');
  expect(custom.body).toContain('suite-btn-rtl');
  expect(custom.head).toContain('@media (min-width: 816px)');
  expect(custom.head).toContain('.suite-col-md-12');
  expect(custom.head).toContain('.suite-input');
  expect(standard.head).not.toContain('.suite-');
  expect(standard.head).toContain('.ant-col-md-12');
});
