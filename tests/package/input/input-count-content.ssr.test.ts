import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import InputCountContentFixture from '../../browser/fixtures/InputCountContentFixture.svelte';

it('renders nested formatter snippets with their own field data in the built package', () => {
  const { body } = render(InputCountContentFixture);
  const markup = body.replace(/<!--[\s\S]*?-->/g, '');

  expect(markup).toContain('Count 0: <strong>3 / 12</strong> <span data-count-value="😀x">units</span>');
  expect(markup).toContain('Count 0: <strong>2 / 4</strong> <span data-count-value="😀x">units</span>');
  expect(markup).toContain('Count 0: <strong>2 / 5</strong> <span data-count-value="😀z">units</span>');
  expect(markup).toMatch(/<input(?=[^>]* name="input")(?=[^>]* maxlength="12")/i);
  expect(markup).toMatch(/<textarea(?=[^>]* name="area")(?=[^>]* maxlength="12")/i);
  expect(markup).toMatch(/<textarea(?=[^>]* name="mentions")(?=[^>]* maxlength="12")/i);
});
