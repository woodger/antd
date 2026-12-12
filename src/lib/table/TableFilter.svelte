<script lang="ts">
  // Keeps the draft and connects panel actions to the applied Table filter. A configured panel uses
  // Dropdown for positioning, its portal, and focus.
  import { onDestroy, untrack } from 'svelte';
  import { on } from 'svelte/events';
  import { useConfig } from '../config-provider/config-context';
  import { useDesignTokenContext } from '../theme/theme-context.svelte';
  import { componentThemeVariables } from '../theme/theme-component-style.engine';
  import { provideZIndex, useZIndex } from '../popup/z-index-context.svelte';
  import type { DropdownOpenChangeInfo, DropdownProps } from '../dropdown/dropdown.types';
  import {
    areTableFilterOptionsEqual, snapshotTableFilterOptions
  } from './table-filter-options.engine';
  import type { TableFilterLocale } from './table-locale.engine';
  import { normalizeTableFilter } from './table.engine';
  import type {
    TableColumn, TableFilterConfirmOptions, TableFilterDropdownOptions, TableFilterDropdownProps,
    TableFilterMode, TableFilterOption, TableFilterResetOptions, TableFilterSearch, TableFilterValue
  } from './table.types';
  import Button from '../button/Button.svelte';
  import Dropdown from '../dropdown/Dropdown.svelte';
  import RenderContent from '../RenderContent.svelte';
  import TableFilterCustomContent from './TableFilterCustomContent.svelte';
  import TableFilterOptions from './TableFilterOptions.svelte';
  import TableIcon from './TableIcon.svelte';

  let {
    prefixCls, dropdownPrefix, rootClassName, title, titleReference, options, value, filtered, resetValues,
    multiple, disabled, strings,
    filterMode = 'menu', filterSearch = false, filterDropdown, filterDropdownProps,
    filterOnClose = false, filterIcon, getPopupContainer, prepareApply
  }: {
    prefixCls: string;
    dropdownPrefix: string;
    rootClassName?: string;
    title: string;
    titleReference?: string;
    options?: readonly TableFilterOption[];
    value: readonly TableFilterValue[];
    filtered?: boolean;
    resetValues?: readonly TableFilterValue[] | null;
    multiple: boolean;
    disabled: boolean;
    strings: TableFilterLocale;
    filterMode?: TableFilterMode;
    filterSearch?: TableFilterSearch;
    filterDropdown?: TableColumn<object>['filterDropdown'];
    filterDropdownProps?: TableFilterDropdownOptions;
    filterOnClose?: boolean;
    filterIcon?: TableColumn<object>['filterIcon'];
    getPopupContainer?: DropdownProps['getPopupContainer'];
    prepareApply: (values: TableFilterValue[]) => (() => void) | undefined;
  } = $props();

  const config = useConfig();
  const designTheme = useDesignTokenContext();
  const layer = useZIndex('popup');
  const id = $props.id();
  let trigger = $state<HTMLButtonElement>();
  let panel = $state<HTMLDivElement>();
  let content = $state<HTMLDivElement>();
  let nativeOpen = $state(false);
  let requestedOpen = $state(false);
  let destroyed = false;
  onDestroy(() => { destroyed = true; });

  const tableContainer = $derived(getPopupContainer ?? config.getPopupContainer);
  const hasPanelOptions = $derived(Boolean(filterDropdown || filterDropdownProps || filterOnClose));
  let retainedDropdown = $state(untrack(() => Boolean(tableContainer)));
  const usesDropdown = $derived(hasPanelOptions || Boolean(tableContainer) || retainedDropdown);
  const dropdownLayerVariable = '--ant-dropdown-z-index-popup';
  const dropdownZIndex = $derived(designTheme.enabled
    ? componentThemeVariables('Dropdown', designTheme.state.token)[dropdownLayerVariable]
    : undefined);
  // The built-in panel supplies a nonzero layer. Dropdown calculates the layer in its own branch.
  provideZIndex(() => usesDropdown || !layer.zIndex ? layer.parentZIndex : layer.contextZIndex);
  const blocked = $derived(disabled || Boolean(filterDropdownProps?.disabled));
  const open = $derived(
    usesDropdown ? !blocked && (filterDropdownProps?.open ?? requestedOpen) : nativeOpen
  );
  const dropdownPlacement = $derived(filterDropdownProps?.placement
    ?? (config.direction === 'rtl' ? 'bottomLeft' : 'bottomRight'));
  let visited = $state(false);
  let draft = $state<TableFilterValue[]>(untrack(() => usesDropdown ? [...value] : []));
  let query = $state('');
  let openedValue: TableFilterValue[] = [];
  let openedOptions: ReturnType<typeof snapshotTableFilterOptions> = [];
  let openedMultiple = true;
  let openedMode: TableFilterMode = 'menu';
  let openedSearch: TableFilterSearch = false;
  let dropdownApplied: TableFilterValue[] | undefined;
  const active = $derived(value.length > 0 || Boolean(filtered));
  const filterLabelId = `ant-filter-label-${id}`;
  const filterTitle = $derived(strings.filterTitle);
  const label = $derived(`${filterTitle}: ${title}`);
  const labelReference = $derived(titleReference ? `${filterLabelId} ${titleReference}` : undefined);
  const dropdownLabelReference = $derived(filterDropdownProps?.['aria-labelledby']
    ?? (filterDropdownProps?.['aria-label'] === undefined ? labelReference : undefined));
  const dropdownRootClass = $derived(
    [rootClassName, filterDropdownProps?.rootClassName].filter(Boolean).join(' ') || undefined
  );
  const optionList = $derived(options ?? []);
  const optionSnapshot = $derived(snapshotTableFilterOptions(optionList));
  const advanced = $derived(
    filterMode === 'tree' || Boolean(filterSearch) || optionList.some(option => option.children)
  );
  const resetValue = $derived(filterDropdown
    ? normalizeTableFilter(undefined, resetValues)
    : normalizeTableFilter(optionList, resetValues, multiple)
  );
  const canReset = $derived(!sameValues(draft, resetValue));
  const dropdownInfo: TableFilterDropdownProps = $derived({
    prefixCls: `${dropdownPrefix}-custom`,
    selectedKeys: draft,
    setSelectedKeys,
    confirm,
    clearFilters,
    filters: options,
    close,
    visible: open
  });

  // After confirmation without closing, the owner's values remain the source of the draft.
  $effect.pre(() => {
    if (tableContainer && !retainedDropdown) {
      // After choosing the portal, retain the trigger and draft when the resolver changes or is removed.
      retainedDropdown = true;
      if (nativeOpen) {
        requestedOpen = true;
        dropdownApplied = openedValue;
      }
    }

    if (usesDropdown) {
      nativeOpen = false;
      if (blocked) {
        requestedOpen = false;
      }
    }
    else {
      requestedOpen = false;
    }

    if (!usesDropdown || !open) {
      if (dropdownApplied) {
        dropdownApplied = undefined;
        query = '';
      }
      return;
    }

    if (!dropdownApplied || !sameValues(value, dropdownApplied)) {
      dropdownApplied = [...value];
      draft = [...value];
    }
  });

  $effect(() => {
    if (!open || hasPanelOptions || (!usesDropdown && !panel)) {
      return;
    }

    const sameOptions = areTableFilterOptionsEqual(optionSnapshot, openedOptions);

    if (blocked || !sameValues(value, openedValue) || !sameOptions || multiple !== openedMultiple
      || filterMode !== openedMode || filterSearch !== openedSearch) {
      if (usesDropdown) {
        requestedOpen = false;
      }
      else {
        panel?.hidePopover();
      }
    }
  });

  $effect(() => {
    if (!nativeOpen || !panel || !trigger) {
      return;
    }

    positionPanel();
    const focusFrame = requestAnimationFrame(() => {
      positionPanel();

      if (panel?.matches(':popover-open')
        && (document.activeElement === panel
          || !panel.contains(
            document.activeElement
          ))) {
        focusOptions();
      }
    });
    const observer = new ResizeObserver(positionPanel);
    observer.observe(panel);
    for (const cell of trigger.closest('tr')?.cells ?? [])
      observer.observe(cell);
    window.addEventListener('resize', positionPanel);
    window.addEventListener('scroll', positionPanel, true);

    return () => {
      cancelAnimationFrame(focusFrame);
      observer.disconnect();
      window.removeEventListener('resize', positionPanel);
      window.removeEventListener('scroll', positionPanel, true);
    };
  });

  function sameValues(left: readonly TableFilterValue[], right: readonly TableFilterValue[]) {
    return left.length === right.length && left.every(value => right.includes(value));
  }

  function positionPanel() {
    if (!panel?.matches(':popover-open') || !trigger) {
      return;
    }

    const anchor = trigger.getBoundingClientRect();
    const bounds = panel.getBoundingClientRect();
    const start = config.direction === 'rtl' ? anchor.right - bounds.width : anchor.left;
    panel.style.left = `${Math.max(8, Math.min(start, window.innerWidth - bounds.width - 8))}px`;
    const below = anchor.bottom + 4;
    panel.style.top = `${Math.max(
      8,
      Math.min(
        below + bounds.height <= window.innerHeight - 8 ? below : anchor.top - bounds.height - 4,
        window.innerHeight - bounds.height - 8
      )
    )}px`;
    panel.style.opacity = '1';
    panel.style.pointerEvents = 'auto';
  }

  /** Focuses search, Menu or Tree navigation, or the selected native input. */
  function focusOptions(preferChecked = true) {
    const surface = usesDropdown ? content : panel;
    if (!surface) {
      return;
    }

    const checked = preferChecked ? surface.querySelector<HTMLElement>('input:checked') : null;
    const target = surface.querySelector<HTMLElement>('[data-ant-table-filter-search] input')
      ?? surface.querySelector<HTMLElement>('[role="tree"], [role="menu"]')
      ?? checked
      ?? surface.querySelector<HTMLElement>('input');
    target?.focus({ preventScroll: true });
  }

  /** Keeps submenus in the panel for focus and light dismissal. */
  function submenuContainer(anchor: HTMLElement) {
    return panel ?? content?.closest<HTMLElement>('[data-ant-dropdown-popup]')
      ?? anchor.ownerDocument.body;
  }

  /** Captures applied criteria and options when the default panel opens. */
  function snapshotOpenState() {
    openedValue = [...value];
    openedOptions = optionSnapshot;
    openedMultiple = multiple;
    openedMode = filterMode;
    openedSearch = filterSearch;
  }

  function handleBeforeToggle(event: ToggleEvent) {
    if (event.newState === 'open') {
      if (blocked) {
        event.preventDefault();
        return;
      }

      snapshotOpenState();
      draft = [...value];
      panel?.style.setProperty('opacity', '0');
      panel?.style.setProperty('pointer-events', 'none');
      visited = true;
      nativeOpen = true;
    }
    else {
      nativeOpen = false;
      query = '';
    }
  }

  function requestDropdownOpen(nextOpen: boolean, options: TableFilterDropdownOptions | undefined) {
    if (!destroyed) {
      requestedOpen = nextOpen;
    }
    options?.onOpenChange?.(nextOpen);
  }

  function handleDropdownOpenChange(nextOpen: boolean, { source }: DropdownOpenChangeInfo) {
    // Menu items inside the filter can change the draft before a separate confirm or close.
    if (source === 'menu') {
      return;
    }

    if (nextOpen && !hasPanelOptions) {
      snapshotOpenState();
    }

    if (!nextOpen && filterOnClose && !filterDropdown) {
      confirm();
      return;
    }

    requestDropdownOpen(nextOpen, filterDropdownProps);
  }

  function setSelectedKeys(keys: readonly TableFilterValue[]) {
    draft = [...keys];
  }

  /** A reset can replace the owner before it asks the original panel to close. */
  function captureClose() {
    if (usesDropdown) {
      const options = filterDropdownProps;
      return () => requestDropdownOpen(false, options);
    }

    return () => {
      if (!destroyed) {
        panel?.hidePopover();
        trigger?.focus();
      }
    };
  }

  function close() {
    if (destroyed) {
      return;
    }

    const finish = captureClose();
    finish();
  }

  function confirm({ closeDropdown }: TableFilterConfirmOptions = { closeDropdown: true }) {
    if (destroyed || blocked) {
      return;
    }

    const apply = prepareApply([...draft]);
    if (closeDropdown) {
      close();
    }
    apply?.();
  }

  function clearFilters({ confirm, closeDropdown }: TableFilterResetOptions = {}) {
    if (destroyed || blocked) {
      return;
    }

    const finish = closeDropdown ? captureClose() : undefined;
    if (confirm) {
      const apply = prepareApply([]);
      apply?.();
    }
    finish?.();

    if (!destroyed) {
      query = '';
      draft = [...resetValue];
    }
  }

  function reset() {
    focusOptions(false);
    clearFilters();
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
    else {
      handleInputKeydown(event);
    }
  }

  function handleInputKeydown(event: KeyboardEvent) {
    if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    if (!event.target.closest('[data-ant-table-filter-search]')) {
      confirm();
    }
  }

  /** Hands Dropdown focus to the editor or standard filter options. */
  function connectDropdownContent(element: HTMLDivElement) {
    if (!hasPanelOptions || filterDropdownProps?.autoFocus) {
      element.tabIndex = -1;
    }
    const disconnectFocus = hasPanelOptions ? undefined
      : on(element, 'focus', () => focusOptions());
    const disconnectInput = filterDropdown ? undefined : on(element, 'keydown', handleInputKeydown);

    return () => {
      disconnectFocus?.();
      disconnectInput?.();
      element.removeAttribute('tabindex');
    };
  }

  function handleFocusOut(event: FocusEvent) {
    const next = event.relatedTarget;

    if (next instanceof Node && (panel?.contains(next) || next === trigger)) {
      return;
    }

    if (panel?.matches(':popover-open')) {
      panel.hidePopover();
    }
  }
</script>

<style>
  [data-ant-table-filter-part="trigger"] {
    flex: none;
    min-width: 24px;
    min-height: 24px;
    border: 0;
    background: transparent;
    font: inherit;
  }
  [data-ant-table-filter-part="trigger"] :global(.table-filter-icon) {
    font-size: var(--ant-font-size-sm);
  }
  [data-ant-table-filter-part="trigger"]:disabled { cursor: not-allowed; }
  [data-ant-table-filter-part="trigger"]:focus-visible {
    outline: var(--ant-line-width-focus) solid var(--ant-color-primary-border);
    outline-offset: 2px;
  }
  /* Checkbox inherits visibility along with transition: all, which delays focus on open. */
  .filter-popover {
    position: fixed;
    inset: auto;
    width: min(260px, calc(100vw - 16px));
    max-height: min(360px, calc(100dvh - 16px));
    margin: 0;
    padding: 0;
    overflow-y: auto;
    opacity: 0;
    pointer-events: none;
    border: 0;
    border-radius: var(--ant-border-radius-lg);
    background: var(--ant-color-bg-container);
    color: var(--ant-color-text);
    box-shadow: var(--ant-box-shadow-secondary);
    font: var(--ant-font-size)/var(--ant-line-height) var(--ant-font-family);
    font-weight: 400;
    text-align: start;
  }
  .filter-popover { z-index: var(--ant-dropdown-z-index-popup, 1050); }
  .dropdown-content {
    max-inline-size: calc(100vw - 16px);
    max-block-size: calc(100dvh - 16px);
    overflow-y: auto;
    border-radius: var(--ant-border-radius-lg);
    background: var(--ant-color-bg-elevated);
    color: var(--ant-color-text);
    box-shadow: var(--ant-box-shadow-secondary);
    font: var(--ant-font-size)/var(--ant-line-height) var(--ant-font-family);
    text-align: start;
  }
  .dropdown-options {
    inline-size: min(260px, calc(100vw - 16px));
    max-block-size: min(360px, calc(100dvh - 16px));
  }
  .table-filter-source, .table-filter-source [data-ant-table-filter-part="dropdown"] { background: var(--ant-table-filter-dropdown-bg); }
  [data-ant-table-filter-part="buttons"] {
    display: flex;
    justify-content: space-between;
    gap: var(--ant-margin-xs);
    padding: var(--ant-padding-xs);
    border-top: var(--ant-line-width) solid var(--ant-color-border-secondary);
  }
  .table-filter-source [data-ant-table-filter-part="buttons"] { border-top-color: var(--ant-table-border-color); }
</style>

{#snippet renderTrigger(native: boolean)}
  <button
    data-ant-table-filter-part="trigger"
    bind:this={trigger}
    type="button"
    class={[`${prefixCls}-filter-trigger`, active && 'active']}
    disabled={blocked}
    aria-label={label}
    aria-labelledby={labelReference}
    aria-haspopup="dialog"
    aria-expanded={native ? nativeOpen : false}
    aria-controls={native ? `ant-filter-${id}` : undefined}
    popovertarget={native ? `ant-filter-${id}` : undefined}
  >
    {#if filterIcon}
      <span aria-hidden="true">
        {#if typeof filterIcon === 'function'}{@render filterIcon(active)}
        {:else if typeof filterIcon === 'object' && 'render' in filterIcon}
          <RenderContent value={filterIcon.render(active)} />
        {:else}<RenderContent value={filterIcon} />{/if}
      </span>
    {:else}
      <TableIcon name="filter" class="table-filter-icon" />
    {/if}
  </button>
{/snippet}

{#snippet renderContent()}
  <div
    bind:this={content}
    data-ant-table-filter-part="dropdown"
    data-ant-table-prefix={prefixCls}
    data-ant-table-root-prefix={config.getPrefixCls()}
    class={`${prefixCls}-filter-dropdown`}
    class:dropdown-content={usesDropdown}
    class:dropdown-options={usesDropdown && !filterDropdown}
    class:table-filter-source={usesDropdown && designTheme.enabled}
    {@attach usesDropdown ? connectDropdownContent : undefined}
  >
    {#if filterDropdown}
      <TableFilterCustomContent content={filterDropdown} info={dropdownInfo} />
    {:else}
      {#if usesDropdown || visited || !advanced}
        <TableFilterOptions {prefixCls} {dropdownPrefix} {label} labelledby={labelReference}
          {id} {strings} options={optionList}
          {multiple} disabled={blocked} {open} mode={filterMode} search={filterSearch}
          bind:draft bind:query getPopupContainer={tableContainer ?? submenuContainer}
          retainDropdownPopup={usesDropdown} />
      {/if}
      <div data-ant-table-filter-part="buttons" class={`${prefixCls}-filter-dropdown-btns`}>
        <Button type="text" size="small" disabled={blocked || !canReset}
          onclick={reset}><RenderContent value={strings.filterReset} /></Button>
        <Button type="primary" size="small" disabled={blocked}
          onclick={() => confirm()}><RenderContent value={strings.filterApply} /></Button>
      </div>
    {/if}
  </div>
{/snippet}

{#snippet renderDropdown()}
  {@const renderer = filterDropdownProps?.popupRender}
  {#if typeof renderer === 'function'}
    {@render renderer(renderContent)}
  {:else if renderer}
    <RenderContent value={renderer.render(renderContent)} />
  {:else}
    {@render renderContent()}
  {/if}
{/snippet}

{#if labelReference}
  <span id={filterLabelId} hidden>{filterTitle}:</span>
{/if}
{#if usesDropdown}
  <Dropdown
    {...filterDropdownProps}
    getPopupContainer={filterDropdownProps?.getPopupContainer ?? getPopupContainer}
    autoFocus={hasPanelOptions ? filterDropdownProps?.autoFocus : true}
    rootClassName={dropdownRootClass}
    {open}
    disabled={blocked}
    placement={dropdownPlacement}
    trigger={filterDropdownProps?.trigger ?? 'click'}
    aria-label={filterDropdownProps?.['aria-label'] ?? label}
    aria-labelledby={dropdownLabelReference}
    onOpenChange={handleDropdownOpenChange}
    popupRender={renderDropdown}
  >
    {@render renderTrigger(false)}
  </Dropdown>
{:else}
  {@render renderTrigger(true)}
  <div
    bind:this={panel}
    id={`ant-filter-${id}`}
    class={[`filter-popover ${config.getPrefixCls('dropdown')}`, rootClassName,
      designTheme.enabled && 'table-filter-source']}
    popover="auto"
    role="dialog"
    tabindex="-1"
    style:z-index={layer.zIndex}
    style:--ant-dropdown-z-index-popup={dropdownZIndex}
    aria-label={label}
    aria-labelledby={labelReference}
    dir={config.direction}
    onbeforetoggle={handleBeforeToggle}
    onkeydown={handleKeydown}
    onfocusout={handleFocusOut}
  >
    {@render renderContent()}
  </div>
{/if}
