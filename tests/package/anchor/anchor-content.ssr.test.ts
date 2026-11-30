import type { AnchorContent, AnchorItem, RenderEmptyContent } from '@woodger/antd';
import { expect, expectTypeOf, it } from 'vitest';
import { renderAnchorContent } from '../../browser/fixtures/anchor-content.server';

it('renders nested Anchor titles without adding text for boolean or nullish entries', () => {
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<AnchorContent>();
  expectTypeOf<AnchorItem['title']>().toEqualTypeOf<AnchorContent>();

  const markup = renderAnchorContent('vertical').body.replace(/<!--.*?-->/g, '');

  expect(markup).toMatch(
    /href="#team">\s*Team <strong data-anchor-heading="">First<\/strong> 0\s*<\/a>/
  );
  expect(markup).toMatch(/href="#notes">\s*Notes 0\s*<\/a>/);
  expect(markup).toContain('href="#summary" title="Overview">');
  expect(markup).toMatch(/href="#empty">\s*<\/a>/);
});

it('renders structured top-level titles and omits nested links in horizontal mode', () => {
  const { body } = renderAnchorContent('horizontal');

  expect(body).toContain('<strong data-anchor-heading="">First</strong>');
  expect(body).not.toContain('href="#notes"');
});
