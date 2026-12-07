<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, LayoutSider, type LayoutCollapseType } from '@woodger/antd';
  import reference from '../../reference/ant-design-sider-owner-reference.json';

  const query = new URLSearchParams(window.location.search);
  const profile = reference.cases.find(({ profile }) => profile.id === query.get('case'))?.profile
    ?? reference.cases[0].profile;
  const binding = query.get('binding');
  const startsControlled = profile.control || binding && binding !== 'reject';
  const theme = { token: { motion: false } };
  let revision = $state(0);
  let shown = $state(true);
  let breakpoint = $state<'md' | 'sm' | undefined>('md');
  let collapsed = $state<boolean | undefined>(startsControlled ? profile.initialCollapsed ?? false : undefined);
  let events = $state.raw<unknown[][]>([]);

  /** Preserves which owner created each callback, including after listener replacement. */
  function onBreakpointFor(owner: number) {
    return (broken: boolean) => {
      events = [...events, ['breakpoint', owner, broken]];
      const mutation = profile.duringBreakpoint;
      if (owner || !broken || !mutation) return;

      flushSync(() => {
        revision = 1;
        if (mutation === 'accept') collapsed = broken;
        if (mutation === 'change-query') breakpoint = 'sm';
        if (mutation === 'unmount') shown = false;
      });
    };
  }

  /** Accepts requests only when the controlled owner chose to accept them. */
  function onCollapseFor(owner: number) {
    if (profile.duringBreakpoint === 'clear' && owner) return undefined;

    return (next: boolean, source: LayoutCollapseType) => {
      events = [...events, ['collapse', owner, next, source]];
      if (profile.control === 'accept') collapsed = next;
    };
  }

  /** Exposes the owner's current value to the function binding. */
  function readCollapsed() {
    return collapsed;
  }

  /** Records binding delivery and optionally replaces or removes the owner in the same request. */
  function writeCollapsed(next: boolean | undefined) {
    events = [...events, ['binding', revision, next]];
    if (binding === 'reject') return;

    flushSync(() => {
      collapsed = next;
      if (binding === 'replace') revision++;
      if (binding === 'unmount') shown = false;
    });
  }

  const siderProps = $derived({ id: 'owner-sider', breakpoint, collapsible: true,
    defaultCollapsed: profile.defaultCollapsed,
    onBreakpoint: onBreakpointFor(revision), onCollapse: onCollapseFor(revision) });
</script>

<section id="sider-owner-fixture">
  <ConfigProvider {theme}>
    {#if shown}
      {#if binding}<LayoutSider {...siderProps} bind:collapsed={readCollapsed, writeCollapsed}>Sidebar</LayoutSider>
      {:else}<LayoutSider {...siderProps} {collapsed}>Sidebar</LayoutSider>{/if}
    {/if}
    <button id="refresh" type="button" onclick={() => { revision++; }}>Refresh</button>
    <button id="release" type="button" onclick={() => { collapsed = undefined; }}>Release</button>
    <button id="set-collapsed" type="button" onclick={() => { collapsed = true; }}>Collapse</button>
    <button id="change-query" type="button" onclick={() => { breakpoint = 'sm'; }}>Change query</button>
    <button id="disable-query" type="button" onclick={() => { breakpoint = undefined; }}>Disable query</button>
  </ConfigProvider>
  <output id="sider-owner-events">{JSON.stringify(events)}</output>
</section>
