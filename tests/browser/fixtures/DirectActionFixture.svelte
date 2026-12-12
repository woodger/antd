<script lang="ts">
  import {
    AvatarGroup, ConfigProvider, FloatButton, Form, FormItem, Menu, Popconfirm, Popover, Rate,
    Slider, Table, Tooltip, TypographyText, TooltipUniqueProvider, type TableColumn
  } from '@woodger/antd';
  import { directActionOptions, type DirectActionProfile } from '../popup/direct-action-driver';

  let { profile }: { profile: DirectActionProfile; } = $props();
  const family = $derived(profile.split('-')[0]);
  let revision = $state(0);
  let requests = $state.raw<boolean[]>([]);
  const settings = $derived({
    mouseEnterDelay: 0,
    ...directActionOptions(profile, revision),
    rootClassName: 'direct-action-panel',
    mouseLeaveDelay: 0,
    onOpenChange: report
  });
  const avatars = [{ key: 'a', label: 'Alpha', text: 'A' }, { key: 'b', label: 'Beta', text: 'B' }];
  const rows = [{ key: 'a', count: 3 }, { key: 'b', count: 1 }];
  const columns: TableColumn<typeof rows[number]>[] = [{
    key: 'count', title: 'Count', dataIndex: 'count', sorter: (left, right) => left.count - right.count
  }];
  const tooltip = $derived({ ...settings, title: 'Direct action hint' });

  /** Keeps owner requests observable independently from painted visibility. */
  function report(open: boolean) {
    requests = [...requests, open];
  }
</script>

{#snippet button()}
  <button id="direct-action-trigger" type="button">Trigger</button>
{/snippet}

<ConfigProvider theme={{ token: { motion: false } }}>
  <button id="direct-action-outside" type="button">Outside</button>
  <button id="direct-action-change" type="button" onclick={() => { revision += 1; }}>Change action</button>
  <main style:padding="120px">
    {#if family === 'popover'}
      <Popover {...settings} title="Direct action hint" children={button} />
    {:else if family === 'popconfirm'}
      <Popconfirm {...settings} title="Direct action hint" children={button} />
    {:else if family === 'slider'}
      <Slider defaultValue={42} tooltip={settings} style={{ width: 300 }} />
    {:else if family === 'typography'}
      <TypographyText id="direct-action-trigger" tabindex={0} style={{
        display: 'inline-block',
        width: 140
      }}
        ellipsis={{ tooltip }}>Text that overflows the available width</TypographyText>
    {:else if family === 'avatar'}
      <AvatarGroup items={avatars} max={{ count: 1, popover: { ...settings, title: 'Direct action hint' } }} />
    {:else if family === 'rate'}
      <Rate count={2} tooltips={[tooltip]} />
    {:else if family === 'float'}
      <FloatButton tooltip={tooltip} />
    {:else if family === 'form'}
      <Form><FormItem label="Field" tooltip={tooltip}><input aria-label="Field" /></FormItem></Form>
    {:else if family === 'menu'}
      <Menu mode="inline" inlineCollapsed {tooltip} items={[{ key: 'item', label: 'Menu item' }]} />
    {:else if family === 'table'}
      <Table dataSource={rows} {columns} showSorterTooltip={tooltip} pagination={false} />
    {:else if profile === 'tooltip-shared'}
      <TooltipUniqueProvider><Tooltip {...tooltip} children={button} /></TooltipUniqueProvider>
    {:else}
      <Tooltip {...tooltip} children={button} />
    {/if}
  </main>
  <output id="direct-action-log" hidden>{JSON.stringify(requests)}</output>
</ConfigProvider>
