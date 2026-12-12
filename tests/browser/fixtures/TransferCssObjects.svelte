<script lang="ts">
  import {
    ConfigProvider, Transfer, TransferList, TransferOperation, type TransferConfig,
    type TransferDirection, type TransferKey, type TransferListBodyProps, type TransferListProps
  } from '@woodger/antd';
  import source from './ant-design-transfer-css-object-reference.json';

  const { data, phases, provider } = source.settings;
  type RecordRow = (typeof data)[number];
  const theme = { token: { motion: false } };
  const transfer: TransferConfig = {
    style: provider.style,
    styles: ({ props }) => props.disabled ? undefined : provider.slots
  };
  const classNames = {
    actions: 'probe-actions',
    itemIcon: 'probe-row-icon',
    source: { section: 'probe-source' },
    target: { section: 'probe-target' }
  };
  const search = { placeholder: 'Find item' };
  const standaloneRows = data.slice(0, 1);
  const render = (row: RecordRow) => row.title;
  const ignore = () => {};
  let phase = $state(0);
  let current = $derived(phases[phase]);
  let targetKeys = $state<TransferKey[]>(['g']);
  let events = $state<string[]>([]);
</script>

{#snippet footer(section: TransferListProps<RecordRow>, info: { direction: TransferDirection; })}
  <span class="probe-footer" style={section.styles.title}>{info.direction}</span>
{/snippet}

{#snippet renderList(body: TransferListBodyProps<RecordRow>)}
  <ul class="probe-custom-list" style={body.styles.list}>
    {#each body.filteredRenderItems as row (row.item.key)}
      <li>{row.renderedText}</li>
    {/each}
  </ul>
{/snippet}

{#snippet standaloneFooter(section: TransferListProps<RecordRow>)}
  <span class="probe-standalone-footer" style={section.style}>Standalone footer</span>
{/snippet}

<button id="probe-update" onclick={() => { phase += 1; }}>Next</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider direction="rtl" {theme} {transfer}>
  <Transfer class="probe-transfer" {classNames} dataSource={data} {targetKeys} {render}
    style={current.direct}
    styles={({ props }) => props.targetKeys?.includes('g') ? current.slots : undefined}
    actions={['Move right', 'Move left']} titles={['Source', 'Target']} showSearch={search}
    {footer}
    onSelectChange={(left, right) => {
      events.push('select:' + left.join(',') + ':' + right.join(','));
    }}
    onSearch={(direction, value) => { events.push('search:' + direction + ':' + value); }}
    onChange={(keys, direction, moved) => {
      events.push('move:' + direction + ':' + moved.join(',') + ':' + keys.join(','));
      targetKeys = keys;
    }} />

  <TransferList prefixCls="ant-transfer" dataSource={standaloneRows} titleText="Standalone"
    style={current.listStyle} styles={current.listSlots}
    classNames={{ section: 'probe-standalone' }} direction="left"
    checkedKeys={[]} showSelectAll={false} {render} {renderList} footer={standaloneFooter}
    handleClear={ignore} handleFilter={ignore} onScroll={ignore}
    onItemSelect={ignore} onItemSelectAll={ignore} />

  <TransferOperation class="probe-operation" style={current.operation} actions={['A', 'B']}
    rightActive />
  <output id="probe-events">{JSON.stringify(events)}</output>
</ConfigProvider>
