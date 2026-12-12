<script lang="ts">
  import { Transfer, type TransferKey } from '@woodger/antd';
  import { transferSectionRecords } from '../transfer/transfer-section-renderers-driver';

  type Row = typeof transferSectionRecords[number];
  let rows = $state.raw(transferSectionRecords);
  let targets = $state<TransferKey[]>(['t']);
  let alternate = $state(false);
  let events = $state<unknown[]>([]);
  const identities = new Map<Row, number>();
  let calls = 0;

  /** Counts key extraction independently of how often content is rendered. */
  function rowKey(record: Row) {
    calls++;
    return record.key;
  }

  /** Changes the function identity without changing any keys. */
  function alternateKey(record: Row) {
    return rowKey(record);
  }

  /** Gives each object seen by the public renderer a stable label. */
  function render(record: Row) {
    if (!identities.has(record)) identities.set(record, identities.size);
    return `${record.title}#${identities.get(record)}/${calls}`;
  }
</script>

<button onclick={() => { targets = ['b', 't', 0]; }}>Repartition</button>
<button onclick={() => { targets = [0, 'b', 't']; }}>Reorder</button>
<button onclick={() => { rows = rows.slice(1); }}>Replace</button>
<button onclick={() => { alternate = true; }}>Rekey</button>
<Transfer dataSource={rows} targetKeys={targets} rowKey={alternate ? alternateKey : rowKey}
  {render} onSelectChange={(source, target) => events.push([source, target])} />
<output id="selection-events">{JSON.stringify(events)}</output>
