<script module lang="ts">
  export interface CascaderAffixProfile {
    id: string;
    label: string;
    variant: string;
    mode?: string;
    phase?: string;
  }
</script>

<script lang="ts">
  import { createRawSnippet, untrack } from 'svelte';
  import {
    Cascader, ConfigProvider, Form, enUS, ruRU, FormItem, type CascaderProps, type SelectSuffixInfo
  } from '@woodger/antd';

  let { profile, localized = false }: { profile: CascaderAffixProfile; localized?: boolean; } = $props();
  let phase = $state(untrack(() => profile.phase));
  let variant = $state(untrack(() => profile.variant));
  let label = $state(untrack(() => profile.label));
  let events = $state<unknown[][]>([]);
  const theme = { token: { motion: false } };
  const options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }];
  const path = ['a'];
  const paths = [path];
  const feedbackIcons = () => ({ error: invalid });
  const canSearch = $derived(profile.mode !== 'readonly' && profile.mode !== 'root-inert');
  const search = $derived(canSearch && {
    onSearch: (query: string) => events.push(['search', query]),
    ...(profile.mode === 'controlled' ? { searchValue: 'Be', autoClearSearchValue: false } : {})
  });
  const components = $derived(profile.mode === 'custom-input' ? { input: 'textarea' }
    : profile.mode === 'root-inert' ? { root: 'button' } : undefined);
  const suffix = $derived(suffixValue(variant));
  const allowClear = $derived(clearValue(label));
  const shared = $derived({
    id: 'affix-editor',
    class: 'affix-probe',
    options,
    suffixIcon: 'Builtin',
    styles: { suffix: { '--affix-slot': 'applied' } },
    classNames: { suffix: 'affix-slot' },
    ...(variant === 'default' ? {} : { suffix }),
    showSearch: search,
    ...(profile.mode === 'controlled' ? { open: phase === 'loaded' } : {}),
    ...(profile.mode === 'initial-open' ? { defaultOpen: true } : {}),
    components,
    loading: phase === 'loaded' ? true : phase === 'idle' ? false : undefined,
    disabled: phase === 'disabled',
    allowClear,
    onClear: () => events.push(['clear']),
    onChange: onPathChange,
    onOpenChange: (next: boolean) => events.push(['open', next])
  });

  /** Projects the public callback data into one stable element for browser and SSR checks. */
  function suffixStatus(info: SelectSuffixInfo) {
    const { searchValue, open, focused, showSearch, loading } = info;
    const values = [searchValue, open, focused, showSearch, loading ?? null,
      Object.hasOwn(info, 'loading')];
    const encoded = encodeURIComponent(JSON.stringify(values));

    return createRawSnippet(() => ({
      render: () => '<strong data-affix-info="' + encoded + '">Status</strong>'
    }));
  }

  /** Allows each profile to cover a distinct absence, result, or content shape. */
  function suffixValue(selection: string): CascaderProps['suffix'] {
    switch (selection) {
      case 'default': return undefined;
      case 'null': return null;
      case 'false': return false;
      case 'zero': return 0;
      case 'empty': return '';
      case 'array': return ['Map', [0, pin]];
      case 'render-null': return () => null;
      case 'render-undefined': return () => undefined;
      case 'render-true': return () => true;
      case 'interactive': return () => suggestedPath;
      case 'transient': return ({ open }) => open ? null : suggestedPath;
      default: return suffixStatus;
    }
  }

  /** Keeps the accessible name independent of the clear glyph. */
  function clearValue(selection: string): CascaderProps['allowClear'] {
    if (selection === 'off') return false;
    if (selection === 'boolean') return true;
    if (selection === 'omitted') return { clearIcon: 'Erase' };

    const text = selection === 'null' ? null : selection === 'empty' ? '' : 'Erase location';
    return { label: text, clearIcon: 'Erase' };
  }

  /** Records whether the cleared value and option list use the scalar or nested contract. */
  function onPathChange(
    value: readonly unknown[] | undefined, selected: readonly unknown[] | undefined
  ) {
    events.push(['change', value ?? null, selected?.length ?? null]);
  }
</script>

{#snippet pin()}<em data-affix-part>Pin</em>{/snippet}
{#snippet invalid()}<i data-affix-feedback>Invalid</i>{/snippet}
{#snippet suggestedPath()}
  <button type="button" onclick={() => events.push(['suffix-click'])}>Use suggested path</button>
{/snippet}
{#snippet field()}
  {#if profile.mode === 'multiple'}
    <Cascader {...shared} multiple defaultValue={paths} />
  {:else}
    <Cascader {...shared} defaultValue={profile.mode === 'search-only' ? undefined : path} />
  {/if}
{/snippet}

<ConfigProvider {theme} locale={localized ? ruRU : enUS} cascader={{ clearIcon: 'Provider clear' }}>
  {#if profile.mode === 'feedback'}
    <Form><FormItem validateStatus="error" hasFeedback={{ icons: feedbackIcons }}>
      {@render field()}
    </FormItem></Form>
  {:else}
    {@render field()}
  {/if}
  <button id="affix-load" type="button" onclick={() => { phase = 'loaded'; }}>Load</button>
  <button id="affix-fallback" type="button" onclick={() => { variant = 'null'; label = 'empty'; }}>
    Use fallback
  </button>
  <button id="affix-outside" type="button">Outside</button>
  <output id="affix-events">{JSON.stringify(events)}</output>
</ConfigProvider>
