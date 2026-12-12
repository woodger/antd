<script lang="ts">
  import {
    TransferSearch, TransferList, TransferOperation, type TransferActionInfo, type TransferKey
  } from '@woodger/antd';

  const rows = [
    { key: 0, title: 'Alpha' },
    { key: 'b', title: 'Beta' },
    { key: 'locked', title: 'Locked', disabled: true }
  ];
  let query = $state('Seed');
  let accept = $state(true);
  let controlled = $state(true);
  let checkedKeys = $state<readonly TransferKey[]>([0]);
  let events = $state<string[]>([]);
  let disabled = $state(false);
  let oneWay = $state(false);
  let rtl = $state(false);
  let actionDisabled = $state(false);
  let leftActive = $state(false);

  function log(value: string) {
    events.push(value);
  }
</script>

{#snippet forward(info: TransferActionInfo)}
  <button type="button" disabled={info.disabled} onclick={info.onClick}>Forward</button>
{/snippet}

{#snippet extra()}
  <span data-extra>Extra</span>
{/snippet}

<form id="transfer-compound-fixture">
  <div id="transfer-compound-search">
    <TransferSearch
      prefixCls="standalone-search"
      placeholder="Find text"
      value={controlled ? query : undefined}
      {disabled}
      onChange={event => {
        if (accept) query = event.target.value;
        log(`search:${event.type}:${event.target.value}`);
      }}
      handleClear={() => {
        if (accept) query = '';
        log('search:clear');
      }}
    />
  </div>
  <TransferList
    prefixCls="ant-transfer"
    direction="left"
    titleText="Records"
    dataSource={rows}
    {checkedKeys}
    render={record => record.title}
    showSearch={{ defaultValue: 'A', placeholder: 'Find record' }}
    searchPlaceholder="Filter"
    itemUnit="record"
    itemsUnit="records"
    selectAll="Select all records"
    deselectAll="Deselect all records"
    selectInvert="Invert records"
    style="width:173px"
    classNames={{ section: 'standalone-list' }}
    styles={{ section: 'width:195px' }}
    handleFilter={event => log(`filter:${event.currentTarget.value}`)}
    handleClear={() => log('filter:clear')}
    onItemSelect={(key, selected, _event, filtered) => {
      checkedKeys = selected ? [...checkedKeys, key] : checkedKeys.filter(value => value !== key);
      log(`item:${key}:${selected}:${filtered?.map(item => item.key).join(',')}`);
    }}
    onItemSelectAll={(keys, selected) => {
      checkedKeys = selected ? keys : [];
      log(`all:${keys.join(',')}:${selected}`);
    }}
    onScroll={() => {}}
  />
  <TransferOperation
    class="standalone-operation"
    style="margin-top:7px"
    actions={[
      { children: forward, disabled: actionDisabled, onClick: event => {
        log(`custom:${event.defaultPrevented}`);
        event.preventDefault();
      } },
      'Back',
      extra
    ]}
    rightActive
    {leftActive}
    {disabled}
    direction={rtl ? 'rtl' : undefined}
    {oneWay}
    moveToRight={event => log(`right:${event.defaultPrevented}`)}
    moveToLeft={event => log(`left:${event.defaultPrevented}`)}
  />
  <button type="button" onclick={() => { accept = !accept; }}>Accept edits</button>
  <button type="button" onclick={() => { controlled = false; }}>Release value</button>
  <button type="button" onclick={() => { leftActive = true; }}>Enable left</button>
  <button type="button" onclick={() => { rtl = true; }}>RTL</button>
  <button type="button" onclick={() => { disabled = !disabled; }}>Disabled</button>
  <button type="button" onclick={() => { actionDisabled = true; }}>Block custom</button>
  <button type="button" onclick={() => { oneWay = true; }}>One way</button>
  <output aria-label="Compound events">{JSON.stringify(events)}</output>
</form>
