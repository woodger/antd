import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/UploadIconPrefixFixtures.svelte';

it('renders Upload icon namespaces and their scoped rules with the provider nonce', () => {
  const { body, head } = render(Fixture);

  expect(body).toContain('glyph glyph-paper-clip');
  expect(body).toContain('glyph glyph-picture');
  expect(body).toContain('glyph glyph-eye');
  expect(body).toContain('glyph glyph-loading glyph-spin');
  expect(body).toContain('anticon anticon-paper-clip');
  expect(body).toContain('data-ant-upload-icon-prefix="glyph"');
  expect(body).toMatch(/<svg\b[^>]*viewBox="0 0 1024 1024"[^>]*data-icon="loading"/);
  expect(head).toMatch(
    /<style[^>]*data-ant-svelte-theme="upload-prefix:ant-upload:glyph"[^>]*nonce="upload-icon-nonce"/
  );
  expect(head).toContain('[class~="glyph-eye"]');
});
