import type { ColorPickerContent, ColorPickerPreset, RenderEmptyContent } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/ColorPickerContentFixtures.svelte';
import PresetIconsFixture from '../../browser/fixtures/ColorPickerPresetIconsFixtures.svelte';

it('renders nested preset labels with the initial expanded state of each group', () => {
  expectTypeOf<ColorPickerPreset['label']>().toEqualTypeOf<ColorPickerContent>();
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<ColorPickerContent>();

  const markup = render(Fixture, { props: { direction: 'rtl' } }).body.replace(/<!--.*?-->/g, '');
  const headings = markup.match(/<button[^>]*class="preset-trigger[^"]*"[^>]*>[\s\S]*?<\/button>/g)
    ?? [];

  expect(headings).toHaveLength(2);
  expect(headings[0]).toContain('Brand <strong data-preset-emblem="">First</strong> 0</span>');
  expect(headings[0]).toContain('aria-expanded="true"');
  expect(headings[1]).toContain('Neutral 0</span>');
  expect(headings[1]).toContain('aria-expanded="false"');
  expect(markup).not.toContain('aria-label="rgb(0,0,0)"');
});

it('renders the preset glyph namespace and nonce for an initially open ColorPicker', () => {
  const { body, head } = render(PresetIconsFixture);

  expect(body.match(/class="glyph glyph-right\b/g)).toHaveLength(2);
  expect(body).toContain('aria-expanded="false"');
  expect(body).toContain('aria-expanded="true"');
  expect(head).toMatch(/data-ant-svelte-theme="icon-prefix:glyph"[^>]*nonce="preset-icon-nonce"/);
});
