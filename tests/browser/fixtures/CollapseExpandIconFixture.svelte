<script lang="ts">
  import {
    Collapse, ConfigProvider, type CollapseExpandIconRenderer, type CollapseItem
  } from '@woodger/antd';
  import { untrack } from 'svelte';
  import {
    collapseIconModes, collapseIconPrefix, type CollapseIconMode
  } from '../collapse/collapse-expand-icon-driver';

  let { initial = 'context', iconOnly = false }: {
    initial?: CollapseIconMode;
    iconOnly?: boolean;
  } = $props();
  let mode = $state(untrack(() => initial));
  let prefix = $state(collapseIconPrefix);
  let keys = $state<string[]>([]);
  let events = $state<string[]>([]);
  const theme = { token: { motion: false } };
  const context: CollapseExpandIconRenderer = {
    /** Возвращает свой тег и сохраняет связь значка с раскрытием панели. */
    render(info) {
      return { tag: 'em', attributes: { class: 'authored-glyph', 'data-authored-icon': 'context',
        style: { lineHeight: 1 } },
        children: info.isActive ? 'Open' : 'Closed' };
    }
  };
  const local: CollapseExpandIconRenderer = {
    /** Возвращает декоративные данные или собственную кнопку в текущем режиме. */
    render(info) {
      const label = info.isActive ? 'Open' : 'Closed';
      if (mode === 'zero') return 0;
      if (mode === 'array') return [];
      if (mode === 'svg') {
        return { tag: 'svg', attributes: {
          class: 'authored-glyph', 'data-authored-icon': 'svg', viewBox: '0 0 12 12',
          width: 12, height: 12, 'aria-label': label
        } };
      }

      return {
        tag: 'button',
        attributes: {
          class: 'authored-glyph', 'data-authored-icon': 'button', 'aria-label': 'Authored arrow',
          id: info.panelKey === 'details' ? 'authored-arrow' : undefined,
          disabled: mode === 'disabled', style: { marginInlineEnd: 3 },
          onclick: event => {
            events.push(`author:${event.currentTarget.tagName}`);
            if (mode === 'stop') event.stopPropagation();
          }
        },
        children: label
      };
    }
  };
  let items: CollapseItem[] = $derived([
    { key: 'details', class: 'collapse-icon-primary', label: 'Details', children: 'Panel body',
      collapsible: iconOnly ? 'icon' : 'header',
      onItemClick: key => events.push(`item:${key}`) },
    { key: 'hidden', class: 'collapse-icon-hidden', label: 'No arrow', showArrow: false }
  ]);
</script>

<section id="collapse-expand-icon" data-sample-prefix={prefix}>
  <label for="collapse-icon-mode">Icon renderer</label>
  <select id="collapse-icon-mode" bind:value={mode}>
    {#each collapseIconModes as choice}<option value={choice}>{choice}</option>{/each}
  </select>
  <button type="button" onclick={() => { prefix = 'changed-collapse'; }}>Switch prefix</button>
  <ConfigProvider {theme} direction="rtl" collapse={{ expandIcon: context }}>
    <Collapse prefixCls={prefix} {items} activeKey={keys} expandIcon={mode === 'context' ? undefined : local}
      styles={iconOnly ? { icon: { paddingInline: 8 } } : undefined}
      onChange={next => { keys = next; events.push(`change:${next.join(',')}`); }} />
  </ConfigProvider>
  <output>{JSON.stringify(events)}</output>
</section>
