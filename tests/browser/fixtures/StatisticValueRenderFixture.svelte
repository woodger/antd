<script lang="ts">
  import {
    ConfigProvider, Statistic, type StatisticValue, type StatisticValueRenderer
  } from '@woodger/antd';
  import {
    statisticValueInputs, statisticValueModes, statisticValuePrefixes, type StatisticValueMode
  } from '../statistic/statistic-value-render-driver';

  let mode = $state<StatisticValueMode>('origin');
  let step = $state(0);
  let loading = $state(false);
  let value = $derived(statisticValueInputs[step]);
  let prefixCls = $derived(statisticValuePrefixes[step < 2 ? 0 : 1]);
  let report = $state<HTMLOutputElement>();
  const trace: unknown[] = [];
  const theme = { token: { motion: false } };
  const classNames = { root: 'runtime-statistic', value: 'authored-value', content: 'rendered-content' };
  const styles = { value: { outlineOffset: 2 } };
  const valueRender: StatisticValueRenderer = {
    /** Выбирает исходный DOM-фрагмент или переопределяет только свойства его числа. */
    render(origin, props) {
      const offset = typeof props.style === 'object' && props.style?.outlineOffset;
      trace.push(['render', props.value, props.precision, props.decimalSeparator,
        props.groupSeparator, props.prefixCls, props.class, offset]);

      if (mode === 'zero') return 0;
      if (mode === 'null') return null;
      if (mode === 'empty') return [];
      if (mode === 'double') return [origin, [0, origin]];
      if (mode === 'clone') {
        return [badge, [origin, {
          valueNode: {
            value: '12000.039', formatter: undefined, precision: 2,
            decimalSeparator: ':', groupSeparator: '_', prefixCls: 'copy-number',
            class: 'authored-copy', style: { outlineOffset: 4 }
          }
        }, false, 0]];
      }

      return origin;
    }
  };

  function formatter(input: StatisticValue) {
    trace.push(['format', input]);
    return `N(${input})`;
  }

  function readTrace() {
    if (report) {
      report.textContent = JSON.stringify(trace.splice(0));
    }
  }
</script>

{#snippet title()}<input data-title-editor aria-label="Metric label" value="Initial metric" />{/snippet}
{#snippet badge()}<em data-renderer-mark>Copy</em>{/snippet}

<section id="statistic-value-render" data-sample-prefix={prefixCls}>
  <label for="statistic-value-mode">Value renderer</label>
  <select id="statistic-value-mode" bind:value={mode}>
    {#each statisticValueModes as choice}<option value={choice}>{choice}</option>{/each}
  </select>
  <button type="button" onclick={() => { step = Math.min(step + 1, 2); }}>Change metric</button>
  <button type="button" onclick={() => { loading = !loading; }}>Toggle loading</button>
  <button type="button" onclick={readTrace}>Read render trace</button>
  <output bind:this={report}></output>
  <ConfigProvider {theme} direction="rtl">
    <Statistic
      {value} {title} {formatter} {valueRender} {loading} {classNames} {styles} {prefixCls}
      prefix="[" suffix="]" precision={3} decimalSeparator="," groupSeparator=" "
    />
  </ConfigProvider>
</section>
