<script lang="ts">
  import { flushSync } from 'svelte';
  import {
    Table,
    type TableColumn,
    type TableKey,
    type TableRowSelection,
    type TableSelectionControlProps
  } from '@woodger/antd';
  import reference from '../../reference/ant-design-table-selection-owner-reference.json';

  interface Row {
    key: string;
    name: string;
  }

  const query = new URLSearchParams(window.location.search);
  const sample = reference.cases.find(({ profile }) => profile.id === query.get('profile'));
  if (!sample) throw new Error('Missing Table selection owner profile');

  const { profile } = sample;
  const cancelFirstClick = query.has('cancel-first');

  const columns: TableColumn<Row>[] = [{ key: 'name', dataIndex: 'name', title: 'Name' }];
  const records = ['a', 'b', 'c'].map(key => ({ key, name: key.toUpperCase() }));
  const replacement = [{ key: 'a', name: 'New A' }, { key: 'd', name: 'D' }];
  let owner = $state('initial');
  let mounted = $state(true);
  let keys = $state.raw<TableKey[]>([]);
  let events = $state<string[]>([]);
  let changeTypes = $state<string[]>([]);
  const dataSource = $derived(profile.replaceData && owner === 'updated' ? replacement : records);
  const selection = $derived(createSelection(owner, keys));

  /** Includes the label so records with a shared key remain distinguishable in the trace. */
  function describe(rows: Row[]) {
    return rows.map(row => `${row.key}=${row.name}`).join(',') || '-';
  }

  /** Gives each rendered owner its own handlers for the selection and the input. */
  function createSelection(revision: string, selectedRowKeys: TableKey[]): TableRowSelection<Row> {
    /** Includes the owning revision in each observable callback. */
    function record(stage: string, ...args: (string | boolean)[]) {
      events.push([revision, stage, ...args].join(' '));
    }

    /** The first matching callback replaces its owner during the current action. */
    function replace(stage: string) {
      if (revision !== 'initial' || profile.replaceOn !== stage) return;

      /** Can unmount the table from within its own selection callback. */
      function update() {
        owner = 'updated';
        if (profile.unmount) mounted = false;
      }

      if (profile.sync) flushSync(update);
      else update();
    }

    /** Installs equivalent listeners on the row and header inputs. */
    function control(key: string): TableSelectionControlProps {
      return {
        'aria-label': `Choose ${key}`,
        disabled: profile.disableFirst && revision === 'updated' && key === 'a',
        onClick(event) {
          record('click', key, event.currentTarget.checked);
          if (cancelFirstClick && revision === 'initial') event.preventDefault();
          replace('click');
        },
        onChange(event) {
          record('control change', key, event.target.checked);
          changeTypes.push(event.nativeEvent.type);
        }
      };
    }

    return {
      type: profile.radio ? 'radio' : 'checkbox',
      selectedRowKeys,
      getCheckboxProps: row => control(row.key),
      getTitleCheckboxProps: () => control('page'),
      onSelect(row, checked, rows, event) {
        record('select', `${row.key}=${row.name}`, checked, describe(rows), event.type);
        replace('select');
      },
      onChange(next, rows, { type }) {
        record('selection change', type, next.join(',') || '-', describe(rows));
        if (!profile.reject) keys = next;
        replace(type === 'multiple' ? 'multiple' : 'change');
      }
    };
  }
</script>

<section id="table-selection-owner-fixture">
  {#if mounted}
    <Table {dataSource} {columns} pagination={false} rowSelection={selection} />
  {/if}
  <output data-testid="selection-owner-events">{JSON.stringify(events)}</output>
  <output data-testid="selection-owner-change-types">{JSON.stringify(changeTypes)}</output>
</section>
