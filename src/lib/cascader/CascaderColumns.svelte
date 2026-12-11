<script lang="ts" generics="OptionType extends CascaderOptionData = CascaderOption">
  import { tick } from 'svelte';
  import type { Snippet } from 'svelte';
  import type {
    CascaderContent,
    CascaderFieldNames,
    CascaderInternalPath,
    CascaderOption,
    CascaderOptionData,
    CascaderProps
  } from './cascader.types';
  import { cascaderHighlight, cascaderPathKey, type CascaderRow } from './cascader.engine';
  import Icon from '../icon/Icon.svelte';
  import RenderContent from '../RenderContent.svelte';

  let {
    prefixCls,
    columns,
    active,
    search,
    searchCursor,
    searchRender,
    fields,
    checked,
    half,
    loading,
    multiple,
    disabled,
    hover,
    expandIcon,
    loadingIcon,
    rtl,
    optionRender,
    optionId,
    id,
    nativeElement: host = $bindable(),
    label,
    classes,
    styles,
    panel,
    empty,
    onActivate,
    onRowClick,
    onClose,
    onKeyDown,
    onKeyUp,
    onScroll
  }: {
    prefixCls: string;
    columns: CascaderRow<OptionType>[][];
    active: CascaderInternalPath;
    search: string;
    searchCursor: string | null;
    searchRender?: Snippet<[string, OptionType[], string, Required<CascaderFieldNames>]>;
    fields: Required<CascaderFieldNames>;
    checked: readonly string[];
    half: readonly string[];
    loading: readonly string[];
    multiple: boolean;
    disabled: boolean;
    hover: boolean;
    expandIcon?: CascaderContent;
    loadingIcon?: CascaderContent;
    rtl: boolean;
    optionRender?: CascaderProps<OptionType>['optionRender'];
    optionId: (row: CascaderRow<OptionType>) => string;
    id: string;
    nativeElement?: HTMLDivElement;
    label: string;
    classes: { list?: string; listItem?: string; };
    styles: { list?: string; listItem?: string; };
    panel: boolean;
    empty: Snippet;
    onActivate: (row: CascaderRow<OptionType>, hover: boolean) => void;
    onRowClick: (row: CascaderRow<OptionType>, checkbox: boolean) => void;
    onClose?: () => void;
    onKeyDown: (event: KeyboardEvent) => void;
    onKeyUp: (event: KeyboardEvent) => void;
    onScroll?: CascaderProps['onPopupScroll'];
  } = $props();
  $effect(() => {
    void active;
    void searchCursor;
    const root = host;
    let disposed = false;
    void tick().then(() => {
      if (disposed || !root) {
        return;
      }
      const items = [...root.querySelectorAll<HTMLElement>('[data-cascader-active="true"]')];
      if (panel && root.contains(root.ownerDocument.activeElement))
        items.at(-1)?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
      for (const item of items) {
        const menu = item.parentElement!;
        const top = item.offsetTop - menu.offsetTop;
        if (top < menu.scrollTop) {
          menu.scrollTop = top;
        }
        else if (top + item.offsetHeight > menu.scrollTop + menu.clientHeight)
          menu.scrollTop = top + item.offsetHeight - menu.clientHeight;
      }
    });
    return () => { disposed = true; };
  });

  function optionAttributes(option: OptionType, prefix: 'aria-' | 'data-') {
    return Object.fromEntries(Object.entries(option).filter(
      ([key]) => key.startsWith(prefix)
    ));
  }
</script>

<style>
  [data-ant-cascader-menu] { position: relative; }
  .cascader-option {
    display:flex;
    align-items:center;
    width:100%;
    min-width:0;
    padding:0;
    border:0;
    background:transparent;
    color:inherit;
    font:inherit;
    line-height:inherit;
    text-align:start;
    cursor:inherit;
  }
  .cascader-option:focus-visible {
    outline:2px solid var(--ant-color-primary);
    outline-offset:2px;
  }
  [data-ant-cascader-checkbox] { flex:none; }
  .cascader-option [data-ant-cascader-content] {
    padding:0;
    text-align:start;
  }
  [data-ant-cascader-expand-icon],[data-ant-cascader-loading-icon] {
    display:flex;
    flex:none;
  }
</style>

{#snippet searchSegment(label: CascaderContent | undefined)}
  {#if typeof label === 'string' || typeof label === 'number'}
    {#each cascaderHighlight(label, search) as part}{#if part.match}<span
      class={`${prefixCls}-menu-item-keyword`}>{part.text}</span>{:else}{part.text}{/if}{/each}
  {:else}<RenderContent value={label} />{/if}
{/snippet}
{#snippet rowLabel(row: CascaderRow<OptionType>)}
  {#if 'searchLabel' in row}
    <RenderContent value={row.searchLabel} />
  {:else if search && searchRender}
    {@render searchRender(search, row.options, prefixCls, fields)}
  {:else if search}
    {#each row.options as option, index}{#if index > 0}{' / '}{/if}{@render
      searchSegment(option[fields.label] as CascaderContent | undefined)}{/each}
  {:else}<RenderContent value={row.option[fields.label] as CascaderContent | undefined} />{/if}
{/snippet}

<div bind:this={host} id={id} class={[`${prefixCls}-menus`, !columns.length && `${prefixCls}-menu-empty`]}>
  {#each columns as rows, column}
    {@const activeKey = search ? searchCursor : cascaderPathKey(active.slice(0, column + 1))}
    <ul role="menu" aria-label={label} tabindex={panel && column === 0 ? 0 : -1}
      data-ant-cascader-menu class={[`${prefixCls}-menu`, classes.list]} style={styles.list}
      onkeydown={onKeyDown} onkeyup={onKeyUp} onscroll={onScroll}>
      {#each rows as row (row.key)}
        {@const blocked = disabled || row.disabled}
        {@const selected = checked.includes(row.key)}
        {@const indeterminate = half.includes(row.key)}
        {@const pending = loading.includes(row.key)}
        {@const current = activeKey === null
          ? row.option[fields.value] === active[0] : row.key === activeKey}
        {@const hasLabelTitle = !search || typeof optionRender !== 'object'}
        {@const originalLabel = hasLabelTitle ? row.option[fields.label] : undefined}
        {@const titleContent = 'searchLabel' in row ? row.searchLabel : originalLabel}
        {@const title = typeof row.option.title === 'string' ? row.option.title
          : typeof titleContent === 'string' ? titleContent : undefined}
        <li {...optionAttributes(row.option, 'data-')} role="presentation" class={[
          `${prefixCls}-menu-item`,
          !row.leaf && `${prefixCls}-menu-item-expand`,
          current && `${prefixCls}-menu-item-active`,
          blocked && `${prefixCls}-menu-item-disabled`,
          pending && `${prefixCls}-menu-item-loading`,
          classes.listItem
        ]} style={styles.listItem}
          data-cascader-active={current} data-path-key={row.pathValue}
          onmouseenter={() => {
            if (hover && !blocked) onActivate(row, true);
          }}
          ondblclick={onClose}
          onmousedown={event => {
            if (!panel) event.preventDefault();
          }}
          onclick={event => {
            if (event.target !== event.currentTarget) return;
            const button = event.currentTarget.querySelector('button');
            if (panel) button?.focus();
            button?.click();
          }}>
          <!-- Let the popup row preserve editor focus when the pointer is over a disabled button. -->
          <button {...optionAttributes(row.option, 'aria-')} type="button" role="menuitemcheckbox"
            id={optionId(row)} class="cascader-option" {title}
            style={!panel && blocked ? 'pointer-events:none' : undefined}
            disabled={blocked} tabindex="-1" aria-checked={selected}
            aria-disabled={blocked || undefined} aria-busy={pending || undefined}
            onclick={event => {
              if (blocked) return;
              const target = event.target;
              const checkbox = target instanceof Element
                && target.closest('[data-ant-cascader-checkbox]') !== null;
              onRowClick(row, checkbox);
            }}>
            {#if multiple}
              <span data-ant-cascader-checkbox class={[
                `${prefixCls}-checkbox`,
                selected && `${prefixCls}-checkbox-checked`,
                indeterminate && `${prefixCls}-checkbox-indeterminate`,
                (blocked || row.option.disableCheckbox) && `${prefixCls}-checkbox-disabled`
              ]} aria-hidden="true"><span class={`${prefixCls}-checkbox-inner`}></span></span>
            {/if}
            <span data-ant-cascader-content class={`${prefixCls}-menu-item-content`}>
              {#snippet originNode()}{@render rowLabel(row)}{/snippet}
              {#if optionRender}
                {@const info = { path: row.options, searchValue: search, originNode }}
                {#if typeof optionRender === 'function'}{@render optionRender(row.option, info)}
                {:else}<RenderContent value={optionRender.render(row.option, info)} />{/if}
              {:else}{@render originNode()}{/if}
            </span>
            {#if pending && loadingIcon !== false}
              <span data-ant-cascader-loading-icon class={`${prefixCls}-menu-item-loading-icon`} aria-hidden="true">
                {#if loadingIcon == null}<Icon name="loading" iconName="loading" />
                {:else}<RenderContent value={loadingIcon} />{/if}
              </span>
            {:else if !pending && !row.leaf && expandIcon !== false}
              <span data-ant-cascader-expand-icon class={`${prefixCls}-menu-item-expand-icon`} aria-hidden="true">
                {#if expandIcon == null}
                  {@const glyph = rtl ? 'left' : 'right'}
                  <Icon name={glyph} iconName={glyph} />
                {:else}<RenderContent value={expandIcon} />{/if}
              </span>
            {/if}
          </button>
        </li>
      {/each}
    </ul>
  {:else}
    {#if panel}{@render empty()}
    {:else}<ul role="menu" aria-label={label} data-ant-cascader-menu class={[`${prefixCls}-menu`, classes.list]}
      style={styles.list} onscroll={onScroll}>
      <li role="presentation" class={[
        `${prefixCls}-menu-item ${prefixCls}-menu-item-disabled`, classes.listItem
      ]} style={styles.listItem} ondblclick={onClose}>
        <span role="menuitemcheckbox" aria-checked="false" aria-disabled="true">{@render empty()}</span>
      </li>
    </ul>{/if}
  {/each}
</div>
