<script module lang="ts">
  export type { SwitchProps } from './switch.types';
</script>

<script lang="ts">
  import '../style/base.css';
  import './switch.css';
  import '../vendor/wave.css';
  // Connects native accessibility and toggling to the current checked state. The form and keyboard
  // use the same element.
  import { onDestroy, onMount, untrack } from 'svelte';
  import { useConfig } from '../config-provider/config-context';
  import { defaultIconPrefix, prefixedIconClass } from '../icon/icon-prefix.engine';
  import { loadingIconPath } from '../icon/outline-icon-paths';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { useWave } from '../wave/wave.svelte';
  import { createBoundValue } from '../bound-value.model.svelte';
  import { useForm, useFormField } from '../form/form-context';
  import { getSwitchPrefixCss } from './switch-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import RenderContent from '../RenderContent.svelte';
  import type { SwitchEvent, SwitchProps } from './switch.types';

  let {
    checked: providedChecked,
    value: providedValue,
    checked = $bindable<boolean | undefined>(),
    value = $bindable<boolean | undefined>(),
    nativeElement = $bindable(),
    ref = $bindable(),
    ...props
  }: SwitchProps = $props();

  const config = useConfig();
  const componentTheme = useComponentTheme('Switch');
  const wave = useWave('Switch', () => resolvedDisabled);
  const form = useForm();
  let control = $state<HTMLButtonElement>();
  const field = useFormField(() => control);
  const initialDefault = untrack(() => props.defaultChecked ?? props.defaultValue ?? false);
  const resets = new Set<ReturnType<typeof setTimeout>>();
  let alive = true;
  const checkedState = createBoundValue({
    initialValue: initialDefault,
    readProvided: () => providedChecked ?? providedValue ?? undefined,
    readBinding: () => checked,
    writeBinding: writeCheckedBinding,
    isActive: () => alive
  });
  let prefix = $derived(config.getPrefixCls('switch', props.prefixCls));
  const iconPrefix = $derived(config.iconPrefixCls);
  const customIconPrefix = $derived(iconPrefix === defaultIconPrefix ? undefined : iconPrefix);
  const loadingIconClass = $derived(prefixedIconClass(iconPrefix, 'loading', true));
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(prefix !== 'ant-switch' || customIconPrefix !== undefined);
  const prefixCss = $derived(runtimeStyles && getSwitchPrefixCss(prefix, iconPrefix));
  const prefixScope = $derived(`switch-prefix:${prefix}`
    + (customIconPrefix === undefined ? '' : `:${customIconPrefix}`));
  let resolvedChecked = $derived(checkedState.value ?? false);
  let resolvedDisabled = $derived(
    Boolean(props.loading || (props.disabled ?? field?.disabled ?? form?.disabled
      ?? config.componentDisabled))
  );
  let resolvedSize = $derived(props.size ?? config.componentSize);
  let isSmall = $derived(resolvedSize === 'small');
  let fieldName = $derived(props.name ?? field?.name);
  let info = $derived({
    props: {
      ...props,
      checked: providedChecked,
      value: providedValue,
      size: resolvedSize,
      disabled: resolvedDisabled
    }
  });
  let contextClasses = $derived(typeof config.switch?.classNames === 'function'
    ? config.switch.classNames(info) : config.switch?.classNames);
  let localClasses = $derived(typeof props.classNames === 'function'
    ? props.classNames(info) : props.classNames);
  let contextStyles = $derived(typeof config.switch?.styles === 'function'
    ? config.switch.styles(info) : config.switch?.styles);
  let localStyles = $derived(typeof props.styles === 'function'
    ? props.styles(info) : props.styles);
  let rootStyle = $derived(inlineStyleText(
    componentTheme.style,
    contextStyles?.root,
    config.switch?.style,
    localStyles?.root,
    props.style
  ) || undefined);
  let contentStyle = $derived(inlineStyleText(
    contextStyles?.content, localStyles?.content
  ) || undefined);
  let blurCallbacks = untrack(() => ({ onBlur: props.onBlur, onblur: props.onblur }));
  const owned = new Set([
    'checked', 'value', 'defaultChecked', 'defaultValue', 'nativeElement', 'ref', 'loading',
    'size', 'checkedChildren', 'unCheckedChildren', 'onCheckedChange', 'onChange', 'onClick',
    'onKeyDown', 'onFocus', 'onBlur', 'autoFocus', 'tabIndex', 'prefixCls', 'rootClassName',
    'classNames', 'styles', 'class', 'style', 'disabled', 'id', 'name', 'onclick', 'onkeydown',
    'onfocus', 'onblur'
  ]);
  let attributes = $derived(Object.fromEntries(Object.entries(props)
    .filter(([key]) => !owned.has(key))));

  $effect.pre(() => {
    // Keyed removal can fire native blur after the parent's props have been disposed.
    blurCallbacks = { onBlur: props.onBlur, onblur: props.onblur };
  });

  $effect(() => {
    const button = control;
    if (!button) {
      return;
    }

    ref = button;

    return () => {
      if (ref === button) ref = undefined;
    };
  });

  onMount(() => {
    if (props.autoFocus) control?.focus();
  });

  onDestroy(() => {
    alive = false;
    for (const reset of resets)
      clearTimeout(reset);
  });

  function setControl(node: HTMLButtonElement | undefined) {
    control = node;
    nativeElement = node;
  }

  export function focus(options?: FocusOptions) {
    if (alive) control?.focus(options);
  }

  export function blur() {
    if (alive) control?.blur();
  }

  function writeCheckedBinding(next: boolean) {
    // A supplied value owns the binding write when checked is absent.
    if ((providedChecked ?? undefined) === undefined && (providedValue ?? undefined) !== undefined) {
      value = next;
      return;
    }

    checked = next;
  }

  function change(next: boolean, event: SwitchEvent) {
    // A function binding or callback can synchronously replace or remove the control.
    const { onCheckedChange, onChange } = props;
    checkedState.set(next);
    onCheckedChange?.call(props, next);
    onChange?.call(props, next, event);
  }

  function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement; }) {
    if (!alive || resolvedDisabled) {
      return;
    }

    props.onclick?.(event);

    if (!alive || event.defaultPrevented) {
      return;
    }

    const next = !resolvedChecked;
    const notify = props.onClick;
    change(next, event);
    notify?.call(props, next, event);
  }

  function handleKeyDown(
    event: KeyboardEvent & { currentTarget: EventTarget & HTMLButtonElement; }
  ) {
    if (!alive) return;

    const { onKeyDown, onkeydown } = props;
    // React derives which from keyCode. rc-switch uses those codes for LEFT and RIGHT.
    const code = event.keyCode;
    if (!resolvedDisabled && (code === 37 || code === 39)) {
      change(code === 39, event);
    }

    onKeyDown?.call(props, event);
    onkeydown?.call(props, event);
  }

  function handleBlur(event: FocusEvent & { currentTarget: EventTarget & HTMLButtonElement; }) {
    if (!alive) {
      return;
    }

    const callbacks = blurCallbacks;
    field?.onBlur();
    if (!alive) {
      return;
    }

    callbacks.onBlur?.(event);
    if (alive) callbacks.onblur?.(event);
  }

  function handleReset(event: Event) {
    const button = control;

    if (!button || event.target !== button.form) {
      return;
    }

    // Honor reset cancellation after all handlers, including window listeners.
    const reset = setTimeout(() => {
      resets.delete(reset);

      if (event.defaultPrevented || !button.isConnected || button !== control) {
        return;
      }

      checkedState.set(initialDefault);
    }, 0);
    resets.add(reset);
  }
</script>

<style>
  [data-ant-switch-root] { max-width: 100%; }

  [data-ant-switch-loader] {
    display: inline-flex;
    align-items: center;
    line-height: 0;
  }

  [data-ant-switch-loader] > svg { display: inline-block; }

  /* A custom icon namespace can use the prebuilt stylesheet without a runtime icon rule. */
  [data-ant-switch-loader-fallback] {
    position: relative;
    top: calc((var(--ant-switch-handle-size) - var(--ant-font-size)) / 2);
    color: rgba(0, 0, 0, var(--ant-opacity-loading));
    vertical-align: top;
    animation: loadingCircle 1s linear infinite;
  }

  @media (prefers-reduced-motion: reduce) {
    [data-ant-switch-loader] { animation-duration: 2s; }
  }
</style>

{#snippet loader()}
  <span data-ant-switch-loader
    data-ant-switch-loader-fallback={!runtimeStyles && customIconPrefix !== undefined || undefined}
    class={[loadingIconClass, `${prefix}-loading-icon`]}><svg
    viewBox="0 0 1024 1024" width="1em" height="1em" fill="currentColor"
    data-icon="loading" focusable="false"><path d={loadingIconPath} /></svg></span>
{/snippet}

<svelte:document onreset={handleReset} />
{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={prefixScope} />{/if}<!-- svelte-ignore a11y_autofocus (Preserves public autoFocus and native autofocus.) --><button
  {...attributes}
  bind:this={() => control, setControl}
  data-ant-switch-root
  data-ant-switch-prefix={hasCustomPrefix ? prefix : undefined}
  data-ant-switch-icon-prefix={customIconPrefix}
  {@attach wave}
  type="button"
  role="switch"
  id={props.id ?? field?.id}
  name={fieldName}
  style={rootStyle}
  disabled={resolvedDisabled}
  aria-checked={resolvedChecked}
  aria-busy={props.loading || undefined}
  aria-label={attributes['aria-label']
      ?? (attributes['aria-labelledby']
        ? undefined
        : field?.label)}
  aria-required={attributes['aria-required'] ?? (field?.required || undefined)}
  aria-invalid={field?.invalid || field?.status === 'error' || attributes['aria-invalid'] || undefined}
  aria-describedby={[attributes['aria-describedby'], field
      ?.describedBy]
      .filter(Boolean)
      .join(
        ' '
      )
      || undefined}
  autofocus={props.autoFocus ?? props.autofocus}
  tabindex={props.tabIndex ?? props.tabindex}
  class={[
      prefix,
      componentTheme.className,
      resolvedChecked && `${prefix}-checked`,
      resolvedDisabled && `${prefix}-disabled`,
      props.loading && `${prefix}-loading`,
      isSmall && `${prefix}-small`,
      config.direction === 'rtl' && `${prefix}-rtl`,
      config.switch?.class,
      props.class,
      props.rootClassName,
      contextClasses?.root,
      localClasses?.root
    ]}
  onclick={handleClick}
  onkeydown={handleKeyDown}
  onfocus={event => {
    props.onFocus?.(event);
    if (alive) props.onfocus?.(event);
  }}
  onblur={handleBlur}
>
  <span class={[`${prefix}-handle`, contextClasses?.indicator, localClasses?.indicator]}
    style={inlineStyleText(contextStyles?.indicator, localStyles?.indicator) || undefined}
    aria-hidden="true">
    {#if props.loading}{@render loader()}{/if}
  </span>
  <span class={`${prefix}-inner`} aria-hidden="true">
    <span class={[`${prefix}-inner-checked`, contextClasses?.content, localClasses?.content]}
      style={contentStyle}>
      {#if typeof props.checkedChildren === 'function'}{@render props.checkedChildren()}
      {:else}<RenderContent value={props.checkedChildren} />{/if}
    </span>
    <span class={[`${prefix}-inner-unchecked`, contextClasses?.content, localClasses?.content]}
      style={contentStyle}>
      {#if typeof props.unCheckedChildren === 'function'}{@render props.unCheckedChildren()}
      {:else}<RenderContent value={props.unCheckedChildren} />{/if}
    </span>
  </span>
  {#if fieldName && resolvedChecked}<input type="hidden" name={fieldName} value="on" disabled={resolvedDisabled} form={attributes.form} />{/if}
</button>
