<script lang="ts">
  import { untrack } from 'svelte';
  import { ConfigProvider, Rate, Tooltip } from '@woodger/antd';
  import type { ConfigTooltipUniqueMode } from '../config-provider/tooltip-unique-driver';

  let { mode, initialUnique = false }: {
    mode: ConfigTooltipUniqueMode;
    initialUnique?: boolean;
  } = $props();

  let enabled = $state(untrack(() => initialUnique));
  let revised = $state(false);
  let target = $state('outer');
  const theme = { token: { motion: false } };
  const timing = { mouseEnterDelay: 0, mouseLeaveDelay: 0 };
  const scopes = ['outer', 'inherited', 'replaced', 'rate', 'parallel'];
  const popupClass = 'config-unique-popup';

  /** Offers a different portal for standalone tooltips. */
  function requestContainer(trigger: HTMLElement) {
    const document = trigger.ownerDocument;
    return document.getElementById('config-unique-host') ?? document.body;
  }
</script>

{#snippet tip(name: string, open: boolean, unique?: boolean)}
  <Tooltip title={name} {open} {...unique === undefined ? {} : { unique }}
    id={`config-tip-${name}`} rootClassName={popupClass} getPopupContainer={requestContainer}>
    <button type="button" id={`config-trigger-${name}`}>{name}</button>
  </Tooltip>
{/snippet}

<main data-config-unique-mode={mode} data-config-unique-enabled={enabled}>
  <div id="config-unique-host"></div>
  {#if mode === 'scopes'}
    {#each scopes as name (name)}
      <button type="button" data-config-unique-target={name} onclick={() => { target = name; }}>
        Show {name}
      </button>
    {/each}
    <ConfigProvider {theme} tooltip={{ ...timing, unique: true }}>
      {@render tip('outer', target === 'outer' || target === 'parallel')}
      <ConfigProvider>{@render tip('inherited', target === 'inherited')}</ConfigProvider>
      <ConfigProvider tooltip={{ ...timing, unique: false }}>
        {@render tip('replaced', target === 'replaced')}
      </ConfigProvider>
      <Rate count={1} tooltips={[{
        title: 'rate', open: target === 'rate', id: 'config-tip-rate',
        rootClassName: popupClass, getPopupContainer: requestContainer
      }]} />
      <ConfigProvider tooltip={{ ...timing, unique: true }}>
        {@render tip('inner', target === 'parallel')}
      </ConfigProvider>
      {@render tip('standalone', target === 'parallel', false)}
    </ConfigProvider>
  {:else}
    <button type="button" data-config-unique-toggle onclick={() => { enabled = !enabled; }}>
      Toggle shared tooltips
    </button>
    <button type="button" data-config-unique-revise onclick={() => { revised = true; }}>
      Update tooltip settings
    </button>
    <ConfigProvider {theme} tooltip={{
      ...timing, unique: enabled, class: revised ? 'config-tip-revised' : undefined
    }}>
      <input id="config-unique-draft" aria-label="Draft" value="initial" />
      {@render tip('toggle', true)}
    </ConfigProvider>
  {/if}
</main>
