import {
  Space, SpaceCompact, type SpaceCompactProps, type SpaceContent, type SpaceProps
} from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/SpaceContentFixtures.svelte';

it('renders nested Space siblings, authored separators and one group per explicit key', () => {
  expectTypeOf<SpaceProps['children']>().toEqualTypeOf<SpaceContent>();
  expectTypeOf<SpaceCompactProps['items']>().toEqualTypeOf<SpaceProps['items']>();

  const { body } = render(Fixture, { props: { direction: 'rtl' } });
  const markup = body.replace(/<!--.*?-->/g, '');

  expect(markup.match(/class="ant-space-item"/g)).toHaveLength(5);
  expect(markup.match(/ant-space-item-separator/g)).toHaveLength(2);
  expect(markup).toContain('<strong>First</strong>');
  expect(markup).toContain(' <i>→</i>0</span>');
  expect(markup).toContain('<b>Part</b> group 0</div>');
  expect(markup).toContain('Add <b>part</b>0');
  expect(markup).toContain('ant-input-compact-first-item');
  expect(markup).toContain('ant-btn-compact-last-item');
  expect(markup).not.toContain('Ignored');
});

it('gives an explicitly empty item list precedence over authored children', () => {
  const children = [['Fallback ', 0]] as const;

  const space = render(Space, { props: { items: [[], []], children } });
  const compact = render(SpaceCompact, { props: { items: [], children } });

  expect(space.body).not.toContain('ant-space');
  expect(compact.body).not.toContain('ant-space-compact');
  expect(space.body).not.toContain('Fallback');
  expect(compact.body).not.toContain('Fallback');
});

it('flattens Compact children while retaining numeric text', () => {
  const { body } = render(SpaceCompact, { props: { children: [null, [false, 0], 'Text'] } });

  expect(body.replace(/<!--.*?-->/g, '')).toMatch(/0Text\s*<\/div>/);
});
