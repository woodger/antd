<script lang="ts">
  import {
    ConfigProvider, Form, FormItem, TreeSelect, enUS, type TreeSelectNode, type TreeSelectProps,
    type TreeSelectRootContext, type TreeSelectSuffixInfo, type TreeSelectValue
  } from '@woodger/antd';

  let { profile = new URLSearchParams(globalThis.location?.search).get('profile') ?? 'live', report = {} }:
    { profile?: string; report?: { info?: [string, unknown][]; }; } = $props();
  let stage = $state<'hide' | 'fallback' | ''>('');
  let infoOutput = $state.raw<[string, unknown][] | null>(null);
  let events = $state.raw<unknown[][]>([]);
  const theme = { token: { motion: false } };
  const treeData = [{ value: 'a', title: 'Alpha' }, { value: 'b', title: 'Beta' }];
  const custom = $derived(profile === 'custom-root');
  const disabled = $derived(profile === 'disabled-open');
  const settings = $derived<TreeSelectProps<TreeSelectValue, TreeSelectNode, HTMLButtonElement>>({
    class: 'suffix-producer-probe', style: 'width:320px', treeData,
    showSearch: profile === 'live' ? { filterTreeNode: false }
      : profile === 'initial-open' ? true : disabled ? false : undefined,
    defaultOpen: profile.endsWith('-open') || custom, disabled,
    multiple: profile === 'multiple-omitted',
    loading: profile === 'rich' ? true : disabled ? false : undefined,
    suffix: stage === 'fallback' ? null : { render: renderSuffix },
    suffixIcon: 'Fallback', classNames: { suffix: 'probe-suffix-class' },
    components: custom ? { root: customRoot } : undefined,
    onOpenChange: next => { events = [...events, ['open', next]]; }
  });

  /** Records argument presence independently of whether the renderer creates an affix. */
  function renderSuffix(info: TreeSelectSuffixInfo) {
    report.info = Object.entries(info).map(([name, value]) => [
      name, value === undefined ? 'undefined' : value
    ]);
    if (stage === 'hide') return undefined;
    switch (profile) {
      case 'undefined': return undefined;
      case 'null':
      case 'feedback': return null;
      case 'false': return false;
      case 'zero': return 0;
      case 'empty': return '';
      case 'true': return true;
      case 'empty-array': return [];
      case 'initial-open': return info.open ? 'Open suffix' : undefined;
      case 'rich': return ['before ', [false, 0, nestedGlyph], ' end'];
      case 'live': return info.open ? [openGlyph, info.searchValue] : closedGlyph;
      default: return 'State';
    }
  }

  /** Releases the producer without resetting the field or calling its callbacks. */
  function useFallback() {
    report.info = undefined;
    stage = 'fallback';
  }
</script>

{#snippet closedGlyph()}<i data-suffix-art="closed">Ready</i>{/snippet}
{#snippet openGlyph()}<button type="button" data-suffix-art="open" aria-label="Suffix action">Action:</button>{/snippet}
{#snippet nestedGlyph()}<i data-suffix-art="nested">Icon</i>{/snippet}
{#snippet customRoot(context: TreeSelectRootContext<HTMLButtonElement>)}
  <button {...context.attributes} type="button" data-suffix-custom {@attach context.register}>Custom root</button>
{/snippet}

<section id="tree-select-suffix-producer-fixture" style="margin:64px">
  <ConfigProvider {theme} locale={enUS}>
    {#if profile === 'feedback'}
      <Form><FormItem validateStatus="error" hasFeedback><TreeSelect {...settings} /></FormItem></Form>
    {:else}<TreeSelect {...settings} />{/if}
  </ConfigProvider>
  <button type="button" onclick={() => { stage = 'hide'; }}>Hide suffix</button>
  <button type="button" onclick={() => { stage = ''; }}>Restore suffix</button>
  <button type="button" onclick={useFallback}>Use fallback</button>
  <button type="button" onclick={() => { infoOutput = report.info ?? null; }}>Read suffix info</button>
  <button type="button">Outside</button>
  <output data-suffix-info>{JSON.stringify(infoOutput)}</output>
  <output data-suffix-events>{JSON.stringify(events)}</output>
</section>
