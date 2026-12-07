import {
  AutoComplete, Select, type AutoCompleteProps, type RenderEmptyContent, type SelectFlattenOption
} from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it, vi } from 'vitest';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-select-option-producer-reference.json';

it('publishes the raw generic AutoComplete option and current flat index', () => {
  type RawChoice = { code: string; caption: string; detail: string; };
  type Producer = Extract<AutoCompleteProps<RawChoice>['optionRender'], { render: unknown; }>;
  expectTypeOf<Producer['render']>().toEqualTypeOf<(
    option: SelectFlattenOption<string, RawChoice>, info: { index: number; }
  ) => RenderEmptyContent>();

  expect(reference.reference.revision).toBe(registry.upstream.revision);
  expect(reference.reference.archives.at(-1)?.sha256).toBe(registry.upstream.archiveSha256);
});

for (const sample of reference.server) {
  it(`keeps ${sample.family} option producers deferred in SSR with open=${sample.open}`, () => {
    const produce = vi.fn(() => 'Produced option');
    const props = {
      open: sample.open, options: [{ value: 'one', label: 'First' }], defaultValue: 'one',
      optionRender: { render: produce }, name: 'choice'
    };

    const { body } = sample.family === 'Select'
      ? render(Select<string>, { props }) : render(AutoComplete, { props });

    expect(produce.mock.calls).toEqual(sample.calls);
    expect(body).not.toContain('Produced option');
    expect(body.includes('ant-select-item-option-content')).toBe(sample.popup);
    expect(body).toContain(`value="${sample.family === 'Select' ? 'First' : 'one'}"`);
  });
}
