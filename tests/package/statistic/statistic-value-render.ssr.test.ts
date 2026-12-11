import {
  Statistic, type StatisticProps, type StatisticValueRenderResult, type StatisticValueRenderer
} from '@woodger/antd';
import { createRawSnippet, type Snippet } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it, vi } from 'vitest';
import {
  readStatisticValueMarkup, statisticContentWithNativeSpacing, statisticValueInputs,
  statisticValuePrefixes
} from '../../browser/statistic/statistic-value-render-driver';
import reference from '../../reference/ant-design-statistic-value-render-reference.json';

expectTypeOf<StatisticProps['valueRender']>()
  .toEqualTypeOf<Snippet<[Snippet]> | StatisticValueRenderer | undefined>();

const mark = createRawSnippet(() => ({ render: () => '<em data-renderer-mark>Copy</em>' }));

/** Готовит тот же публичный вариант значения, что использован при записи React. */
function selectValue(mode: string, origin: Snippet): StatisticValueRenderResult {
  if (mode === 'zero') return 0;
  if (mode === 'null') return null;
  if (mode === 'false') return false;
  if (mode === 'empty-text') return '';
  if (mode === 'empty') return [];
  if (mode === 'double') return [origin, [0, origin]];
  if (mode === 'clone') {
    return [mark, [origin, {
      valueNode: {
        value: '12000.039', formatter: undefined, precision: 2,
        decimalSeparator: ':', groupSeparator: '_', prefixCls: 'copy-number',
        class: 'authored-copy', style: { outlineOffset: 4 }
      }
    }, false, 0]];
  }

  return origin;
}

it.each(reference.ssr)('matches React valueRender $mode with loading=$loading', sample => {
  const trace: unknown[] = [];
  const title = createRawSnippet(() => ({
    render() {
      trace.push(['title']);
      return '<span>Metric</span>';
    }
  }));

  const { body } = render(Statistic, { props: {
    title,
    loading: sample.loading,
    value: statisticValueInputs[0],
    prefixCls: statisticValuePrefixes[0],
    precision: 3,
    decimalSeparator: ',',
    groupSeparator: ' ',
    prefix: '[',
    suffix: ']',
    classNames: { content: 'rendered-content', value: 'authored-value' },
    styles: { value: { outlineOffset: 2 } },
    formatter(input) {
      trace.push(['format', input]);
      return `N(${input})`;
    },
    valueRender: { render(origin, props) {
      const offset = typeof props.style === 'object' && props.style?.outlineOffset;
      trace.push(['render', props.value, props.precision, props.decimalSeparator,
        props.groupSeparator, props.prefixCls, props.class, offset]);
      return selectValue(sample.mode, origin);
    } }
  } });

  expect(trace).toEqual(sample.trace);
  expect(readStatisticValueMarkup(body)).toEqual({
    ...sample.view, content: statisticContentWithNativeSpacing(sample.view.content)
  });
});

it('keeps the original inline spacing between the native value and its units', () => {
  const { body } = render(Statistic, { props: {
    value: 42, prefix: '[', suffix: ']', classNames: { content: 'rendered-content' }
  } });

  expect(readStatisticValueMarkup(body).content).toBe('[ 42 ]');
});

it('keeps the authored value snippet lazy while displaying the loading Skeleton', () => {
  const formatter = vi.fn(() => 'Hidden');
  const valueRender = vi.fn(createRawSnippet<[Snippet]>(() => ({
    render: () => '<em data-hidden-value>Hidden snippet</em>'
  })));

  const { body } = render(Statistic, { props: { loading: true, formatter, valueRender } });

  expect(body).toContain('ant-statistic-skeleton');
  expect(body).not.toContain('data-hidden-value');
  expect(valueRender).not.toHaveBeenCalled();
  expect(formatter).not.toHaveBeenCalled();
});
