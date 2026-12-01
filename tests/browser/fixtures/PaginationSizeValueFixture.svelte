<script module lang="ts">
  type SizeChanger = boolean | 'empty' | 'provider' | 'local' | 'disabled' | 'enabled'
    | 'clear' | 'no-options' | 'strings' | 'mapped' | 'mapped-provider' | 'mapped-invalid'
    | 'labeled' | 'labeled-mapped' | 'labeled-mapped-provider';

  export interface PaginationSizeValueCase {
    id: string;
    context?: SizeChanger;
    local?: SizeChanger;
    total?: number;
    threshold?: number;
    contextThreshold?: number;
    simple?: boolean | { readOnly: boolean; };
    controlled?: boolean;
    disabled?: boolean;
    search?: string;
    choose?: string;
  }
</script>

<script lang="ts">
  import { ConfigProvider, Pagination, enUS, type PaginationSizeChangerProps } from '@woodger/antd';

  let { profile }: { profile: PaginationSizeValueCase; } = $props();

  const theme = { token: { motion: false } };
  const defaults = [10, 20, 50];
  const provider = $derived({
    showSizeChanger: selectProps(profile.context),
    totalBoundaryShowSizeChanger: profile.contextThreshold
  });
  const local = $derived(selectProps(profile.local));
  let events = $state<unknown[][]>([]);
  let size = $state<number>();

  /** Both records exercise labels and callbacks through the same public Select props. */
  function selectProps(name: SizeChanger | undefined): boolean | PaginationSizeChangerProps | undefined {
    if (name === 'empty') return {};
    if (typeof name !== 'string') return name;

    const inherited = name.endsWith('provider');
    const prefix = inherited ? 'Provider' : 'Local';
    const mapped = name.includes('mapped');
    const labeled = name.startsWith('labeled');
    const stringKeys = name === 'strings';
    const options = [
      { value: stringKeys ? '10' : 10, label: `${prefix} ten` },
      { value: stringKeys ? '20' : 20, label: `${prefix} twenty` }
    ];
    const rows = options.map(({ value, label }) => ({
      size: name === 'mapped-invalid' && value === 20 ? 'unavailable' : String(value), caption: label
    }));
    const disabled = name === 'disabled' ? { disabled: true }
      : name === 'enabled' ? { disabled: false } : {};

    return {
      options: name === 'no-options' ? [] : mapped ? rows : options,
      fieldNames: mapped ? { value: 'size', label: 'caption' } : undefined,
      ...disabled,
      ...(labeled ? { labelInValue: true } : {}),
      'aria-label': inherited ? 'Provider size' : 'Local size',
      class: inherited ? 'provider-control' : 'local-control',
      ...(name === 'clear' ? { allowClear: true } : {}),
      ...(profile.search && {
        showSearch: { optionFilterProp: mapped ? 'caption' : 'label', onSearch: reportSearch }
      }),
      onOpenChange: reportOpen,
      onSelect: reportSelect,
      onValueChange: reportValue,
      onChange: reportSelectChange,
      onClear: reportClear,
      onActive: mapped ? reportActive : undefined
    };
  }

  function reportSearch(value: string) {
    events.push(['search', value]);
  }

  function reportOpen(open: boolean) {
    events.push(['open', open]);
  }

  function reportActive(value: number | null) {
    events.push(['active', value]);
  }

  function reportValue(value: number | undefined) {
    events.push(['value', value]);
  }

  function reportSelect(value: number, option: unknown) {
    events.push(['select', value, option]);
  }

  function reportSelectChange(value: number, option: unknown) {
    events.push(['select-change', value, option]);
  }

  function reportClear() {
    events.push(['clear']);
  }

  function reportSize(current: number, size: number) {
    events.push(['size', current, size]);
  }

  function reportPagerChange(current: number, size: number) {
    events.push(['pager-change', current, size]);
  }

  /** A held owner may reject a size request while the pager's current page is uncontrolled. */
  function readSize() {
    return profile.controlled ? 10 : size;
  }

  /** Only uncontrolled examples accept the new size through the binding. */
  function acceptSize(value: number | undefined) {
    if (!profile.controlled) size = value;
  }
</script>

<ConfigProvider locale={enUS} {theme} pagination={provider}>
  <main>
    <Pagination class="probe-pager" defaultCurrent={4} total={profile.total ?? 200}
      totalBoundaryShowSizeChanger={profile.threshold} simple={profile.simple}
      disabled={profile.disabled} pageSizeOptions={defaults} showSizeChanger={local}
      onShowSizeChange={reportSize} onChange={reportPagerChange} bind:pageSize={readSize, acceptSize}>
      {#snippet showTotal(total, [start, end])}
        <span data-probe-range>{start}-{end}/{total}</span>
      {/snippet}
    </Pagination>
    <output id="probe-events">{JSON.stringify(events)}</output>
  </main>
</ConfigProvider>
