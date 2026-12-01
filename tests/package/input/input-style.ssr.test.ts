import { describe, expect, it } from 'vitest';
import { renderInputStyle } from '../../browser/fixtures/input-style-hydration.server';
import reference from '../../browser/fixtures/ant-design-input-style-reference.json' with { type: 'json' };

describe('Input family style props in package SSR', () => {
  for (const { profile, snapshots } of reference.cases) {
    it(`serializes the authored root declarations for ${profile}`, () => {
      const { body } = renderInputStyle(profile);
      const root = /<(?:input|textarea|span|div)\b[^>]*class="[^"]*\bprobe-root\b[^"]*"[^>]*>/;
      const tag = root.exec(body)?.[0];
      const inlineStyle = tag?.match(/\bstyle="([^"]*)"/)?.[1];
      const authored = Object.entries(snapshots[0].declarations.root).map(([key, value]) =>
        `${key}:${value}`
      );

      expect(inlineStyle?.split(';')).toEqual(expect.arrayContaining(authored));
      expect(body).not.toContain('[object Object]');
    });
  }
});
