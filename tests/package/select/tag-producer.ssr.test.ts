import {
  AutoComplete, Cascader, Select, TreeSelect,
  type RenderEmptyContent, type SelectProps, type SelectTagInfo, type TreeSelectProps
} from '@woodger/antd';
import { createRawSnippet, type Snippet } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { tagProducerMetadata, tagProducerOptions } from '../../browser/select/tag-producer-driver';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-tag-producer-reference.json';

type Producer = Extract<NonNullable<TreeSelectProps['tagRender']>, { render: unknown; }>;
const defaultValue = tagProducerOptions.map(option => option.value);
const treeData = tagProducerOptions.map(({ value, label }) => ({ value, title: label }));

/** Renders the fixture through each component's public uncontrolled selection API. */
function renderTags(name: string, maxTagCount: number | undefined, tagRender: Producer) {
  const shared = { maxTagCount, maxTagTextLength: 2, maxTagPlaceholder: maxTagCount === 1 ? 0 : undefined, tagRender };
  switch (name) {
    case 'Select': return render(Select, { props: {
      ...shared, options: tagProducerOptions, defaultValue, mode: 'multiple'
    } });
    case 'Cascader': return render(Cascader, { props: {
      ...shared, options: tagProducerOptions, defaultValue: defaultValue.map(value => [value]), multiple: true
    } });
    case 'TreeSelect': return render(TreeSelect, { props: { ...shared, treeData, defaultValue, multiple: true } });
    case 'AutoComplete': return render(AutoComplete, { props: { options: tagProducerOptions, defaultValue: 'a', tagRender } });
    default: throw new Error('Unknown tag producer component ' + name);
  }
}

describe('Value-producing tags in the built package', () => {
  it('keeps the public Snippet type and exposes typed values for a producer', () => {
    type Tags = NonNullable<SelectProps<number, 'tags'>['tagRender']>;
    type TagsProducer = Extract<Tags, { render: unknown; }>;
    type Info = Parameters<TagsProducer['render']>[0];
    expectTypeOf<Extract<Tags, Snippet<[SelectTagInfo<number | string>]>>>()
      .toEqualTypeOf<Snippet<[SelectTagInfo<number | string>]>>();
    expectTypeOf<SelectTagInfo['label']>().toEqualTypeOf<Snippet>();
    expectTypeOf<Info['label']>().toEqualTypeOf<RenderEmptyContent>();
    expectTypeOf<Extract<Info, { isMaxTag: false; }>['value']>().toEqualTypeOf<number | string>();
    expectTypeOf<Extract<Info, { isMaxTag: true; }>['onClose']>().toEqualTypeOf<undefined>();
    expect(reference.reference).toMatchObject({ version: registry.upstream.version, revision: registry.upstream.revision,
      archives: expect.arrayContaining([expect.objectContaining({ sha256: registry.upstream.archiveSha256 })]), repeat: 2 });
  });

  it.each(reference.server)('matches $name server calls and markup with maxTagCount=$maxTagCount', entry => {
    const calls: ReturnType<typeof tagProducerMetadata>[] = [];
    const tagRender: Producer = {
      /** Marks the fixture selection so the server output distinguishes regular and summary tags. */
      render(info) {
        calls.push(tagProducerMetadata(info));
        const marker = info.isMaxTag ? 'summary' : info.value;
        return createRawSnippet(() => ({ render: () => `<b data-produced-ssr="${marker}"></b>` }));
      }
    };

    const { body } = renderTags(entry.name, entry.maxTagCount ?? undefined, tagRender);

    expect(calls).toEqual(entry.calls);
    expect(Array.from(body.matchAll(/data-produced-ssr="([^"]+)"/g), match => match[1])).toEqual(entry.mounted);
  });
});
