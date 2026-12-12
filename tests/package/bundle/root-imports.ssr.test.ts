import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import RootImports from './RootImports.svelte';

test('scopes control prefixes and responsive Grid styles to a single render', () => {
  const custom = render(RootImports, { props: { prefix: 'suite' } });
  const standard = render(RootImports);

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
