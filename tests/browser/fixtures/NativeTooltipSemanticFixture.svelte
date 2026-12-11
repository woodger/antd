<script lang="ts">
  import { ConfigProvider, Menu, Table } from '@woodger/antd';
  import type { TableColumn, TableSorterTooltipProps, TooltipSemanticProps } from '@woodger/antd';
  import {
    readNativeTooltipProps, type NativeTooltipProfile
  } from '../tooltip/native-tooltip-semantics-driver';

  let { profile, onSemantic }: {
    profile: NativeTooltipProfile;
    onSemantic: (name: string, props: ReturnType<typeof readNativeTooltipProps>) => void;
  } = $props();
  const dataSource = [{ key: 1, score: 3 }, { key: 2, score: 5 }];
  type Score = (typeof dataSource)[number];
  let changed = $state(false);
  let open = $state<boolean>();
  let collapsed = $state(false);
  const title = $derived(changed ? 'Updated owner hint' : 'Initial owner hint');
  const common = $derived({
    title, overlay: 'Displayed tooltip content', open, trigger: [] as const, mouseEnterDelay: 0,
    classNames: localClasses, styles: localStyles
  });
  const sorterTooltip = $derived<TableSorterTooltipProps>({
    ...common,
    target: profile === 'table-icon' ? 'sorter-icon' : 'full-header',
    getPopupContainer: getContainer
  });
  const columns: TableColumn<Score>[] = [{
    key: 'score',
    dataIndex: 'score',
    title: 'Score',
    sorter: (left, right) => left.score - right.score
  }];
  const items = [{ key: 'item', label: 'Warehouse' }];

  /** Resolves the configured container on the client. */
  function getContainer() {
    return document.body;
  }

  /** Supplies a class shared by all tooltips under the provider. */
  function providerClasses({ props }: { props: TooltipSemanticProps; }) {
    onSemantic('providerClasses', readNativeTooltipProps(props, getContainer));
    return { root: 'native-tooltip-probe probe-provider' };
  }

  /** Leaves one provider style in place when the owner overrides the width. */
  function providerStyles({ props }: { props: TooltipSemanticProps; }) {
    onSemantic('providerStyles', readNativeTooltipProps(props, getContainer));
    return { root: {
      outlineWidth: '1px',
      outlineStyle: 'solid'
    } };
  }

  /** Uses the authored title to select the owner's class. */
  function localClasses({ props }: { props: TooltipSemanticProps; }) {
    onSemantic('localClasses', readNativeTooltipProps(props, getContainer));
    return { root: props.title === 'Updated owner hint' ? 'probe-updated' : 'probe-initial' };
  }

  /** Uses the same authored value in the inline style callback. */
  function localStyles({ props }: { props: TooltipSemanticProps; }) {
    onSemantic('localStyles', readNativeTooltipProps(props, getContainer));
    return { root: { outlineWidth: props.title === 'Updated owner hint' ? '5px' : '3px' } };
  }
</script>

<ConfigProvider theme={{ token: { motion: false } }} tooltip={{ arrow: false, mouseLeaveDelay: 0.35,
  classNames: providerClasses, styles: providerStyles }}>
  <button id="native-tooltip-change" type="button" onclick={() => changed = !changed}>Change hint</button>
  <button id="native-tooltip-open" type="button" onclick={() => open = true}>Show hint</button>
  <section id="native-tooltip-owner">
    {#if profile === 'menu'}
      <button id="native-tooltip-collapse" type="button" onclick={() => collapsed = true}>Collapse</button>
      <Menu {items} mode="inline" inlineCollapsed={collapsed}
        tooltip={{ ...common, getTooltipContainer: getContainer }} />
    {:else}
      <Table {columns} {dataSource} pagination={false} showSorterTooltip={sorterTooltip} />
    {/if}
  </section>
</ConfigProvider>
