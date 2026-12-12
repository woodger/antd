<script lang="ts">
  import { Card, ConfigProvider, CardMeta, CardGrid, type CardContent } from '@woodger/antd';
  import reference from './ant-design-card-content-reference.json' with { type: 'json' };

  let { id }: { id: string; } = $props();
  const { profiles } = reference.settings;
  let profile = $derived(profiles.find(item => item.id === id) ?? profiles[0]);
  let direction = $derived<'ltr' | 'rtl'>(profile.direction === 'rtl' ? 'rtl' : 'ltr');
  const theme = { token: { motion: false } };
  const classNames = {
    body: 'probe-card-body', title: 'probe-card-title', extra: 'probe-card-extra', cover: 'probe-card-cover'
  };
  const styles = { title: { outlineOffset: 3 }, cover: { letterSpacing: 1 } };
  const tabList = [{ key: 'alpha', label: ['Alpha ', [0]] }, { key: 'beta', label: [choice, ' ', 0] }];
  const tabProps = { id: 'probe-card-tabs' };
  const tabBarExtraContent = { right: ['Tools ', [0]] };
  let phase = $state(0);
  let events = $state<string[]>([]);
  let rich = $derived(phase < 2);
  let title = $derived<CardContent>(rich ? ['Team ', [name, ' ', 0]] : phase === 2 ? true : null);
  let extra = $derived<CardContent>(rich ? ['Members ', [false, 0]] : false);
  let cover = $derived<CardContent>(rich ? [picture, [undefined, ' ', 0]] : phase === 2 ? [] : null);
  let actions = $derived<readonly CardContent[]>(rich
    ? [[actionLink, [null, ' ', 0]], [true, null], 0] : phase === 2 ? [[]] : []);
  let children = $derived.by((): CardContent => {
    if (rich) {
      return [meta, [false, null, editor, grid]];
    }
    if (phase === 4) {
      return 0;
    }

    return phase === 5 ? '' : [false, [null, true]];
  });
</script>

{#snippet name()}<b data-card-name>{phase === 0 ? 'Alpha' : 'Beta'}</b>{/snippet}
{#snippet actionLink()}
  <button type="button" data-card-action onclick={() => { events = [...events, 'action']; }}>Open</button>
{/snippet}
{#snippet picture()}<i data-card-cover>Cover</i>{/snippet}
{#snippet editor()}<input aria-label="Card editor" value="Draft" />{/snippet}
{#snippet badge()}<b>Badge</b>{/snippet}
{#snippet choice()}<i>Beta</i>{/snippet}
{#snippet cell()}<i>cell</i>{/snippet}
{#snippet meta()}
  <CardMeta avatar={[badge, ' ', 0]} title={[name, [null, ' ', 0]]} description={[false, 'Details ', 0]} />
{/snippet}
{#snippet grid()}
  <CardGrid data-card-grid-value children={['Grid ', [false, cell, ' ', 0]]} />
{/snippet}

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Change card</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {direction} {theme}>
  <input id="probe-neighbor" aria-label="Neighbor" value="Neighbor" />
  <Card prefixCls={profile.prefix} class="probe-card-root" {title} {extra} {cover} {actions} {children}
    {classNames} {styles} {tabList} {tabBarExtraContent} {tabProps} loading={phase === 3}
    onTabChange={key => { events = [...events, `tab:${key}`]; }} />
</ConfigProvider>
<output id="probe-events">{events.join(',')}</output>
