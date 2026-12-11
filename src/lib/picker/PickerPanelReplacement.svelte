<script lang="ts" generics="DateType extends object">
  // Gives the custom panel the same cell renderer and navigation icons.
  import RenderContent from '../RenderContent.svelte';
  import type { DatePickerPanel, DatePickerPanelContext } from './picker-components.types';
  import type { DatePickerProps } from './date-picker.types';
  import type { TimePickerProps } from './time-picker.types';

  let { panel, context, prefixCls, dateCell, timeCell }: {
    panel: DatePickerPanel<DateType>;
    context: Omit<DatePickerPanelContext<DateType>, 'cellRender' | 'prefixCls'>;
    prefixCls: string;
    dateCell?: DatePickerProps<DateType>['cellRender'];
    timeCell?: TimePickerProps<'time', DateType>['cellRender'];
  } = $props();
</script>

{#snippet cellRender(
  value: Parameters<DatePickerPanelContext<DateType>['cellRender']>[0],
  info: Parameters<DatePickerPanelContext<DateType>['cellRender']>[1]
)}
  {#if typeof dateCell === 'function'}
    {@render dateCell(value, info)}
  {:else if dateCell}
    <RenderContent value={dateCell.render(value, info)} />
  {:else if timeCell && typeof value !== 'object' && info.type === 'time' && info.subType}
    {@const timeInfo = { ...info, type: 'time' as const, subType: info.subType }}
    {#if typeof timeCell === 'function'}{@render timeCell(value, timeInfo)}
    {:else}<RenderContent value={timeCell.render(value, timeInfo)} />{/if}
  {:else}
    {@render info.originNode()}
  {/if}
{/snippet}
{#snippet prevIcon()}<span class={`${prefixCls}-prev-icon`}></span>{/snippet}
{#snippet nextIcon()}<span class={`${prefixCls}-next-icon`}></span>{/snippet}
{#snippet superPrevIcon()}<span class={`${prefixCls}-super-prev-icon`}></span>{/snippet}
{#snippet superNextIcon()}<span class={`${prefixCls}-super-next-icon`}></span>{/snippet}

{@render panel({
  ...context,
  prefixCls,
  prevIcon: context.prevIcon === undefined ? prevIcon : context.prevIcon,
  nextIcon: context.nextIcon === undefined ? nextIcon : context.nextIcon,
  superPrevIcon: context.superPrevIcon === undefined ? superPrevIcon : context.superPrevIcon,
  superNextIcon: context.superNextIcon === undefined ? superNextIcon : context.superNextIcon,
  cellRender
})}
