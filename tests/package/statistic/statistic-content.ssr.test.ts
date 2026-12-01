import { Statistic, type RenderEmptyContent, type StatisticContent } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it, vi } from 'vitest';
import Fixture from '../../browser/fixtures/StatisticContentFixtures.svelte';

it('renders nested Statistic content through the installed public API', () => {
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<StatisticContent>();

  const { body } = render(Fixture, { props: { id: 'formatter-ltr' } });

  expect(body).toMatch(/<button[^>]*data-title-button[^>]*>Details 0<\/button>/);
  expect(body).toMatch(/<b data-formatted-mark[^>]*>A<\/b>/);
  expect(body).toContain('<i>ms</i>');
  expect(body).toContain('data-value-owner');
});

it('keeps the semantic slots for true and empty arrays without rendering their values', () => {
  const { body } = render(Statistic, { props: { title: true, prefix: [], formatter: () => true } });

  expect(body).toContain('ant-statistic-title');
  expect(body).toContain('ant-statistic-content-prefix');
  expect(body).toContain('ant-statistic-content-value');
  expect(body).not.toContain('>true<');
});

it('renders the authored title while loading without invoking the hidden formatter', () => {
  const formatter = vi.fn(() => ['Should stay hidden', 0]);
  const { body } = render(Statistic, { props: { title: ['Latency ', 0], loading: true, formatter } });

  expect(body).toContain('Latency ');
  expect(body).toContain('ant-statistic-skeleton');
  expect(formatter).not.toHaveBeenCalled();
});
