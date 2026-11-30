import { type CascaderContent, type RenderEmptyContent } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/CascaderContentFixtures.svelte';

it('renders nested labels and icons in the standalone Panel', () => {
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<CascaderContent>();
  const { body } = render(Fixture, { props: { mode: 'panel' } });
  const markup = body.replace(/<!--.*?-->/g, '');

  expect(markup).toContain('NorthScope <b data-part="region">BadgeOnly</b> 0');
  expect(markup).toContain('Expand <b data-part="expand">Mark</b> 0');
  expect(markup).toContain('Solo <strong data-part="hub">Hub</strong> 0');
});

it('searches structured labels without reading snippet text or highlighting inside the array', () => {
  const { body } = render(Fixture, { props: {
    mode: 'single', initialOpen: true, initialSearch: 'NorthScope'
  } });
  const markup = body.replace(/<!--.*?-->/g, '');

  expect(markup).toContain('NorthScope <b data-part="region">BadgeOnly</b> 0 / East');
  expect(markup).toContain('NorthScope <b data-part="region">BadgeOnly</b> 0 / Bay');
  expect(markup).not.toContain('ant-cascader-menu-item-keyword');
});

it('renders a composed maxTagPlaceholder while keeping the first selected label', () => {
  const { body } = render(Fixture, { props: { mode: 'multiple' } });
  const markup = body.replace(/<!--.*?-->/g, '');

  expect(markup).toContain('>East</span>');
  expect(markup).toContain('More <b data-part="rest">Mark</b> 0');
  expect(markup).toContain('Remove <b data-part="remove">Mark</b> 0');
});
