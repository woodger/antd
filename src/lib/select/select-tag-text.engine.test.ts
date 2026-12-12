import { describe, expect, it } from 'vitest';
import reference from '../../../tests/browser/fixtures/ant-design-select-tag-text-reference.json';
import { getTagTextLimit } from '../../../tests/browser/fixtures/tag-text-cases';
import { distinctCases } from '../../../tests/reference/distinct-cases';
import { getSelectTagText } from './select-tag-text.engine';

describe('Select and Cascader tag text source boundaries', () => {
  // Select and Cascader pass the same scalar values to the truncation function.
  const cases = reference.cases.map(({ sample, tags }) => {
    const { id, text, length } = sample;
    let expected = tags[0].text;
    if (id.endsWith('-emoji-split')) expected = '...';
    if (id.endsWith('-middle-pair')) expected = 'A...';

    return { id, text, length: getTagTextLimit(length), expected, title: tags[0].title };
  });

  for (const sample of distinctCases(cases)) {
    it(`preserves source truncation and complete Unicode pairs for ${sample.id}`, () => {
      expect(getSelectTagText(sample.text, sample.length)).toBe(sample.expected);
      expect(sample.title).toBe(sample.text);
    });
  }

  it('keeps original strings and only removes a high surrogate when its paired low is omitted', () => {
    expect(getSelectTagText('😀x', 1)).toBe('...');
    expect(getSelectTagText('😀x', 2)).toBe('😀...');
    expect(getSelectTagText('x😀y', 2)).toBe('x...');
    expect(getSelectTagText('x😀y', 3)).toBe('x😀...');
    expect(getSelectTagText('😀', 2)).toBe('😀');
    expect(getSelectTagText('e\u0301clair', 1)).toBe('e...');
    expect(getSelectTagText('original')).toBe('original');
  });

  it('truncates numeric labels and leaves rich labels opaque', () => {
    const content = ['Alpha', 0];
    const snippet = () => { throw Error('Tag truncation must not execute a snippet'); };

    expect(getSelectTagText(1234, 2)).toBe('12...');
    expect(getSelectTagText(0)).toBe(0);
    expect(getSelectTagText(content, 1)).toBe(content);
    expect(getSelectTagText(snippet, 1)).toBe(snippet);
    expect(getSelectTagText(false, 0)).toBe(false);
  });
});
