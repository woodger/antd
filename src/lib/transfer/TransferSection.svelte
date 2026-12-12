<script lang="ts" generics="RecordType extends object">
  import { untrack } from 'svelte';
  import type { DropdownItem } from '../dropdown/dropdown.types';
  import type { InputChangeEvent } from '../input/input.types';
  import type {
    TransferListProps, TransferListBodyProps, TransferSearchOption, TransferSectionInput
  } from './transfer.types';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { transferSectionStyleText } from './transfer-style.engine';
  import { transferDisabled, transferKey, transferRender } from './transfer.engine';
  import { getPaginationState } from '../pagination/pagination.engine';
  import TransferCheckbox from './TransferCheckbox.svelte';
  import TransferIcon from './TransferIcon.svelte';
  import TransferPagination from './TransferPagination.svelte';
  import TransferSearch from './TransferSearch.svelte';
  import Dropdown from '../dropdown/Dropdown.svelte';
  import RenderContent from '../RenderContent.svelte';
  import type { RenderEmptyContent } from '../types';

  let { section }: { section: TransferSectionInput<RecordType>; } = $props();
  let renderList = $derived(section.renderList);
  let footer = $derived(section.footer);
  let sectionStyle = $derived(inlineStyleText(section.style, section.styles.section) || undefined);
  let styles = $derived(transferSectionStyleText(section.styles));
  let listProps: TransferListProps<RecordType> = $derived.by(() => {
    const { style, styles: _styles, ...props } = section;
    const styleProp = Object.hasOwn(section, 'style') ? {
      style: style == null ? undefined : inlineStyleText(style)
    } : undefined;

    return { ...props, ...styleProp, styles };
  });
  let search = $state(untrack(() => typeof section.showSearch === 'object'
    ? section.showSearch.defaultValue || '' : ''));
  let page = $state(1);
  let localSize = $state(10);
  let searchOption: TransferSearchOption = $derived(
    typeof section.showSearch === 'object' ? section.showSearch : {}
  );
  let pagination = $derived(typeof section.pagination === 'object' ? section.pagination : {});
  let pageSize = $derived(pagination.pageSize ?? localSize);
  let rows = $derived(transferRender(section.dataSource, section.render, search,
    section.filterOption, section.direction));
  let filtered = $derived(rows.map(row => row.item));
  let enabledKeys = $derived(filtered.filter(item => !transferDisabled(item)).map(transferKey));
  let checked = $derived(new Set(section.checkedKeys));
  let selectedCount = $derived(enabledKeys.filter(key => checked.has(key)).length);
  let all = $derived(selectedCount > 0 && selectedCount === enabledKeys.length);
  let half = $derived(selectedCount > 0 && !all);
  let current = $derived(getPaginationState(rows.length, page, pageSize).current);
  let visibleRows = $derived(section.pagination
    ? rows.slice((current - 1) * pageSize, current * pageSize) : rows);
  let customProps: TransferListBodyProps<RecordType> = $derived.by(() => {
    const { checkedKeys, handleClear, handleFilter, ...props } = listProps;
    return {
      ...props,
      filteredItems: filtered,
      filteredRenderItems: rows,
      selectedKeys: checkedKeys,
      onItemSelect: (key, selected) => section.onItemSelect(key, selected)
    };
  });
  let footerContent = $derived.by(() => {
    if (!footer || typeof footer === 'function') {
      return undefined;
    }

    // React подготавливает отфильтрованные строки до вызова footer.
    void rows;

    return footer.render(listProps, { direction: listProps.direction });
  });
  let hasFooter = $derived(typeof footer === 'function' || Boolean(footerContent));
  let hasCustomLabel = $derived(section.selectAllLabel !== undefined
    && section.selectAllLabel !== null && section.selectAllLabel !== false
    && section.selectAllLabel !== '');
  let label = $derived(typeof section.selectAllLabel === 'function'
    ? section.selectAllLabel({ selectedCount, totalCount: filtered.length })
    : section.selectAllLabel);
  let bodyContent = $derived.by(() => {
    if (!renderList || typeof renderList === 'function') {
      return undefined;
    }

    // Подвал и счётчик вычисляются раньше списка, с собственными зависимостями.
    untrack(() => {
      void footerContent;
      void label;
    });

    return renderList.render(customProps);
  });
  let hasCustomBody = $derived(typeof renderList === 'function' || Boolean(bodyContent));
  let currentKeys = $derived(hasCustomBody ? [] : visibleRows
    .filter(row => !transferDisabled(row.item)).map(row => transferKey(row.item)));
  let empty: RenderEmptyContent = $derived.by(() => {
    const content = section.notFoundContent;
    return Array.isArray(content) ? content[section.direction === 'left' ? 0 : 1] : content;
  });
  let commands: DropdownItem[] = $derived.by(() => {
    if (section.showRemove) {
      return [
        ...(section.pagination
          ? [{ key: 'remove-current', label: section.removeCurrent ?? '' }] : []),
        { key: 'remove-all', label: section.removeAll ?? '' }
      ];
    }

    return [
      { key: 'all', label: (all ? section.deselectAll : section.selectAll) ?? '' },
      ...(section.pagination ? [{ key: 'current', label: section.selectCurrent ?? '' }] : []),
      { key: 'invert', label: section.selectInvert ?? '' }
    ];
  });

  $effect(() => {
    // An empty result or custom body unmounts upstream ListBody together with page and pageSize.
    if (hasCustomBody || rows.length === 0) {
      page = 1;
      localSize = 10;
    }
    else if (section.pagination && page !== current) page = current;
  });

  function command(key: string) {
    if (section.disabled) {
      return;
    }

    if (key === 'all') {
      section.onItemSelectAll(enabledKeys, !all);
    }
    else if (key === 'current') {
      section.onItemSelectAll(currentKeys, true);
    }
    else if (key === 'invert') {
      const next = new Set(section.checkedKeys);

      for (const item of currentKeys) {
        if (next.has(item)) {
          next.delete(item);
        }
        else {
          next.add(item);
        }
      }

      section.onItemSelectAll([...next], 'replace');
    }
    else {
      section.onItemRemove?.(key === 'remove-current' ? currentKeys : enabledKeys);
    }
  }

  function handleFilter(event: InputChangeEvent) {
    search = event.target.value;
    section.handleFilter(event);
  }

  function handleClear() {
    search = '';
    section.handleClear();
  }
</script>

<style>
  .row-label {
    display: flex;
    flex: auto;
    align-items: center;
    min-width: 0;
    max-width: 100%;
    cursor: inherit;
  }
  .row-label > :global(*:not(:last-child)) { margin-inline-end: var(--ant-margin-xs); }
  .row-label > :global([data-ant-transfer-checkbox]) { flex: none; }
  .dropdown-button {
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
  }
  .dropdown-button:focus-visible, .remove-button:focus-visible {
    outline: var(--ant-line-width-focus) solid var(--ant-color-primary-border);
    outline-offset: 2px;
  }
  .remove-button {
    padding: 0;
    border: 0;
    background: transparent;
    font: inherit;
  }
</style>

<div class={[`${section.prefixCls}-section`, section.classNames.section,
    section.pagination && `${section.prefixCls}-section-with-pagination`,
    hasFooter && `${section.prefixCls}-section-with-footer`]} style={sectionStyle}>
  <div class={[`${section.prefixCls}-list-header`, section.classNames.header]}
    style={styles.header}>
    {#if section.showSelectAll !== false}
      {#if !section.showRemove && !section.pagination}
        <TransferCheckbox class={`${section.prefixCls}-list-checkbox`} checked={all}
          indeterminate={half} disabled={section.disabled || enabledKeys.length === 0}
          label={(all ? section.deselectAll : section.selectAll) ?? ''}
          onSelect={() => section.onItemSelectAll(enabledKeys, !all)} />
      {/if}
      <Dropdown disabled={section.disabled} trigger="click" menu={{ items: commands,
          onClick: info => command(info.key) }}>
        <button type="button" class={[`${section.prefixCls}-list-header-dropdown`,
            'dropdown-button']} disabled={section.disabled} aria-label={section.selectAll}>
          {#if section.selectionsIcon !== undefined}<RenderContent value={section.selectionsIcon} />
          {:else}<TransferIcon name="down" />{/if}
        </button>
      </Dropdown>
    {/if}
    <span class={`${section.prefixCls}-list-header-selected`}>
      {#if hasCustomLabel}<RenderContent value={label} />
      {:else}{selectedCount > 0 ? `${selectedCount}/` : ''}{filtered.length} {filtered.length > 1
          ? section.itemsUnit : section.itemUnit}{/if}
    </span>
    <span class={[`${section.prefixCls}-list-header-title`, section.classNames.title]}
      style={styles.title}><RenderContent value={section.titleText} /></span>
  </div>
  <div class={[`${section.prefixCls}-list-body`,
      section.showSearch && `${section.prefixCls}-list-body-with-search`,
      section.classNames.body]}
    style={styles.body}>
    {#if section.showSearch}
      <div class={`${section.prefixCls}-list-body-search-wrapper`}>
        <TransferSearch
          prefixCls={`${section.prefixCls}-list-search`}
          value={search}
          disabled={section.disabled}
          placeholder={searchOption.placeholder || section.searchPlaceholder}
          aria-label={searchOption.placeholder || section.searchPlaceholder}
          onChange={handleFilter}
          {handleClear}
        />
      </div>
    {/if}
    {#if hasCustomBody}
      <div class={`${section.prefixCls}-list-body-customize-wrapper`}>
        {#if typeof renderList === 'function'}{@render renderList(customProps)}
        {:else}<RenderContent value={bodyContent} />{/if}
      </div>
    {:else if rows.length === 0}
      <div class={`${section.prefixCls}-list-body-not-found`}>
        <RenderContent value={empty} />
      </div>
    {:else}
      <ul class={[`${section.prefixCls}-list-content`, section.classNames.list,
          section.showRemove && `${section.prefixCls}-list-content-show-remove`]}
        style={styles.list} onscroll={section.onScroll}>
        {#each visibleRows as row (transferKey(row.item))}
          {@const key = transferKey(row.item)}
          {@const blocked = section.disabled || transferDisabled(row.item)}
          <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (The native checkbox handles keyboard activation. Only the row padding needs a pointer handler.) -->
          <li class={[`${section.prefixCls}-list-content-item`, section.classNames.item,
              blocked && `${section.prefixCls}-list-content-item-disabled`,
              checked.has(key) && !blocked && `${section.prefixCls}-list-content-item-checked`]}
            style={styles.item} title={row.renderedText}
            onclick={event => {
              // A child callback may have already unmounted the row before the click bubbles.
              if (event.target !== event.currentTarget || blocked || section.showRemove) {
                return;
              }

              section.onItemSelect(key, !checked.has(key), event, filtered);
            }}>
            {#if section.showRemove}
              {@render itemContent(row)}
              <button type="button" class={`${section.prefixCls}-list-content-item-remove remove-button`}
                disabled={blocked} aria-label={section.remove}
                onclick={() => section.onItemRemove?.([key])}>
                <TransferIcon name="delete" />
              </button>
            {:else}
              <label class="row-label">
                <TransferCheckbox class={[`${section.prefixCls}-checkbox`,
                    section.classNames.itemIcon].filter(Boolean).join(' ')}
                  style={section.styles.itemIcon} checked={checked.has(key)} disabled={blocked}
                  label={row.renderedText} onSelect={event =>
                    section.onItemSelect(key, !checked.has(key), event, filtered)} />
                {@render itemContent(row)}
              </label>
            {/if}
          </li>
        {/each}
      </ul>
      {#if section.pagination}
        <TransferPagination class={`${section.prefixCls}-list-pagination`} {pageSize}
          current={current} total={rows.length} disabled={section.disabled}
          simple={pagination.simple ?? true} showSizeChanger={pagination.showSizeChanger ?? false}
          showLessItems={pagination.showLessItems ?? false}
          onChange={(next, size) => {
            page = next;
            localSize = size;
          }} />
      {/if}
    {/if}
  </div>
  {#if hasFooter}
    <div class={[`${section.prefixCls}-list-footer`, section.classNames.footer]}
      style={styles.footer}>
      {#if typeof footer === 'function'}{@render footer(listProps, { direction: section.direction })}
      {:else}<RenderContent value={footerContent} />{/if}
    </div>
  {/if}
</div>

{#snippet itemContent(row: (typeof rows)[number])}
  <span class={[`${section.prefixCls}-list-content-item-text`, section.classNames.itemContent]}
    style={styles.itemContent}>
    {#if typeof row.renderedEl === 'function'}{@render row.renderedEl(row.item)}
    {:else if typeof row.renderedEl !== 'boolean'}{row.renderedEl}{/if}
  </span>
{/snippet}
