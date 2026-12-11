import {
  Cascader, Select, TreeSelect,
  type CascaderOmittedTag, type CascaderOmittedValue, type CascaderProps, type RenderEmptyContent,
  type SelectOmittedTag, type SelectProps, type TreeSelectLabeledValue, type TreeSelectProps,
  type TreeSelectValue
} from '@woodger/antd';
import { createRawSnippet, type Snippet } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  tagPlaceholderContent, tagPlaceholderMarkup, tagPlaceholderOptions, tagPlaceholderParent,
  tagPlaceholderProfiles, tagPlaceholderRecords
} from '../../browser/fixtures/tag-placeholder-cases';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-tag-placeholder-reference.json';

type Scenario = typeof reference.cases[number];
type OmittedTag = SelectOmittedTag<string | number> | CascaderOmittedValue | TreeSelectLabeledValue;
type TagRenderer = Extract<NonNullable<TreeSelectProps['tagRender']>, { render: unknown; }>;
const sourcePaths = tagPlaceholderOptions.map(({ value }) => [tagPlaceholderParent, value]);
const treeData = tagPlaceholderOptions.map(({ value, label, disabled }) => ({ value, title: label, disabled }));
const rich = createRawSnippet(() => ({ render: () => '<em data-placeholder-label>Rich beta</em>' }));
const marker = createRawSnippet(() => ({ render: () => '<b data-placeholder-marker>Hidden</b>' }));
const treeTitle = createRawSnippet<[typeof treeData[number]]>(node => ({
  /** Makes the rendered label opaque on both frameworks while preserving its source node. */
  render: () => node().value === 'b'
    ? '<em data-placeholder-label>Rich beta</em>' : `<span>${node().title}</span>`
}));

/** Exercises the installed package using the source scenario's value, mode, and renderer. */
function captureNative(entry: Scenario) {
  const profile = tagPlaceholderProfiles.find(item => item.id === entry.id);
  if (!profile) {
    throw new Error('Unknown tag placeholder profile ' + entry.id);
  }
  const { output } = profile;
  const single = profile.id === 'single';
  const values = profile.id === 'no-selection' ? [] : tagPlaceholderOptions.map(option => option.value);
  const paths = profile.id === 'no-selection' ? [] : sourcePaths;
  const trace: unknown[][] = [];

  /** Echoes the full labels or returns the scalar and empty cases from the source fixture. */
  function placeholder(omitted: OmittedTag[]): RenderEmptyContent {
    trace.push(['placeholder', tagPlaceholderRecords(omitted)]);
    switch (output) {
      case 'labels': return [marker, omitted.map(item => item.label as RenderEmptyContent)];
      case 'markup': return [marker, [' ', 0]];
      case 'zero': return 0;
      case 'title': return 'Computed title';
      case 'false': return false;
      case 'null': return null;
      default: return undefined;
    }
  }

  const tagRender: TagRenderer = {
    /** Records whether the computed placeholder is available before the ordinary tags. */
    render(info) {
      const { isMaxTag, label, value } = info;
      trace.push(isMaxTag ? ['summary', tagPlaceholderContent(label)] : ['item', value]);
      return isMaxTag ? label : null;
    }
  };
  const shared = {
    maxTagCount: profile.count ?? undefined, maxTagTextLength: 2,
    maxTagPlaceholder: { render: placeholder }, tagRender: profile.customTag ? tagRender : undefined
  };
  const hasAuthoredLabels = output === 'labels';
  let body: string;
  switch (entry.family) {
    case 'Select':
      ({ body } = single
        ? render(Select, { props: { ...shared, defaultValue: values[0], options: tagPlaceholderOptions } })
        : render(Select, { props: {
          ...shared, mode: 'multiple', defaultValue: values, options: tagPlaceholderOptions,
          labelRender: hasAuthoredLabels ? item => item.value === 'b' ? rich
            : tagPlaceholderOptions.find(option => option.value === item.value)?.label : undefined
        } }));
      break;
    case 'Cascader': {
      const options = [{ value: tagPlaceholderParent, label: 'Group', children: tagPlaceholderOptions }];
      ({ body } = single
        ? render(Cascader, { props: { ...shared, options, defaultValue: paths[0] } })
        : render(Cascader, { props: {
          ...shared, multiple: true, options, defaultValue: paths, showCheckedStrategy: Cascader.SHOW_CHILD,
          displayRender: hasAuthoredLabels ? {
            render: labels => labels[1] === 'Full beta' ? ['Path ', rich, 0] : labels[1]
          } : undefined
        } }));
      break;
    }
    case 'TreeSelect':
      ({ body } = render(TreeSelect<TreeSelectValue, typeof treeData[number]>, { props: {
        ...shared, treeData, multiple: !single, defaultValue: single ? values[0] : values,
        treeTitleRender: hasAuthoredLabels ? treeTitle : undefined
      } }));
      break;
    default: throw new Error('Unknown tag placeholder family ' + entry.family);
  }

  // Native responsive SSR retains ordinary tags for its own layout, so compare the overflow hook.
  const calls = profile.count === 'responsive' ? trace.filter(call => call[0] !== 'item') : trace;
  return { calls, markup: tagPlaceholderMarkup(body, !profile.customTag) };
}

describe('Value-producing maxTagPlaceholder in the built package', () => {
  it('keeps each Snippet signature and exposes the family record types', () => {
    type SelectPlaceholder = NonNullable<SelectProps<number, 'tags'>['maxTagPlaceholder']>;
    type CascaderPlaceholder = NonNullable<CascaderProps['maxTagPlaceholder']>;
    type TreePlaceholder = NonNullable<TreeSelectProps['maxTagPlaceholder']>;
    type SelectProducer = Extract<SelectPlaceholder, { render: unknown; }>;
    type CascaderProducer = Extract<CascaderPlaceholder, { render: unknown; }>;
    type TreeProducer = Extract<TreePlaceholder, { render: unknown; }>;

    expectTypeOf<Extract<SelectPlaceholder, Snippet<[SelectOmittedTag<string | number>[]]>>>()
      .toEqualTypeOf<Snippet<[SelectOmittedTag<string | number>[]]>>();
    expectTypeOf<Snippet<[CascaderOmittedTag[]]>>().toExtend<CascaderPlaceholder>();
    expectTypeOf<Extract<TreePlaceholder, Snippet<[TreeSelectLabeledValue[]]>>>()
      .toEqualTypeOf<Snippet<[TreeSelectLabeledValue[]]>>();
    expectTypeOf<SelectProducer['render']>()
      .toEqualTypeOf<(omitted: SelectOmittedTag<string | number>[]) => RenderEmptyContent>();
    expectTypeOf<CascaderProducer['render']>()
      .toEqualTypeOf<(omitted: CascaderOmittedValue[]) => RenderEmptyContent>();
    expectTypeOf<TreeProducer['render']>()
      .toEqualTypeOf<(omitted: TreeSelectLabeledValue[]) => RenderEmptyContent>();
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2,
      archives: expect.arrayContaining([expect.objectContaining({ sha256: registry.upstream.archiveSha256 })])
    });
  });

  it.each(reference.cases)('matches $family $id callback order, data, and content', entry => {
    const actual = captureNative(entry);
    expect(actual.calls).toEqual(entry.trace);
    expect(actual.markup).toEqual(entry.markup);
  });

  it('treats nested Select literals as content independently of the producer form', () => {
    const { body } = render(Select, { props: {
      options: tagPlaceholderOptions, mode: 'multiple', defaultValue: ['a'], maxTagCount: 0,
      maxTagPlaceholder: [marker, [false, 0, null]]
    } });
    expect(tagPlaceholderMarkup(body).markers).toEqual(['marker']);
  });
});
