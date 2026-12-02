<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Transfer, enUS } from '@woodger/antd';
  import type { TransferActionInfo, TransferDirection, TransferKey, TransferProps } from '@woodger/antd';
  import source from '../../reference/ant-design-transfer-owner-reference.json' with { type: 'json' };

  type RecordType = (typeof source.records)[number];
  type Entry = ['select', number, TransferKey[], TransferKey[]]
    | ['change', number, TransferKey[], TransferDirection, TransferKey[]]
    | ['action', number, boolean];
  interface Owner {
    revision: number;
    targets: TransferKey[];
    selected: TransferKey[] | null;
    notify: boolean;
    oneWay: boolean;
    disabled: boolean;
    mounted: boolean;
  }
  interface OwnerUpdate extends Partial<Omit<Owner, 'revision'>> {
    phase: string;
    whenSelected?: TransferKey;
  }

  const query = new URLSearchParams(globalThis.location?.search);
  const profile = source.profiles.find(entry => entry.scenario.id === query.get('profile'));
  const { scenario } = profile ?? source.profiles[0];
  const theme = { token: { motion: false } };
  let owner = $state.raw<Owner>({
    revision: 0,
    targets: scenario.targets ?? source.defaultTargets,
    selected: scenario.selected ?? null,
    notify: scenario.notify ?? true,
    oneWay: scenario.oneWay ?? false,
    disabled: false,
    mounted: true
  });
  let events = $state<Entry[]>([]);

  const settings = $derived.by(() => {
    const revision = owner.revision;
    return {
      dataSource: source.records,
      targetKeys: owner.targets,
      selectedKeys: owner.selected ?? undefined,
      render: record => record.title,
      onSelectChange: (left, right) => {
        events.push(['select', revision, [...left], [...right]]);
        revise('select', revision, [...left, ...right]);
      },
      onChange: owner.notify
        ? (targets, direction, moved) => {
          events.push(['change', revision, [...targets], direction, [...moved]]);
          if (scenario.accept) owner = { ...owner, targets: [...targets] };
        }
        : undefined,
      disabled: owner.disabled,
      oneWay: owner.oneWay,
      pagination: scenario.pageSize ? { pageSize: scenario.pageSize } : undefined,
      showSearch: scenario.search,
      actions: scenario.custom ? [{
        children: customButton,
        onClick: event => customClick(revision, event)
      }] : undefined
    } satisfies TransferProps<RecordType>;
  });

  /** Lets a consumer commit new props before the action's callback returns. */
  function revise(phase: 'select' | 'action', revision: number, selection: TransferKey[] = []) {
    const update: OwnerUpdate | undefined = scenario.updates?.[revision];
    if (update?.phase !== phase) return;
    const { phase: _phase, whenSelected, ...changes } = update;
    if (whenSelected !== undefined && !selection.includes(whenSelected)) return;

    flushSync(() => { owner = { ...owner, ...changes, revision: revision + 1 }; });
  }

  /** Exercises the original move after the action updates or removes its Transfer. */
  function customClick(revision: number, event: MouseEvent) {
    if (scenario.prevent) event.preventDefault();
    events.push(['action', revision, event.defaultPrevented]);
    revise('action', revision);
    if (scenario.detachAfterAction) {
      flushSync(() => { owner = { ...owner, mounted: false }; });
    }
  }
</script>

{#snippet customButton({ disabled, onClick }: TransferActionInfo)}
  <button type="button" {disabled} onclick={onClick}>Custom move</button>
{/snippet}

<section id="transfer-owner-fixture">
  <ConfigProvider {theme} locale={enUS}>
    <div id="owner-transfer-host">{#if owner.mounted}<Transfer {...settings} />{/if}</div>
  </ConfigProvider>
  <button type="button" onclick={() => { owner = { ...owner, oneWay: true }; }}>One way</button>
  <output id="owner-transfer-state">{JSON.stringify(owner)}</output>
  <output id="owner-transfer-events">{JSON.stringify(events)}</output>
</section>
