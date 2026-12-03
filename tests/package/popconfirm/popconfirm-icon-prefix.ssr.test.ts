import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/PopconfirmIconPrefixFixtures.svelte';

it('renders the inherited warning glyph and scoped styles with the provider nonce', () => {
  const { body, head } = render(Fixture);

  expect(body).toContain('glyph glyph-exclamation-circle');
  expect(body).toContain('data-popconfirm-icon-prefix="glyph"');
  expect(body).toContain('data-icon="exclamation-circle"');
  expect(body).toMatch(/role="dialog"[^>]*\shidden(?:[\s=>])/);
  expect(head).toMatch(
    /<style[^>]*data-ant-svelte-theme="popconfirm-prefix:ant-popconfirm:glyph"[^>]*nonce="popconfirm-icon-nonce"/
  );
  expect(head).toContain('[class~="glyph"]');
});
