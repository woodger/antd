<script lang="ts">
  import { ConfigProvider, Tabs, type TabsExtraContent, type TabsItem } from '@woodger/antd';
  import reference from './ant-design-tabs-content-reference.json' with { type: 'json' };

  let { id }: { id: string; } = $props();
  const { profiles, tailKeys } = reference.settings;
  let profile = $derived(profiles.find(item => item.id === id) ?? profiles[0]);
  let direction = $derived<'ltr' | 'rtl'>(profile.direction === 'rtl' ? 'rtl' : 'ltr');
  const theme = { token: { motion: false } };
  let phase = $state(0);
  let events = $state<string[]>([]);
  const more = { trigger: 'click' as const, icon: ['Menu ', [menuIcon, ' ', 0]], transitionName: '' };
  const addIcon = ['Add ', [addMark, ' ', 0]];
  let extra = $derived<TabsExtraContent>(phase < 2
    ? { left: [left, 0], right: [right, [' ', 0]] } : ['Detached ', [0]]);
  let items = $derived.by((): TabsItem[] => {
    const entries: TabsItem[] = [
      { key: 'alpha', label: ['Alpha ', [heading, ' ', 0]], icon: [icon, 0],
        children: [phase > 0 ? 'Updated ' : 'Draft ', [false, editor, 0]],
        closeIcon: [remove, [false, 0]] },
      { key: 'beta', label: ['Beta ', [0]], icon: 0, children: 0, closeIcon: false },
      { key: 'gamma', label: ['Gamma ', [0]], icon: [0], children: ['Gamma panel ', [0]] }
    ];
    if (profile.overflow) {
      for (const key of tailKeys) {
        entries.push({
          key, label: ['Hidden job ', [key === 'terminal' ? terminal : key, ' ', 0]],
          children: ['Job details ', [key, ' ', 0]], closeIcon: ['Remove ', [0]]
        });
      }
    }

    return entries;
  });

  function edit(target: MouseEvent | KeyboardEvent | string, action: 'add' | 'remove') {
    events = [...events, action === 'add' ? action : `${action}:${target}`];
  }
</script>

{#snippet heading()}<b data-probe-alpha>{phase > 0 ? 'Current' : 'Plan'}</b>{/snippet}
{#snippet icon()}<i>◆</i>{/snippet}
{#snippet editor()}<input aria-label="Panel draft" value="Draft" />{/snippet}
{#snippet remove()}<i>×</i>{/snippet}
{#snippet addMark()}<b>+</b>{/snippet}
{#snippet menuIcon()}<i>▾</i>{/snippet}
{#snippet left()}<button type="button" data-probe-left>Start</button>{/snippet}
{#snippet right()}<button type="button" data-probe-right>End</button>{/snippet}
{#snippet terminal()}<b data-probe-job="terminal">terminal</b>{/snippet}

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Change tabs</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {direction} {theme}>
  <div style:width={`${profile.width}px`}>
    <Tabs id="probe-tabs" type="editable-card" {items} animated={false} {more} {addIcon}
      tabBarExtraContent={extra} onEdit={edit}
      onChange={key => { events = [...events, `change:${key}`]; }} />
  </div>
</ConfigProvider>
<output id="probe-events">{events.join(',')}</output>
