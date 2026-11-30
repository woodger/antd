import { describe, expect, it } from 'vitest';
import reference from '../../browser/fixtures/ant-design-button-style-reference.json'
  with { type: 'json' };
import { renderButtonStyle } from '../../browser/fixtures/button-style-hydration.server';

describe('Button CSS objects in package SSR', () => {
  it('serializes the same authored declarations for native, anchor and loading buttons', () => {
    const { body } = renderButtonStyle();
    const roots = /<(?:button|a)\b[^>]*id="(?:native|link|spinner|custom)"[^>]*>/g;
    const tags = body.match(roots);
    const authored = Object.entries(reference.frames[0].root).map(([key, value]) => `${key}:${value}`);

    expect(tags).toHaveLength(4);
    for (const tag of tags ?? []) {
      const style = tag.match(/\bstyle="([^"]*)"/)?.[1];
      expect(style?.split(';')).toEqual(expect.arrayContaining(authored));
    }
    expect(body).not.toContain('[object Object]');
  });
});
