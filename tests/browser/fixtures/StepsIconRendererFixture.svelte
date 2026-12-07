<script lang="ts">
  import { createRawSnippet, untrack } from 'svelte';
  import { createAttachmentKey } from 'svelte/attachments';
  import { ConfigProvider, Steps, enUS, type StepsIconRenderer } from '@woodger/antd';
  import { stepsIconItems, stepsIconModes } from '../steps/steps-icon-renderer-driver';

  type Mode = (typeof stepsIconModes)[number];
  let { initialMode = 'Original' }: { initialMode?: Mode; } = $props();
  let mode = $state(untrack(() => initialMode));
  let current = $state(13);
  let collapsed = $state(true);
  let inline = $state(false);
  let revised = $state(false);
  const prefix = $derived(revised ? 'review-steps' : 'guide-steps');
  let events = $state<unknown[][]>([]);
  let reportedRefs = $state<string[]>([]);
  const observedRefs: string[] = [];
  const attachment = createAttachmentKey();
  const theme = { token: { motion: false } };
  const provider = { classNames: { itemIcon: 'provider-icon' },
    styles: { itemIcon: { outlineOffset: 2, marginInlineStart: 3 } } };
  const items = stepsIconItems.map((item, index) => ({ ...item,
    ...(index === 7 ? { onClick: (event: MouseEvent) => events.push(['item', index, event.ctrlKey]) } : {})
  }));

  /** Observes the authored icon's native element lifetime through the standard attachment. */
  function trackIcon() {
    observedRefs.push('attach');
    return () => { observedRefs.push('detach'); };
  }

  /** Records the callback arguments without adding width to the step layout. */
  function marker(values: unknown[]) {
    const json = JSON.stringify(values);
    const attribute = json.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
    return createRawSnippet(() => ({
      render: () => `<span hidden data-icon-meta="${attribute}"></span>`
    }));
  }

  const iconRender: StepsIconRenderer = {
    /** Returns text, the original icon, or a composed icon inside the step's normal context. */
    render(original, { index, active, item, components: { Icon } }) {
      if (mode === 'Zero') return 0;
      if (mode === 'Empty') return undefined;

      const meta = marker([index, item.key ?? null, active, item.status,
        item.disabled ?? null, Boolean(item.icon), item.class ?? null]);
      if (mode === 'Original') return [meta, [0, original, false]];

      const nested = item.key === 42 && Icon({ class: 'nested-icon', 'data-nested-icon': '',
        children: [0, ' inside'] });
      const created = Icon({
        class: 'built-icon', 'data-built-icon': '', style: { outlineOffset: revised ? 8 : 6 },
        [attachment]: item.key === 42 ? trackIcon : undefined,
        children: [item.icon ?? index + 1, [0, nested]]
      });
      return [meta, [created, false]];
    }
  };

  /** Records parent-owned current changes after the item's own click callback. */
  function choose(value: number) {
    current = value;
    events.push(['change', value]);
  }
</script>

<section id="steps-icon-renderer" data-icon-prefix={prefix}>
  {#each stepsIconModes as option (option)}
    <button type="button" onclick={() => { mode = option; }}>{option}</button>
  {/each}
  <button type="button" onclick={() => { collapsed = !collapsed; }}>Toggle collapsed steps</button>
  <button type="button" onclick={() => { revised = true; }}>Change icon prefix</button>
  <button type="button" onclick={() => { inline = true; }}>Use inline steps</button>
  <button type="button" onclick={() => { reportedRefs = [...observedRefs]; }}>Read icon ref</button>
  <output data-icon-events>{JSON.stringify(events)}</output>
  <output data-icon-refs>{JSON.stringify(reportedRefs)}</output>
  <ConfigProvider locale={enUS} {theme} direction="rtl" steps={provider}>
    <Steps rootClassName="comparison-steps" prefixCls={prefix} {items} {current} initial={10}
      responsive={false} maxCount={collapsed ? 3 : undefined} type={inline ? 'inline' : 'default'}
      percent={60} {iconRender} onChange={choose}
      classNames={{ itemIcon: 'local-icon' }} styles={{ itemIcon: { outlineOffset: 3 } }} />
  </ConfigProvider>
</section>
