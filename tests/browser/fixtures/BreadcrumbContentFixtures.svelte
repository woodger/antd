<script lang="ts">
  import { Breadcrumb, ConfigProvider, type BreadcrumbConfig, type BreadcrumbItem }
    from '@woodger/antd';
  import reference from './ant-design-breadcrumb-content-reference.json' with { type: 'json' };

  let { id }: { id: string; } = $props();
  const { accountIds, profiles } = reference.settings;
  let profile = $derived(profiles.find(item => item.id === id) ?? profiles[0]);
  let direction = $derived<'ltr' | 'rtl'>(profile.direction === 'rtl' ? 'rtl' : 'ltr');
  const theme = { token: { motion: false } };
  const classNames = { separator: 'probe-separator' };
  const styles = { separator: { outlineOffset: 3 } };
  const breadcrumb = {
    separator: [separator, [null, 0]], dropdownIcon: [' ', [arrow, 0]]
  } satisfies BreadcrumbConfig;
  let phase = $state(0);
  let events = $state<string[]>([]);
  let params = $derived({ id: accountIds[phase] });
  const items: BreadcrumbItem[] = [
    { key: 'home', href: '#home', title: ['Home ', [home, ' ', 0]] },
    {
      key: 'settings', path: 'accounts/:id', title: ['Account :id ', [menuTitle, ' ', 0]],
      dropdownProps: { trigger: ['hover'] },
      menu: {
        items: [{ key: 'details', title: ['Open ', [menuItem, ' ', 0]], path: '/details' }],
        onClick: ({ key }) => { events = [...events, key]; }
      }
    },
    { type: 'separator', key: 'custom', separator: [special, [false, 0]] },
    { key: 'leaf', title: 'Report :id' }
  ];
</script>

{#snippet home()}<b data-crumb-home>{phase ? 'Second' : 'First'}</b>{/snippet}
{#snippet menuTitle()}<b data-crumb-menu>Settings</b>{/snippet}
{#snippet menuItem()}<b data-crumb-command>Details</b>{/snippet}
{#snippet separator()}<i>{phase ? '|' : '›'}</i>{/snippet}
{#snippet arrow()}<i data-crumb-chevron>↓</i>{/snippet}
{#snippet special()}<i>§</i>{/snippet}

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Change breadcrumbs</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {direction} {theme} {breadcrumb}>
  <Breadcrumb prefixCls={profile.prefix} class="probe-crumbs" {items} {params} {classNames} {styles} />
</ConfigProvider>
<output id="probe-events">{events.join(',')}</output>
