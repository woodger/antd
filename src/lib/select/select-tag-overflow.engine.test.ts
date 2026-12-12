import { describe, expect, it } from 'vitest';
import reference from '../../../tests/browser/fixtures/ant-design-select-tag-count-reference.json';
import { getSelectTagCount } from '../../../tests/browser/fixtures/select-tag-count-cases';
import { distinctCases } from '../../../tests/reference/distinct-cases';
import { getResponsiveTagCount, getSelectTagOverflow } from './select-tag-overflow.engine';
import type { SelectOption } from '../types';

describe('Select numeric tag count source boundaries', () => {
  const cases = [];
  for (const entry of reference.cases) {
    const { id, values, options } = entry.sample;
    const count = getSelectTagCount(entry.sample.count);
    if (count === 'responsive') {
      continue;
    }

    const tags = values.map(value => {
      const option = options.find(item => item.value === value);
      if (!option) {
        throw new Error(`Missing tag option ${value} for ${id}`);
      }
      return option;
    });

    const expected = id === 'nan' ? options.map(option => option.label)
      : entry.tags.filter(tag => options.some(option => option.label === tag.title))
        .map(tag => tag.title);

    const omitted = 'omitted' in entry ? entry.omitted : undefined;
    cases.push({ id, count, tags, expected, omitted });
  }

  for (const entry of distinctCases(cases)) {
    it(`retains source visible tag order for ${entry.id}`, () => {
      const result = getSelectTagOverflow<string | number>(entry.tags, entry.count);

      expect(result.visible.map(tag => tag.label)).toEqual(entry.expected);
      if (entry.omitted !== undefined) {
        expect(JSON.parse(JSON.stringify(result.omitted))).toEqual(entry.omitted);
      }
    });
  }

  it('preserves frozen owner values and keeps numeric/string keys in fresh omitted records', () => {
    const options: readonly SelectOption<string | number>[] = Object.freeze([
      Object.freeze({ value: 0, label: 'Number' }),
      Object.freeze({ value: '0', label: 'String', disabled: true })
    ]);
    const result = getSelectTagOverflow(options, 0);

    expect(result.visible).toEqual([]);
    expect(result.omitted).toEqual([
      { value: 0, key: 0, label: 'Number', disabled: undefined },
      { value: '0', key: '0', label: 'String', disabled: true }
    ]);
    result.omitted[0].label = 'Owner override';

    expect(options[0].label).toBe('Number');
    expect(getSelectTagOverflow(options).visible).toBe(options);
    expect(getSelectTagOverflow(options, Number.NaN).visible).toBe(options);
  });

  it('fits every tag before reserving rest and otherwise finds the largest fitting prefix', () => {
    expect(getResponsiveTagCount([50, 60, 40], 150, 1000)).toBe(3);
    expect(getResponsiveTagCount([50, 60, 40], 140, 20)).toBe(2);
    expect(getResponsiveTagCount([50, 60, 40], 100, 20)).toBe(1);
    expect(getResponsiveTagCount([50], 49, 20)).toBe(0);
    expect(getResponsiveTagCount([], 0, 20)).toBe(0);
  });

  it('retains rich labels and current title metadata in omitted values without cloning content', () => {
    const label = Object.freeze(['Alpha', 0]);
    const option = Object.freeze({ value: 'a', label, disabled: false, title: 'Current title' });
    const result = getSelectTagOverflow([option], 0);

    expect(result.omitted).toEqual([{
      label,
      value: 'a',
      key: 'a',
      disabled: false,
      title: 'Current title'
    }]);
    expect(result.omitted[0].label).toBe(label);
    expect(Object.keys(result.omitted[0])).toEqual(['label', 'value', 'key', 'disabled', 'title']);
  });
});
