<script module lang="ts">
  export type { TransferProps } from './transfer.types';
</script>

<script lang="ts" generics="RecordType extends object = TransferItem">
  import '../style/base.css';
  import './transfer.css';
  // Manages selection, search, and transfer between two lists. Each list sees its own view of the
  // current keys.
  import { onDestroy, untrack } from 'svelte';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { getTransferPrefixCss } from './transfer-prefix.engine';
  import { useConfig } from '../config-provider/config-context';
  import { defaultIconPrefix } from '../icon/icon-prefix.engine';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { provideFormField, useForm, useFormField } from '../form/form-context';
  import { useFormItemStatusContext } from '../form/form-item-status';
  import { useFormFeedback } from '../form/form-feedback-context';
  import { inlineStyleText, mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
  import {
    transferData, transferDisabled, transferKey, transferMove, transferRecords,
    transferSelectAll, transferSelection, transferSelectRange
  } from './transfer.engine';
  import { resolveTransferSectionStyles, transferSectionKeys } from './transfer-style.engine';
  import { transferRuRU } from './transfer.locale';
  import TransferSection from './TransferSection.svelte';
  import TransferOperation from './TransferOperation.svelte';
  import Empty from '../empty/Empty.svelte';
  import DefaultRenderEmpty from '../empty/DefaultRenderEmpty.svelte';
  import type {
    TransferDirection, TransferItem, TransferKey, TransferSectionInput, TransferProps,
    TransferSemanticValue, TransferSlots, TransferSectionSlots
  } from './transfer.types';

  let { nativeElement = $bindable(), ...props }: TransferProps<RecordType> = $props();
  const config = useConfig();
  const componentTheme = useComponentTheme('Transfer');
  const form = useForm();
  const field = useFormField(() => nativeElement);
  const itemStatus = useFormItemStatusContext();
  const feedback = useFormFeedback();
  // Utility checkboxes and search controls do not register as separate fields in the outer FormItem.
  provideFormField(field ? {
    get disabled() {
      return field.disabled;
    },
    get status() {
      return field.status;
    },
    get invalid() {
      return field.invalid;
    },
    required: false,
    describedBy: undefined,
    onBlur() {
      field.onBlur();
    }
  } : undefined);
  let localSelected = $state<TransferKey[]>([]);
  let wasControlled = untrack(() => props.selectedKeys !== undefined);
  const anchors: Record<TransferDirection, number | null> = { left: null, right: null };
  const previousKeys: Record<TransferDirection, TransferKey[]> = { left: [], right: [] };
  let prefix = $derived(config.getPrefixCls('transfer', props.prefixCls));
  let rootPrefix = $derived(config.getPrefixCls());
  const runtimeStyles = useRuntimeStyles();
  const iconPrefix = $derived(config.iconPrefixCls === defaultIconPrefix
    ? undefined : config.iconPrefixCls);
  let prefixCss = $derived(runtimeStyles && getTransferPrefixCss(prefix, rootPrefix, iconPrefix));
  let prefixStyleScope = $derived(`transfer-prefix:${prefix}:${rootPrefix}`
    + (iconPrefix === undefined ? '' : `:${iconPrefix}`));
  let disabled = $derived(props.disabled ?? form?.disabled ?? config.componentDisabled);
  let status = $derived(props.status || ('status' in itemStatus ? itemStatus.status : field?.status));
  let keyedRecords = $derived(transferRecords(props.dataSource ?? [], props.rowKey));
  let data = $derived(transferData(keyedRecords, props.targetKeys ?? []));
  let selected = $derived(props.selectedKeys ?? localSelected);
  let sourceSelected = $derived(transferSelection(selected, data.left));
  let targetSelected = $derived(transferSelection(selected, data.right));
  let selectionState = $derived({
    source: sourceSelected,
    target: targetSelected,
    notify: props.onSelectChange
  });
  let lastRenderedSelection = untrack(() => selectionState);
  let active = true;
  let keysSignature = $derived(JSON.stringify([data.left, data.right].map(records =>
    [...new Set(records.map(transferKey))].map(key => [typeof key, String(key)]))));
  let semanticInfo = $derived({ props: { ...props, nativeElement, disabled } });
  let contextClasses = $derived(resolveSlots(config.transfer?.classNames));
  let localClasses = $derived(resolveSlots(props.classNames));
  let contextStyles = $derived(resolveSlots(config.transfer?.styles));
  let localStyles = $derived(resolveSlots(props.styles));
  let classes = $derived({
    root: join([contextClasses.root, localClasses.root], ' '),
    actions: join([contextClasses.actions, localClasses.actions], ' ')
  });
  let rootStyle = $derived(inlineStyleText(
    componentTheme.style,
    contextStyles.root,
    config.transfer?.style,
    localStyles.root,
    props.style
  ) || undefined);
  let actionsStyle = $derived(
    mergeInlineStyleLayers(contextStyles.actions, localStyles.actions) || undefined
  );
  let contextEmpty = $derived(config.renderEmpty?.('Transfer'));
  let locale = $derived({ ...transferRuRU, ...config.locale.transfer,
    notFoundContent: contextEmpty || defaultEmpty, ...props.locale });
  let titles = $derived(props.titles ?? locale.titles ?? []);
  let icon = $derived(props.selectionsIcon ?? config.transfer?.selectionsIcon);
  let actions = $derived(props.actions ?? []);
  let rightActive = $derived(data.left.some(item =>
    sourceSelected.includes(transferKey(item)) && !transferDisabled(item)));
  let leftActive = $derived(data.right.some(item =>
    targetSelected.includes(transferKey(item)) && !transferDisabled(item)));
  let source = $derived(listProps('left'));
  let target = $derived(listProps('right'));
  let attributes = $derived(Object.fromEntries(Object.entries(props).filter(([key]) =>
    key.startsWith('aria-') || key.startsWith('data-'))));
  let moveToRight = $derived(createMove('right'));
  let moveToLeft = $derived(createMove('left'));

  $effect(() => {
    const controlled = props.selectedKeys;

    if (controlled !== undefined) {
      localSelected = [...controlled];
    }
    else if (wasControlled) localSelected = [];

    wasControlled = controlled !== undefined;
  });

  $effect(() => {
    void keysSignature;
    untrack(() => {
      localSelected = [...sourceSelected, ...targetSelected];
    });
  });

  $effect(() => {
    // A custom action can remove Transfer before the initiating move notifies its selection.
    lastRenderedSelection = selectionState;
  });

  onDestroy(() => { active = false; });

  function join(parts: (string | undefined | null)[], separator: string) {
    return parts.filter(Boolean).join(separator) || undefined;
  }

  function resolveSlots<Value>(
    value: TransferSemanticValue<Value> | undefined
  ): TransferSlots<Value> {
    return (typeof value === 'function' ? value(semanticInfo) : value) ?? {};
  }

  function sectionClasses(side: 'source' | 'target'): TransferSectionSlots<string> {
    const contextSide = contextClasses[side];
    const localSide = localClasses[side];

    return Object.fromEntries(transferSectionKeys.map(key => [key, join([
      contextClasses[key], localClasses[key], contextSide?.[key], localSide?.[key]
    ], ' ')]));
  }

  function listProps(direction: TransferDirection): TransferSectionInput<RecordType> {
    const left = direction === 'left';
    const side = left ? 'source' : 'target';

    return {
      ...locale,
      prefixCls: prefix,
      direction: config.direction === 'rtl' ? left ? 'right' : 'left' : direction,
      disabled,
      dataSource: left ? data.left : data.right,
      checkedKeys: left ? sourceSelected : targetSelected,
      titleText: titles[left ? 0 : 1],
      render: props.render,
      filterOption: props.filterOption,
      showSearch: props.showSearch,
      showSelectAll: props.showSelectAll,
      showRemove: !left && props.oneWay,
      selectAllLabel: props.selectAllLabels?.[left ? 0 : 1],
      pagination: !props.children && props.pagination,
      selectionsIcon: icon,
      classNames: sectionClasses(side),
      styles: resolveTransferSectionStyles(contextStyles, localStyles, side),
      footer: props.footer,
      renderList: props.children,
      onItemSelect: (key, check, event, items) => select(direction, key, check, event, items),
      onItemSelectAll: (keys, check) => selectAll(direction, keys, check),
      onItemRemove: left ? undefined : remove,
      onScroll: event => props.onScroll?.(direction, event),
      handleFilter: event => search(direction, event.currentTarget.value),
      handleClear: () => search(direction, '')
    };
  }

  function updateSelection(direction: TransferDirection, next: TransferKey[], individual = false) {
    const left = direction === 'left' ? next : sourceSelected;
    const right = direction === 'right' ? next : targetSelected;
    const updateLocal = !individual || props.selectedKeys === undefined;
    props.onSelectChange?.([...left], [...right]);

    if (active && updateLocal) {
      // A synchronous owner update can repartition the opposite side before local state is set.
      localSelected = direction === 'left'
        ? [...next, ...targetSelected]
        : [...sourceSelected, ...next];
    }
  }

  function clearSelection(direction: TransferDirection, notifyEmpty = true) {
    const selection = active ? selectionState : lastRenderedSelection;
    const { source: selectedSource, target: selectedTarget, notify } = selection;
    const cleared = direction === 'left' ? selectedSource : selectedTarget;
    const left = direction === 'left' ? [] : selectedSource;
    const right = direction === 'right' ? [] : selectedTarget;

    if (active) localSelected = [...left, ...right];
    if (notifyEmpty || cleared.length) notify?.([...left], [...right]);
  }

  function select(
    direction: TransferDirection,
    key: TransferKey,
    check: boolean,
    event?: MouseEvent,
    filtered?: RecordType[]
  ) {
    const holder = direction === 'left' ? sourceSelected : targetSelected;
    const records = filtered ?? (direction === 'left' ? data.left : data.right);
    const keys = records.filter(item => !transferDisabled(item)).map(transferKey);
    const index = keys.indexOf(key);
    const same = keys.length === previousKeys[direction].length
      && keys.every((key, index) => key === previousKeys[direction][index]);
    previousKeys[direction] = keys;
    let next: TransferKey[];

    if (event?.shiftKey && holder.length > 0 && same) {
      const range = transferSelectRange(holder, keys, anchors[direction], index);
      next = range.selected;
      anchors[direction] = range.anchor;
    }
    else {
      const single = new Set(holder);
      single.delete(key);
      anchors[direction] = null;

      if (check) {
        single.add(key);
        anchors[direction] = index;
      }

      next = [...single];
    }

    updateSelection(direction, next, true);
  }

  function selectAll(
    direction: TransferDirection,
    keys: readonly TransferKey[],
    check: boolean | 'replace'
  ) {
    updateSelection(direction, transferSelectAll(
      direction === 'left' ? sourceSelected : targetSelected, keys, check
    ));
    anchors[direction] = null;
  }

  function createMove(direction: TransferDirection) {
    const from = direction === 'right' ? 'left' : 'right';
    const selectedForMove = from === 'left' ? sourceSelected : targetSelected;
    const records = keyedRecords;
    const targetKeys = props.targetKeys ?? [];
    const notify = props.onChange;

    return () => {
      const result = transferMove(targetKeys, selectedForMove, records, direction);
      clearSelection(from);
      notify?.(result.targetKeys, direction, result.moveKeys);
      anchors[direction] = null;
    };
  }

  function remove(keys: readonly TransferKey[]) {
    const moveKeys = [...keys];
    const removed = new Set(moveKeys);
    const targets = props.targetKeys ?? [];
    const nextTargets = targets.filter(key => !removed.has(key));
    const notify = props.onChange;

    clearSelection('right', false);
    notify?.(nextTargets, 'left', moveKeys);
  }

  function search(direction: TransferDirection, value: string) {
    anchors[direction] = null;
    props.onSearch?.(direction, value);
  }
</script>

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={prefixStyleScope} />{/if}<div {...attributes} bind:this={nativeElement}
  data-ant-transfer-prefix={prefix} data-ant-transfer-root-prefix={rootPrefix}
  data-ant-transfer-icon-prefix={iconPrefix}
  aria-invalid={field?.invalid || attributes['aria-invalid'] || undefined}
  aria-describedby={[attributes['aria-describedby'], field?.describedBy]
    .filter(Boolean).join(' ') || undefined}
  class={[prefix, 'ant-transfer-css-var', componentTheme.className, disabled && `${prefix}-disabled`,
    config.direction === 'rtl' && `${prefix}-rtl`, props.children && `${prefix}-customize-list`,
    feedback.hasFeedback && `${prefix}-has-feedback`,
    status && `${prefix}-status-${status}`, config.transfer?.class, props.class,
    props.rootClassName, classes.root]} style={rootStyle}>
  <TransferSection section={source} />
  <TransferOperation
    class={join([`${prefix}-actions`, classes.actions], ' ')}
    style={actionsStyle}
    {actions}
    {disabled}
    {leftActive}
    {rightActive}
    direction={config.direction}
    oneWay={props.oneWay}
    {moveToRight}
    {moveToLeft}
  />
  <TransferSection section={target} />
</div>

{#snippet defaultEmpty()}
  {#if config.renderEmpty}<DefaultRenderEmpty componentName="Transfer" />
  {:else}<Empty image="simple" />{/if}
{/snippet}
