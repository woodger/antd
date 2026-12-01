<script lang="ts">
  import {
    AvatarGroup, FloatButton, Form, FormItem, Menu, Rate, Segmented, Table, type TooltipProps
  } from '@woodger/antd';
  import type { OverlayContainerDelegate } from './overlay-container-presets';

  let { component, opened, localOptions, formDefaults }: {
    component: OverlayContainerDelegate;
    opened: boolean;
    localOptions: Pick<TooltipProps, 'getPopupContainer' | 'getTooltipContainer'>;
    formDefaults?: boolean;
  } = $props();

  const tooltip = $derived({
    ...localOptions,
    open: opened,
    title: 'Container tooltip',
    mouseEnterDelay: 0
  });
</script>

<div data-overlay-delegate={component}>
  {#if component === 'avatar-group'}
    <AvatarGroup items={[
      { key: 'a', label: 'A', text: 'A' }, { key: 'b', label: 'B', text: 'B' }
    ]} max={{ count: 1, popover: { ...localOptions, open: opened, trigger: 'click' } }} />
  {:else if component === 'float-button'}
    <FloatButton {tooltip} content="Overlay trigger" />
  {:else if component === 'form-item'}
    <Form tooltip={formDefaults ? tooltip : undefined}>
      <FormItem label="Caption" tooltip={formDefaults ? {} : tooltip}>
        <input aria-label="Field" />
      </FormItem>
    </Form>
  {:else if component === 'menu-item'}
    <Menu mode="inline" inlineCollapsed {tooltip} items={[{ key: 'item', label: 'Overlay trigger' }]} />
  {:else if component === 'rate'}
    <Rate count={1} tooltips={[tooltip]} />
  {:else if component === 'segmented'}
    <Segmented options={[{ label: 'Overlay trigger', value: 'item', tooltip }]} />
  {:else}
    <Table pagination={false} dataSource={[{ key: 'record', name: 'Record' }]} columns={[{
      key: 'name',
      title: 'Overlay column',
      dataIndex: 'name',
      sorter: (left, right) => left.name.localeCompare(right.name),
      showSorterTooltip: { ...tooltip, target: component === 'table-sorter' ? 'full-header' : 'sorter-icon' }
    }]} />
  {/if}
</div>
