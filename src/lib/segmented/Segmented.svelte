<script lang="ts" generics="Value extends SegmentedValue = SegmentedValue">
  import '../style/base.css';
  import '../vendor/segmented.css';
  import { onDestroy, tick, untrack } from 'svelte';
  import RenderContent from '../RenderContent.svelte';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { inlineStyleText, mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
  import type { CSSStyle } from '../style/inline-style.types';
  import { normalizeSegmentedOptions, offsetSegmentedValue } from './segmented.engine';
  import { connectFeedbackFocus } from '../feedback.dom';
  import { animateSegmentedThumb } from './segmented.dom';
  import { getSegmentedPrefixCss } from './segmented-prefix.engine';
  import { useDesignTokenContext, useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import Tooltip from '../tooltip/Tooltip.svelte';
  import type {
    SegmentedOption, SegmentedProps, SegmentedValue, SegmentedSemanticSlots
  } from './segmented.types';

  let {
    options,
    value = $bindable<Value | undefined>(),
    value: providedValue,
    defaultValue,
    onChange,
    disabled = false,
    name,
    block = false,
    size,
    orientation,
    vertical = false,
    shape = 'default',
    prefixCls,
    class: className = '',
    rootClassName = '',
    style,
    classNames,
    styles,
    nativeElement = $bindable(),
    ...rest
  }: SegmentedProps<Value> = $props();
  const config = useConfig();
  const designTheme = useDesignTokenContext();
  const componentTheme = useComponentTheme('Segmented');
  const generatedId = $props.id();
  const resets = new Set<ReturnType<typeof setTimeout>>();
  const radios = new Map<Value, HTMLInputElement>();
  let active = true;
  let localValue = $state(untrack(() => {
    if (providedValue !== undefined) return undefined;

    const first = options[0];
    return defaultValue ?? (typeof first === 'object' ? first.value : first);
  }));
  let wasControlled = untrack(() => providedValue !== undefined);
  let selected = $derived(providedValue ?? localValue);
  let items = $derived(normalizeSegmentedOptions(options));
  let nativeName = $derived(name ?? `ant-segmented-${generatedId}`);
  let isVertical = $derived(orientation ? orientation === 'vertical' : vertical);
  let mergedSize = $derived(size ?? config.componentSize);
  let prefix = $derived(config.getPrefixCls('segmented', prefixCls));
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(prefix !== 'ant-segmented');
  let prefixCss = $derived(runtimeStyles && getSegmentedPrefixCss(prefix));
  let info = $derived(
    {
      props: {
        ...rest,
        options,
        value: providedValue,
        defaultValue,
        onChange,
        disabled,
        name: nativeName,
        block,
        size,
        orientation,
        vertical,
        shape,
        prefixCls,
        class: className,
        rootClassName,
        style,
        classNames,
        styles
      }
    }
  );
  let semantics = $derived.by(() => {
    const contextClasses = config.segmented?.classNames;
    const contextStyles = config.segmented?.styles;
    const inheritedClasses = typeof contextClasses === 'function'
      ? contextClasses(info) : contextClasses;
    const inheritedStyles = typeof contextStyles === 'function'
      ? contextStyles(info) : contextStyles;
    const localClasses = typeof classNames === 'function' ? classNames(info) : classNames;
    const localStyles = typeof styles === 'function' ? styles(info) : styles;
    const classes: SegmentedSemanticSlots = {};
    const slots: SegmentedSemanticSlots<CSSStyle> = {};

    for (const slot of ['root', 'item', 'label', 'icon'] as const) {
      classes[slot] = [inheritedClasses?.[slot], localClasses?.[slot]].filter(Boolean).join(' ');
      slots[slot] = mergeInlineStyleLayers(
        inheritedStyles?.[slot],
        slot === 'root' ? config.segmented?.style : undefined,
        localStyles?.[slot],
        slot === 'root' ? style : undefined
      );
    }

    return { classes, styles: slots };
  });
  let classes = $derived(semantics.classes);
  let slotStyles = $derived(semantics.styles);
  let root = $state<HTMLDivElement>();
  let group = $state<HTMLDivElement>();
  let moving = $state(false);
  let previousValue = untrack(() => selected);
  let retainedFocus: HTMLInputElement | undefined;

  $effect.pre(() => {
    const controlled = providedValue !== undefined;
    if (controlled) {
      localValue = undefined;
    }
    else if (wasControlled) {
      // Refresh the bindable value before a new choice repeats a previously cached value.
      untrack(() => value);
    }
    wasControlled = controlled;
  });

  $effect(() => {
    const node = root;
    if (node) {
      return connectFeedbackFocus(node);
    }
  });
  onDestroy(() => {
    active = false;
    radios.clear();
    for (const reset of resets)
      clearTimeout(reset);
  });

  $effect.pre(() => {
    const element = root;
    retainedFocus = undefined;
    if (!element || !items.length) return;

    const scope = element.getRootNode();
    if ('activeElement' in scope) {
      const focused = scope.activeElement;
      retainedFocus = [...radios.values()].find(input => input === focused);
    }
  });

  $effect(() => {
    const input = retainedFocus;
    retainedFocus = undefined;
    if (!items.length || !input?.isConnected || input.disabled) return;

    // Keyed moves can drop focus on the radio. Leave focus chosen by the owner in place.
    const document = input.ownerDocument;
    if (document.activeElement === document.body && input.getClientRects().length) {
      untrack(() => input.focus({ preventScroll: true }));
    }
  });

  $effect(() => {
    const next = selected;
    const previous = previousValue;
    const element = group;
    const currentItems = items;
    // Changing the prefix, axis, or RTL state invalidates the old physical geometry.
    const currentPrefix = prefix;
    const axis = isVertical ? 'vertical' : config.direction;
    previousValue = next;
    if (!element || previous === next) {
      return;
    }

    return untrack(() => {
      if (designTheme.state.token.motion === false) {
        return;
      }

      const nodes = element.querySelectorAll<HTMLElement>('label[data-ant-segmented-item]');
      const from = nodes[currentItems.findIndex(item => item.value === previous)];
      const to = nodes[currentItems.findIndex(item => item.value === next)];
      if (!from || !to) {
        return;
      }

      return animateSegmentedThumb(element, from, to, axis === 'vertical', () => {
        moving = true;
      }, () => {
        moving = false;
      }, currentPrefix);
    });
  });

  function setRoot(node: HTMLDivElement | undefined) {
    // The internal root stays valid when a new prop spread invalidates an unbound ref.
    root = node;
    nativeElement = node;
  }

  function registerRadio(input: HTMLInputElement, optionValue: Value) {
    radios.set(optionValue, input);
    return () => {
      if (radios.get(optionValue) === input) radios.delete(optionValue);
    };
  }

  function reconcileChecked() {
    const selection = selected;
    for (const [optionValue, input] of radios) {
      const checked = optionValue === selection;
      if (input.checked !== checked) input.checked = checked;
    }
  }

  function choose(next: Value) {
    if (!active
      || disabled
      || next === selected
      || !items.some(item => item.value === next
        && !item.disabled)) {
      return;
    }

    const uncontrolled = providedValue === undefined;
    const notify = onChange;
    value = next;
    // Local selection survives prop updates. A function binding may refuse the write or unmount.
    if (active && uncontrolled && providedValue === undefined && value === next) {
      localValue = next;
    }
    notify?.(next);
  }

  function handleChange(next: Value) {
    choose(next);

    // Native activation checks the requested radio before the owner responds to the change.
    if (active && selected !== next) reconcileChecked();
  }

  async function handleKey(event: KeyboardEvent) {
    if (event.defaultPrevented
      || disabled
      || !['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].includes(
        event.key
      )) {
      return;
    }

    event.preventDefault();
    const next = offsetSegmentedValue(
      items,
      selected,
      event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1
    );
    if (next === undefined) {
      return;
    }

    const element = root;
    choose(next);
    await tick();
    if (active && element?.isConnected && element === root) {
      radios.get(next)?.focus();
    }
  }

  function handleReset(event: Event) {
    const element = root;
    if (!element || ![...radios.values()].some(input => input.form === event.target)) {
      return;
    }

    const reset = setTimeout(() => {
      resets.delete(reset);
      if (!active || !element.isConnected || element !== root) {
        return;
      }

      reconcileChecked();
    }, 0);
    resets.add(reset);
  }
</script>

<style>
  [data-ant-segmented] {
    --ant-segmented-track-bg: var(--ant-color-bg-layout);
    --ant-segmented-item-color: var(--ant-color-text-label);
    --ant-segmented-item-hover-color: var(--ant-color-text);
    --ant-segmented-item-hover-bg: var(--ant-color-fill-secondary);
    --ant-segmented-item-selected-bg: var(--ant-color-bg-elevated);
    --ant-segmented-item-active-bg: var(--ant-color-fill);
    --ant-segmented-item-selected-color: var(--ant-color-text);
  }
  [data-ant-segmented-item]:has(input:focus-visible) {
    outline: var(--ant-line-width-focus) solid var(--ant-color-primary-border);
    outline-offset: 1px;
  }
  [data-ant-segmented-group]:has(> :global([data-ant-segmented-thumb])) [data-ant-segmented-item]:not([data-ant-segmented-item-disabled])::after { background-color: transparent; }
  @media (prefers-reduced-motion: reduce) { [data-ant-segmented], [data-ant-segmented-item], [data-ant-segmented-item]::after { transition: none; } }
</style>

<svelte:document onreset={handleReset} />

{#snippet optionNode(item: SegmentedOption<Value>)}
  {@const hasIcon = Boolean(item.icon)}
  {@const hasLabel = item.label !== undefined && item.label !== null
    && item.label !== false && item.label !== ''}
  <label data-ant-segmented-item data-ant-segmented-item-disabled={disabled || item.disabled || undefined}
    class={[
      `${prefix}-item`,
      item.value === selected && !moving && `${prefix}-item-selected`,
      item.value === selected && `${prefix}-item-selected-text`,
      (disabled || item.disabled) && `${prefix}-item-disabled`,
      item.class,
      classes.item
    ]} style={inlineStyleText(slotStyles.item) || undefined}>
    <input type="radio" class={`${prefix}-item-input`} name={nativeName} checked={item.value === selected} disabled={disabled || item.disabled} aria-label={item['aria-label']
        ?? (hasIcon && (!hasLabel || item.label === true)
          ? item.title
          : undefined)} {@attach node => registerRadio(node, item.value)}
      onchange={() => handleChange(item.value)} onkeydown={handleKey} />
    <div class={[`${prefix}-item-label`, classes.label]} title={item.title}
      style={inlineStyleText(slotStyles.label) || undefined}>
      <!-- CSS margin sets the icon-to-label spacing. A text space changes the original width. -->
      {#if hasIcon}<span class={[`${prefix}-item-icon`, classes.icon]}
        style={inlineStyleText(slotStyles.icon) || undefined} aria-hidden="true"><RenderContent
        value={item.icon} /></span>{/if}{#if hasIcon && hasLabel}
        <span><RenderContent value={item.label} /></span>
      {:else}<RenderContent value={item.label} />{/if}
    </div>
  </label>
{/snippet}

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`segmented-prefix:${prefix}`} />{/if}<div {...rest} bind:this={() => root, setRoot} data-ant-segmented
  data-ant-segmented-prefix={hasCustomPrefix ? prefix : undefined} role="radiogroup" aria-label={rest['aria-label']
    ?? (rest['aria-labelledby']
      ? undefined
      : 'segmented control')}
  aria-orientation={isVertical ? 'vertical' : 'horizontal'} tabindex={rest.tabindex ?? (disabled ? undefined : 0)} dir={config.direction}
  class={[
      prefix,
      'ant-segmented-css-var',
      componentTheme.className,
      disabled && `${prefix}-disabled`,
      block && `${prefix}-block`,
      isVertical && `${prefix}-vertical`,
      config.direction === 'rtl' && `${prefix}-rtl`,
      mergedSize === 'small' && `${prefix}-sm`,
      mergedSize === 'large' && `${prefix}-lg`,
      shape === 'round' && `${prefix}-shape-round`,
      className,
      rootClassName,
      config.segmented?.class,
      classes.root
    ]}
  style={inlineStyleText(componentTheme.style, slotStyles.root)}>
  <div class={`${prefix}-group`} data-ant-segmented-group bind:this={group}>
    {#each items as item (item.value)}
      {#if item.tooltip}
        <Tooltip {...(typeof item.tooltip === 'string'
            ? { title: item.tooltip }
            : item.tooltip)}
          class={`${prefix}-tooltip-item ${typeof item.tooltip === 'object'
              ? item.tooltip.class ?? ''
              : ''}`}
          style={`display:contents;${typeof item.tooltip === 'object'
              ? item.tooltip.style ?? ''
              : ''}`}>
          {@render optionNode(item)}
        </Tooltip>
      {:else}{@render optionNode(item)}{/if}
    {/each}
  </div>
</div>
