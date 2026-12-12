<script lang="ts">
  import {
    Cascader, ConfigProvider, CascaderPanel, type CascaderOmittedTag, type CascaderPanelProps,
    type CascaderPath, type CascaderProps, type RenderEmptyContent
  } from '@woodger/antd';
  import {
    cascaderProducerFields, cascaderProducerOptions, cascaderProducerPhases,
    type CascaderProducerMode, type ProducerPlace
  } from '../cascader/cascader-producers-driver';

  let { mode, initialOpen = false }: { mode: CascaderProducerMode; initialOpen?: boolean; } = $props();
  const options = cascaderProducerOptions();
  const owners = new Set(options.flatMap(option => [option, ...(option.branches ?? [])]));
  const theme = { token: { motion: false } };
  const single: CascaderPath = [0, 'east'];
  const multiple: readonly CascaderPath[] = [[0, 'east'], ['missing'], ['solo']];
  let step = $state(0);
  let events = $state.raw<unknown[][]>([]);
  const phase = $derived(cascaderProducerPhases[step]);
  const optionRender = $derived(createOptionRenderer(phase));
  const displayRender = $derived(createDisplayRenderer(phase));
  const common = $derived({
    options, fieldNames: cascaderProducerFields, class: 'producer-control', optionRender
  });
  const selector = $derived({
    'aria-label': 'Producer destination', style: { width: 360 }, showSearch: true, displayRender,
    defaultOpen: initialOpen
  });

  /** Checks each resolved option against the fixture's authored reference. */
  function ownership(nodes: (ProducerPlace | undefined)[] | undefined) {
    return nodes?.every(node => node === undefined || owners.has(node)) ?? false;
  }

  /** Produces the same visible and empty values as the reference case. */
  function result(phase: string, rich: RenderEmptyContent, text: string): RenderEmptyContent {
    if (phase === 'rich') return rich;
    if (phase === 'zero') return 0;
    if (phase === 'false') return false;
    if (phase === 'null') return null;
    if (phase === 'array') return [];
    if (phase === 'text') return text;
    return undefined;
  }

  /** Carries through the row's existing highlight markup and raw option metadata. */
  function createOptionRenderer(phase: string): CascaderPanelProps<ProducerPlace, false, 'code'>['optionRender'] {
    if (phase === 'default') {
      return undefined;
    }

    return {
      // The origin snippet renders the search label without changing the original option.
      render(option, { originNode }) {
        const rich = [rowGlyph, [' ', originNode, ':', option.rank, ':', option.code, ':', 0]];
        return result(phase, rich, 'Row ' + option.rank);
      }
    };
  }

  /** Builds the selected label from the entire path, even for hidden tags. */
  function createDisplayRenderer(phase: string): CascaderProps<ProducerPlace, false, 'code'>['displayRender'] {
    if (phase === 'default') {
      return undefined;
    }

    return {
      // Record which parts of the selected path retain their authored option references.
      render(labels, options) {
        const rich = [selectionGlyph, [' ', labels.join('/'), ':', String(ownership(options)), ':', 0]];
        return result(phase, rich, 'Chosen ' + labels.join(' / '));
      }
    };
  }

  /** Records the value and exact kind of any label passed to the overflow summary. */
  function summarize(items: CascaderOmittedTag<ProducerPlace>[]) {
    const data = items.map(({ label, value }) => {
      const kind = Array.isArray(label) ? 'array' : label === null ? 'null' : typeof label;
      return [value, kind, typeof label === 'string' || typeof label === 'number' ? label : null];
    });
    return JSON.stringify(data);
  }

  /** Stores a selection made through the popup or the standalone panel. */
  function onChange(value: CascaderPath | undefined, nodes: (ProducerPlace | undefined)[] | undefined) {
    events = [...events, [value, ownership(nodes)]];
  }

  /** Exposes the paths after toggling a multiple option. */
  function onChangeMultiple(value: readonly CascaderPath[], nodes: (ProducerPlace | undefined)[][]) {
    events = [...events, [value, nodes.every(ownership)]];
  }
</script>

{#snippet rowGlyph()}<b data-produced-row>+</b>{/snippet}
{#snippet selectionGlyph()}<b data-produced-selection>*</b>{/snippet}
{#snippet rest(items: CascaderOmittedTag<ProducerPlace>[])}
  <small data-producer-summary>{summarize(items)}</small>
{/snippet}

<section style:padding="90px" data-cascader-producer-phase={phase}>
  <button type="button" onclick={() => { step += 1; }}>Advance Cascader renderer</button>
  <ConfigProvider {theme}>
    {#if mode === 'panel'}
      <CascaderPanel {...common} {onChange} />
    {:else if mode === 'multiple'}
      <Cascader {...common} {...selector} multiple defaultValue={multiple}
        maxTagCount={1} maxTagTextLength={5} maxTagPlaceholder={rest} onChange={onChangeMultiple} />
    {:else}
      <Cascader {...common} {...selector} defaultValue={single} {onChange} />
    {/if}
  </ConfigProvider>
  <output id="cascader-producer-events" hidden>{JSON.stringify(events)}</output>
</section>
