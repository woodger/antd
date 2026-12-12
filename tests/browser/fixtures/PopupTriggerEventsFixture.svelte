<script lang="ts">
  import { flushSync } from 'svelte';
  import {
    ConfigProvider, Dropdown, Popconfirm, Popover, Table, Tooltip, TypographyText, type TableColumn
  } from '@woodger/antd';
  import type {
    PopupTriggerEventsFixtureProfile, TriggerEventName, TriggerEventRecord
  } from '../popup/popup-trigger-events-driver';

  let { profile }: { profile: PopupTriggerEventsFixtureProfile; } = $props();
  let visible = $state(false);
  let mounted = $state(true);
  let replacement = $state(false);
  let records = $state.raw<TriggerEventRecord[]>([]);
  const actions = $derived(profile === 'remove' ? ['click'] as const : ['click', 'focus', 'contextMenu'] as const);
  const rows = [{ key: 'first', value: 2 }, { key: 'second', value: 1 }];
  type Row = typeof rows[number];
  const columns: TableColumn<Row>[] = [{
    key: 'value', title: ['Value'], dataIndex: 'value',
    sorter: (left, right) => left.value - right.value
  }];

  /** Samples the original event during dispatch with the current owner in scope. */
  function observe(owner: string, kind: TriggerEventName) {
    return (event: (FocusEvent | MouseEvent | TouchEvent) & { currentTarget: Element }) => {
      const origin = event.target;
      const current = event.currentTarget;
      const target = origin instanceof Element ? origin.id : '';
      if (owner === 'child' && kind === 'click' && target === 'trigger-events-secondary') {
        event.preventDefault();
      }
      const EventClass = kind === 'focus' || kind === 'blur' ? FocusEvent
        : kind === 'touch' ? TouchEvent : MouseEvent;
      records = [...records, [owner, kind, target, current.id, event.defaultPrevented,
        current.isConnected, event instanceof EventClass]];
    };
  }

  /** Assigns a different listener name after a synchronous owner update. */
  function callbacks(owner: string) {
    return {
      onMouseEnter: observe(owner, 'enter'),
      onMouseLeave: observe(owner, 'leave'),
      onMouseDown: observe(owner, 'down'),
      onClick: observe(owner, 'click'),
      onContextMenu: observe(owner, 'context'),
      onTouchStart: observe(owner, 'touch'),
      onFocus: observe(owner, 'focus'),
      onBlur: observe(owner, 'blur')
    };
  }

  /** Requests visibility while rejecting the value and optionally replacing the owner. */
  function request(owner: string, open: boolean) {
    records = [...records, [owner, 'request', open]];
    if (!['replace', 'remove', 'anchor-replace', 'context-replace'].includes(profile)) return;
    flushSync(() => {
      if (profile === 'remove') mounted = false;
      else replacement = true;
    });
  }

  /** Builds the owner props with the value and its current observers kept separate. */
  function options(owner: string, open = false) {
    return {
      ...callbacks(replacement ? 'next' : owner),
      open,
      onOpenChange: (next: boolean) => request(owner, next)
    };
  }

  /** Records the existing sorter anchor, which can be a different element than the sort button. */
  function sortTriggerClick(event: MouseEvent & { currentTarget: Element }) {
    const target = event.target instanceof Element ? event.target.className : '';
    const anchor = event.currentTarget;
    records = [...records, ['owner', 'click', String(target), anchor.tagName.toLowerCase(),
      event.defaultPrevented, anchor.isConnected, event instanceof MouseEvent]];
  }

  const child = callbacks('child');

  /** Reports authored hover boundaries with the same original mouse event as the popup observer. */
  function childHover(event: MouseEvent & { currentTarget: Element }, enters: boolean) {
    const related = event.relatedTarget;
    if (related instanceof Node && event.currentTarget.contains(related)) return;
    const notify = enters ? child.onMouseEnter : child.onMouseLeave;
    notify(event);
  }

  const childListeners = {
    onmouseover: (event: MouseEvent & { currentTarget: Element }) => childHover(event, true),
    onmouseout: (event: MouseEvent & { currentTarget: Element }) => childHover(event, false),
    onmousedown: child.onMouseDown,
    onclick: child.onClick,
    oncontextmenu: child.onContextMenu,
    ontouchstart: child.onTouchStart,
    onfocusin: child.onFocus,
    onfocusout: child.onBlur
  };
</script>

{#snippet label()}
  <span id="trigger-events-primary">Trigger</span><span id="trigger-events-secondary">Cancel</span>
{/snippet}

{#snippet typographyLabel()}
  {@render label()}Extra text to activate ellipsis
{/snippet}

{#snippet triggerButton()}
  {#if profile === 'anchor-replace' && replacement}
    <a href="#replacement" id="trigger-events-button" {...childListeners}>{@render label()}</a>
  {:else}
    <button type="button" id="trigger-events-button" {...childListeners}>{@render label()}</button>
  {/if}
{/snippet}

{#snippet panel()}
  <button id="trigger-events-panel" type="button">Popup action</button>
{/snippet}

{#snippet dropdown(owner: string)}
  <Dropdown {...options(owner, visible)} trigger={['click', 'contextMenu']}
    showAction={actions} hideAction={actions} popupRender={panel} mask={owner === 'inner'}
    onOverlayClick={() => { records = [...records, ['inner', 'panel']]; }}
    children={triggerButton} />
{/snippet}

<ConfigProvider theme={{ token: { motion: false } }}>
  <button id="trigger-events-outside" type="button">Outside</button>
  <button id="trigger-events-open" type="button" onclick={() => { visible = true; }}>Open</button>
  {#if mounted}
    <div style:margin="120px">
      {#if profile === 'dropdown' || profile === 'context-replace'}{@render dropdown('owner')}
      {:else if profile === 'nested'}
        <Tooltip {...options('outer')} trigger={actions} title="Outer">{@render dropdown('inner')}</Tooltip>
      {:else if profile === 'popover'}
        <Popover {...options('owner')} trigger={actions} title="Popup" children={triggerButton} />
      {:else if profile === 'popconfirm'}
        <Popconfirm {...options('owner')} trigger={actions} title="Popup" children={triggerButton} />
      {:else if profile === 'typography'}
        <TypographyText id="trigger-events-button" tabindex={0}
          style="
            display:inline-block;
            width:150px
          " children={typographyLabel}
          ellipsis={{ tooltip: { ...options('owner'), title: 'Text hint', trigger: actions } }} />
      {:else if profile === 'table-header' || profile === 'table-icon'}
        <Table {columns} dataSource={rows} pagination={false}
          showSorterTooltip={{
            ...options('owner'), title: 'Sort hint', trigger: 'click',
            target: profile === 'table-icon' ? 'sorter-icon' : 'full-header',
            onClick: sortTriggerClick
          }}
          onChange={() => { records = [...records, ['sort', 'request', true]]; }} />
      {:else}
        <Tooltip {...options('owner')} trigger={actions} title="Popup" children={triggerButton} />
      {/if}
    </div>
  {/if}
  <output id="trigger-events-output" hidden>{JSON.stringify(records)}</output>
</ConfigProvider>
