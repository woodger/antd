<script lang="ts">
  import { ConfigProvider, Tabs, type TabsItem } from '@woodger/antd';
  import type { TabsFocusProfile } from '../tabs/tabs-focus-announcement-driver';

  let { profile }: { profile: TabsFocusProfile } = $props();
  let removed = $state<string[]>([]);
  let items = $derived<TabsItem[]>(Array.from({ length: 5 }, (_, index) => ({
    key: `t${index}`,
    label: `Section ${index}`,
    children: `Panel ${index}`,
    disabled: Boolean(profile.disabled && index % 2)
  })).filter(item => !removed.includes(item.key)));
  let events = $state<string[][]>([]);
  const theme = { token: { motion: false } };

  function edit(target: string | MouseEvent | KeyboardEvent, action: 'add' | 'remove') {
    if (typeof target !== 'string') return;
    events.push(['edit', action, target]);
    if (profile.edit === 'accept') removed.push(target);
  }
</script>

<ConfigProvider {theme} direction={profile.direction}>
  <div style:width="620px" style:margin="64px 48px">
    <button id="focus-study-before" type="button">Before tabs</button>
    <Tabs id="focus-study" {items} defaultActiveKey="t0" animated={false}
      type={profile.edit ? 'editable-card' : 'line'} tabPlacement={profile.placement}
      hideAdd={Boolean(profile.edit)} onEdit={edit}
      onTabClick={(key, event) => events.push(['tab', key, event.detail ? 'mouse' : 'keyboard'])}
      onChange={key => events.push(['change', key])} />
    <button id="focus-study-after" type="button">After tabs</button>
    <output id="focus-study-events" hidden>{JSON.stringify(events)}</output>
  </div>
</ConfigProvider>
