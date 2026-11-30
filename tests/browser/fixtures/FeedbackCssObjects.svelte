<script lang="ts">
  import { ConfigProvider, Empty, Result, Spin, type SpinIndicatorInfo } from '@woodger/antd';
  import reference from './ant-design-feedback-css-object-reference.json';

  let { mode }: { mode: keyof typeof reference.frames; } = $props();
  let phase = $state(0);
  const { profiles, phases } = reference.settings;
  let style = $derived(phases[phase]);
</script>

{#snippet editor()}
  <input id="probe-editor" aria-label="Draft" value="Seed" />
{/snippet}

{#snippet inside()}
  <input id="probe-inside" aria-label="Inside" value="Seed" />
{/snippet}

{#snippet indicator(info: SpinIndicatorInfo)}
  <span data-probe-custom style={info.style}>Custom icon</span>
{/snippet}

<button type="button" id="probe-update" onclick={() => phase += 1}>Update styles</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider
  empty={{ ...profiles.empty.provider, styles: () => profiles.empty.provider.styles }}
  result={{ ...profiles.result.provider, styles: () => profiles.result.provider.styles }}
  spin={{ ...profiles.spin.provider, styles: () => profiles.spin.provider.styles }}>
  {#if mode === 'empty'}
    <Empty {style} classNames={profiles.empty.classNames} styles={() => profiles.empty.styles}
      description="No results" children={editor} />
  {:else if mode === 'result'}
    <Result {style} classNames={profiles.result.classNames} styles={() => profiles.result.styles}
      title="Complete" subTitle="Summary" extra="Actions" children={editor} />
  {:else}
    <Spin {style} classNames={profiles.spin.classNames} styles={() => profiles.spin.styles}
      description="Working" indicator={mode === 'spin-nested' ? indicator : undefined}
      children={mode === 'spin-nested' ? inside : undefined} />
    {@render editor()}
  {/if}
</ConfigProvider>
