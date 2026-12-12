<script lang="ts">
  import {
    ConfigProvider, Transfer, TransferList, type TransferDirection, type TransferFooterRenderer,
    type TransferKey, type TransferListBodyProps, type TransferListRenderer
  } from '@woodger/antd';
  import {
    transferSectionFallbacks, transferSectionModes, transferSectionRecords,
    type TransferSectionProfile
  } from '../transfer/transfer-section-renderers-driver';

  type RecordType = typeof transferSectionRecords[number];
  let { profile }: { profile: TransferSectionProfile; } = $props();
  let mode = $state<(typeof transferSectionModes)[number]>('rich');
  let checkedKeys = $state<readonly TransferKey[]>([0]);
  let events = $state<unknown[]>([]);
  const lists = new Map<TransferDirection, TransferListBodyProps<RecordType>>();
  const locale = { itemUnit: 'record', itemsUnit: 'records', notFoundContent: 'No records' };
  const theme = { token: { motion: false } };
  const showSearch = { placeholder: 'Find records' };
  const render = (item: RecordType) => ({ label: item.title, value: item.title });

  const renderList: TransferListRenderer<RecordType> = {
    /** Возвращает разметку с текущей выдачей и оставляет обработчик в собственном контроле. */
    render(info) {
      if (mode !== 'rich') {
        return transferSectionFallbacks[mode];
      }

      lists.set(info.direction, info);
      const visible = info.filteredRenderItems.map(row => `${row.item.group}:${row.renderedText}`);
      const summary = `Body ${info.direction}:${visible.join(',')}:${info.selectedKeys.join(',')}|`;
      const button = info.direction === 'left' ? selectLeft : selectRight;
      return [summary, [button, false, 0]];
    }
  };
  const footer: TransferFooterRenderer<RecordType> = {
    /** Показывает всю сторону вместе с её текущим контролируемым выделением. */
    render(list, { direction }) {
      return mode === 'rich'
        ? [`Footer ${direction}:${list.dataSource.length}:${list.checkedKeys.join(',')}|`, [0]]
        : transferSectionFallbacks[mode];
    }
  };

  function selectVisible(direction: TransferDirection) {
    const info = lists.get(direction);
    const row = info?.filteredItems.find(record => !record.disabled);
    if (info && row) {
      info.onItemSelect(row.key, !info.selectedKeys.includes(row.key));
    }
  }
</script>

{#snippet selectLeft()}
  <button type="button" data-use-list-selection
    onclick={() => selectVisible('left')}>Choose visible</button>
{/snippet}

{#snippet selectRight()}
  <button type="button" data-use-list-selection
    onclick={() => selectVisible('right')}>Choose visible</button>
{/snippet}

<section id="transfer-section-renderers">
  <label for="transfer-section-mode">Renderer result</label>
  <select id="transfer-section-mode" bind:value={mode}>
    {#each transferSectionModes as choice}<option value={choice}>{choice}</option>{/each}
  </select>
  <ConfigProvider {theme} direction={profile === 'rtl' ? 'rtl' : 'ltr'}>
    {#if profile === 'standalone'}
      <TransferList
        prefixCls="ant-transfer"
        direction="left"
        titleText=""
        dataSource={transferSectionRecords}
        {checkedKeys}
        {render}
        {renderList}
        {footer}
        {showSearch}
        showSelectAll={false}
        pagination={{ pageSize: 1 }}
        searchPlaceholder="Find records"
        {...locale}
        classNames={{}}
        styles={{}}
        onItemSelect={(key, selected, event, filtered) => {
          events.push(['item', key, selected, event === undefined, filtered === undefined]);
          checkedKeys = selected ? [...checkedKeys, key] : checkedKeys.filter(value => value !== key);
        }}
        onItemSelectAll={() => {}}
        handleFilter={event => events.push(['search', 'left', event.currentTarget.value])}
        handleClear={() => events.push(['search', 'left', ''])}
        onScroll={() => {}}
      />
    {:else}
      <Transfer
        dataSource={transferSectionRecords}
        targetKeys={['t']}
        selectedKeys={checkedKeys}
        {render}
        children={renderList}
        {footer}
        {showSearch}
        showSelectAll={false}
        {locale}
        onSearch={(direction, value) => events.push(['search', direction, value])}
        onSelectChange={(source, target) => {
          events.push(['selection', source, target]);
          checkedKeys = [...source, ...target];
        }}
      />
    {/if}
  </ConfigProvider>
  <output data-renderer-events>{JSON.stringify(events)}</output>
</section>
