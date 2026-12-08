<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ConfigProvider, Tabs } from '@woodger/antd';
  import {
    releaseTabOrder, releaseTabLabels, tabsReleaseControls, tabsReleaseProfiles,
    type ReleaseTabKey, type TabsReleaseControl
  } from '../tabs/tabs-key-release-driver';

  const query = new URLSearchParams(globalThis.location?.search);
  const profileId = query.get('profile');
  const profile = tabsReleaseProfiles.find(({ id }) => id === profileId) ?? tabsReleaseProfiles[0];
  const bindOwner = query.has('binding');
  const theme = { token: { motion: false } };
  let activeKey = $state<string | undefined>(profile.ownerKey);
  let order = $state.raw<readonly ReleaseTabKey[]>(releaseTabOrder);
  let events = $state<string[]>([]);

  function applyControl(control: TabsReleaseControl) {
    if (control.ownerKey !== undefined) {
      activeKey = control.ownerKey ?? undefined;
    }
    if (control.order) {
      order = control.order;
    }
  }

  function buildItems(gammaPanel: Snippet) {
    return order.map(key => {
      const label = releaseTabLabels[key];
      return { key, label, children: key === 'gamma' ? gammaPanel : `Panel ${label}` };
    });
  }
</script>

{#snippet gammaPanel()}
  <span>Panel Gamma</span>
  <input aria-label="Gamma draft" />
{/snippet}

<section id="tabs-key-release-fixture" style="width: 600px">
  <ConfigProvider {theme}>
    {@const items = buildItems(gammaPanel)}
    {#if bindOwner}
      <Tabs id="release-tabs" {items} defaultActiveKey={profile.defaultKey} bind:activeKey
        animated={false} onChange={key => events.push(key)} />
    {:else}
      <Tabs id="release-tabs" {items} defaultActiveKey={profile.defaultKey} {activeKey}
        animated={false} onChange={key => events.push(key)} />
    {/if}
  </ConfigProvider>
  {#each tabsReleaseControls as control (control.id)}
    <button type="button" onclick={() => applyControl(control)}>{control.label}</button>
  {/each}
  <output id="tabs-release-owner">{JSON.stringify(activeKey ?? null)}</output>
  <output id="tabs-release-events">{JSON.stringify(events)}</output>
</section>
