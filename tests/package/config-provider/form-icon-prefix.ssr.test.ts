import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/FormIconPrefixFixtures.svelte';

it('renders the form icon classes and their CSP-protected styles on the server', () => {
  const { body, head } = render(Fixture);

  expect(body).toContain('glyph glyph-eye-invisible');
  expect(body).toContain('glyph glyph-close-circle');
  expect(body).toContain('glyph glyph-question-circle');
  expect(body).toContain('glyph glyph-loading glyph-spin');
  expect(body).toContain('local local-check-circle');
  expect(body).toContain('anticon anticon-eye-invisible');

  const styles = [...head.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/g)];
  const iconStyles = styles.filter(([, attrs]) => attrs.includes('data-ant-svelte-theme="icon-prefix:glyph"'));
  const buttonStyles = styles.filter(([, attrs]) => attrs.includes('button-prefix:ant-btn:ant:glyph"'));

  expect(iconStyles).toHaveLength(1);
  expect(iconStyles[0]?.[1]).toContain('nonce="form-icon-nonce"');
  expect(iconStyles[0]?.[2]).toContain('[class~="glyph-spin"]');
  expect(buttonStyles[0]?.[1]).toContain('nonce="form-icon-nonce"');
  expect(buttonStyles[0]?.[2]).toContain('[data-ant-button-icon-prefix="glyph"]');
});
