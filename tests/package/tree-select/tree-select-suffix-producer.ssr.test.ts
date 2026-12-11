import type { Snippet } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import type { TreeSelectProps, TreeSelectSuffix, TreeSelectSuffixInfo } from '@woodger/antd';
import Fixture from '../../browser/fixtures/TreeSelectSuffixProducerFixture.svelte';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-tree-select-suffix-producer-reference.json'
  with { type: 'json' };

/** Reads the stock affix and BaseSelect arrow class from the server HTML. */
function readAffix(body: string) {
  const root = body.match(/<div\b[^>]*\bdata-ant-tree-choice-control\b[^>]*>/)?.[0];
  const rootClasses = root?.match(/\sclass="([^"]*)"/)?.[1].split(/\s+/) ?? [];
  const suffix = body.match(/<div\b([^>]*class="[^"]*\bprobe-suffix-class\b[^"]*"[^>]*)>([\s\S]*?)<\/div>/);
  return {
    arrow: root ? rootClasses.includes('ant-select-show-arrow') : null,
    affix: suffix ? {
      text: suffix[2].replace(/<!--[\s\S]*?-->|<[^>]*>/g, '').trim(),
      art: Array.from(suffix[2].matchAll(/\bdata-suffix-art="([^"]+)"/g), match => match[1]),
      className: true,
      loading: suffix[1].includes('ant-select-suffix-loading'),
      feedback: suffix[2].includes('ant-form-item-feedback-icon')
    } : null
  };
}

it('exports the descriptor beside the existing suffix Snippet', () => {
  type Producer = Extract<TreeSelectSuffix, { render: unknown; }>;
  expectTypeOf<TreeSelectProps['suffix']>().toEqualTypeOf<TreeSelectSuffix>();
  expectTypeOf<Snippet<[TreeSelectSuffixInfo]>>().toExtend<TreeSelectSuffix>();
  expectTypeOf<Parameters<Producer['render']>[0]>().toEqualTypeOf<TreeSelectSuffixInfo>();
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision
  });
});

it.each(reference.cases)('computes the TreeSelect suffix for $profile during SSR', source => {
  const report: { info?: [string, unknown][]; } = {};
  const { body } = render(Fixture, { props: { profile: source.profile, report } });
  const { arrow, affix } = source.ssr.surface;

  expect(readAffix(body)).toEqual({ arrow, affix });
  expect(report.info).toEqual(source.ssr.info);
  expect(body.match(/<output data-suffix-events="">([^<]*)<\/output>/)?.[1]).toBe('[]');

  const editor = source.initial.surface.editor;
  if (editor) {
    // The native SSR field retains its requested opening while the producer receives the SSR state.
    const input = body.match(/<input\b[^>]*\bdata-ant-tree-choice-input\b[^>]*>/)?.[0];
    expect(input).toContain(`aria-expanded="${editor.open}"`);
  }
});
