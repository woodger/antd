<script lang="ts">
  import type { Snippet } from 'svelte';
  import RenderContent from '../RenderContent.svelte';
  import PaginationIcon from './PaginationIcon.svelte';
  import PaginationJumpIcon from './PaginationJumpIcon.svelte';
  import type {
    PaginationContent,
    PaginationItemInfo,
    PaginationItemType,
    PaginationProps
  } from './pagination.types';

  let {
    page,
    type,
    disabled,
    active = false,
    label,
    title,
    prefix,
    rtl,
    icon,
    itemRender,
    frame,
    onClick
  }: {
    page: number;
    type: PaginationItemType;
    disabled: boolean;
    active?: boolean;
    label: string;
    title?: string;
    prefix: string;
    rtl: boolean;
    icon?: PaginationContent;
    itemRender?: PaginationProps['itemRender'];
    frame?: Snippet<[body: Snippet]>;
    onClick: (event: MouseEvent) => void;
  } = $props();
  let info: PaginationItemInfo = $derived({ disabled, active, label, title, onClick: handleClick });
  const producer = $derived(typeof itemRender === 'object' ? itemRender : undefined);
  const produced = $derived(producer?.render(page, type, originalElement, info));
  const direction = $derived((type === 'prev' || type === 'jump-prev') !== rtl ? 'left' : 'right');

  function handleClick(event: MouseEvent) {
    if (disabled) {
      event.preventDefault();
      return;
    }

    onClick(event);
  }
</script>

<style>
  button {
    font: inherit;
    color: inherit;
    cursor: inherit;
  }
  .page-button {
    display: block;
    width: 100%;
    height: 100%;
    padding: 0 6px;
    border: 0;
    border-radius: inherit;
    background: transparent;
  }
  .jump-button {
    width: 100%;
    height: 100%;
    padding: 0;
    border: 0;
    background: transparent;
  }
  button:focus-visible {
    outline: var(--ant-line-width-focus) solid var(--ant-color-primary-border);
    outline-offset: 1px;
  }
</style>

{#snippet originalElement()}
  <button data-ant-pagination-link={type !== 'page' || undefined} type="button" {disabled} {title} aria-label={label}
    aria-current={active ? 'page' : undefined} onclick={handleClick}
    class={type === 'page' ? 'page-button' : type.startsWith('jump-')
      ? `${prefix}-item-link jump-button` : `${prefix}-item-link`}>
    {#if icon !== undefined}
      {#if typeof icon === 'function'}{@render icon()}
      {:else if Array.isArray(icon)}<RenderContent value={icon} />
      {:else if typeof icon !== 'boolean' && icon}{icon}{/if}
    {:else if type === 'page'}{page}
    {:else if type.startsWith('jump-')}
      <PaginationJumpIcon {direction} {prefix} />
    {:else}
      <PaginationIcon name={direction} />
    {/if}
  </button>
{/snippet}

{#snippet controlContent()}
  {#if typeof itemRender === 'function'}{@render itemRender(page, type, originalElement, info)}
  {:else if producer}<RenderContent value={produced} />
  {:else}{@render originalElement()}{/if}
{/snippet}

<!-- The value-producing form controls the whole item, including its list wrapper. -->
{#if !producer || produced}
  {#if frame}{@render frame(controlContent)}
  {:else}{@render controlContent()}{/if}
{/if}
