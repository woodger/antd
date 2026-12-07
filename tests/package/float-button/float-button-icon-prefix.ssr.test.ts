import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/FloatButtonIconPrefixFixtures.svelte';

it('renders the FloatButton icon namespaces and themed sizing with the provider nonce', () => {
  const { body, head } = render(Fixture, { props: { backTopInitiallyVisible: true } });

  expect(body).toContain('glyph glyph-file-text');
  expect(body).toContain('glyph glyph-vertical-align-top');
  expect(body).toContain('anticon anticon-file-text');
  expect(body).toContain('data-ant-float-icon-prefix="glyph"');
  expect(body).toMatch(/<svg\b[^>]*viewBox="64 64 896 896"[^>]*data-icon="vertical-align-top"/);
  expect(head).toMatch(
    /<style[^>]*data-ant-svelte-theme="float-button-prefix:ant-float-btn:ant:glyph"[^>]*nonce="float-icon-nonce"/
  );
  expect(head).toContain('[class~="glyph"]{font-size:calc(var(--ant-font-size-icon) * 1.5);}');
});
