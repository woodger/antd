<script module lang="ts">
  export type { CheckboxProps } from './checkbox.types';
</script>

<script lang="ts">
  import '../style/base.css';
  import '../vendor/antd/checkbox.css';
  import '../vendor/wave.css';
  // Connects the native checkbox state to its group and FormItem. User input reports the new
  // checked state through the callback.
  import { onDestroy, onMount, untrack } from 'svelte';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { useWave } from '../wave/wave.svelte';
  import { useForm, useFormField } from '../form/form-context';
  import { useFormFeedback } from '../form/form-feedback-context';
  import { useCheckboxGroup } from './checkbox-context';
  import { createCheckableClickLock } from '../checkable.dom';
  import { createBoundValue } from '../bound-value.model.svelte';
  import { getCheckboxPrefixCss } from './checkbox-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import RenderContent from '../RenderContent.svelte';
  import { hasContentSlot } from '../render-content.engine';
  import type { CheckboxChangeEvent, CheckboxProps, CheckboxRef } from './checkbox.types';

  let {
    checked: providedChecked,
    checked = $bindable(),
    indeterminate = $bindable(),
    value = 'on',
    nativeElement = $bindable(),
    inputElement = $bindable(),
    ref = $bindable(),
    ...props
  }: CheckboxProps = $props();

  const config = useConfig();
  const componentTheme = useComponentTheme('Checkbox');
  const wave = useWave('Checkbox', () => resolvedDisabled);
  const form = useForm();
  let control = $state<HTMLInputElement>();
  let controlRoot = $state<HTMLSpanElement>();
  let controlRef = $state.raw<CheckboxRef>();
  const field = useFormField(() => ref ?? controlRef);
  const formFeedback = useFormFeedback();
  const group = useCheckboxGroup();
  const initialDefault = untrack(() => props.defaultChecked ?? false);
  const clickLock = createCheckableClickLock();
  let checkedRestore: ReturnType<typeof setTimeout> | undefined;
  let alive = true;
  const checkedState = createBoundValue({
    initialValue: initialDefault,
    readProvided: () => providedChecked ?? undefined,
    readBinding: () => checked,
    writeBinding: next => { checked = next; },
    isActive: () => alive
  });
  let prefix = $derived(config.getPrefixCls('checkbox', props.prefixCls));
  let rootPrefix = $derived(config.getPrefixCls());
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(prefix !== 'ant-checkbox' || rootPrefix !== 'ant');
  let prefixCss = $derived(runtimeStyles && getCheckboxPrefixCss(prefix, rootPrefix));
  let inGroup = $derived(Boolean(group && !props.skipGroup));
  let groupValue = $derived(typeof value === 'string' || typeof value === 'number'
    || typeof value === 'boolean' ? value : undefined);
  let resolvedChecked = $derived(inGroup ? groupValue !== undefined
    && group!.value.includes(groupValue) : checkedState.value ?? false);
  let resolvedDefault = $derived(inGroup ? groupValue !== undefined
    && group!.defaultValue.includes(groupValue) : initialDefault);
  let resolvedDisabled = $derived(Boolean(group?.disabled || (props.disabled ?? group?.disabled
    ?? field?.disabled ?? form?.disabled ?? config.componentDisabled)));
  let fieldId = $derived(field?.id);
  let inputId = $derived(props.id ?? (fieldId === group?.formFieldId ? undefined : fieldId));
  let nativeName = $derived(inGroup ? group?.name : props.name ?? field?.name);
  let nativeForm = $derived(props.form ?? (inGroup ? group?.form : undefined));
  let info = $derived({
    props: {
      ...props,
      value,
      checked: resolvedChecked,
      indeterminate: indeterminate ?? false,
      disabled: resolvedDisabled,
      name: nativeName
    }
  });
  let contextClasses = $derived(typeof config.checkbox?.classNames === 'function'
    ? config.checkbox.classNames(info) : config.checkbox?.classNames);
  let localClasses = $derived(typeof props.classNames === 'function'
    ? props.classNames(info) : props.classNames);
  let contextStyles = $derived(typeof config.checkbox?.styles === 'function'
    ? config.checkbox.styles(info) : config.checkbox?.styles);
  let localStyles = $derived(typeof props.styles === 'function'
    ? props.styles(info) : props.styles);
  let rootStyle = $derived(inlineStyleText(
    componentTheme.style,
    contextStyles?.root,
    config.checkbox?.style,
    localStyles?.root,
    props.style
  ) || undefined);
  let blurCallbacks = untrack(() => ({ onBlur: props.onBlur, onblur: props.onblur }));
  const owned = new Set([
    'checked', 'defaultChecked', 'indeterminate', 'value', 'children', 'skipGroup',
    'onCheckedChange', 'onChange', 'disabled', 'id', 'name', 'form', 'title', 'style', 'class',
    'rootClassName', 'prefixCls', 'classNames', 'styles', 'nativeElement', 'inputElement', 'ref',
    'autoFocus', 'tabIndex', 'onClick', 'onFocus', 'onBlur', 'onKeyDown', 'onKeyPress',
    'onMouseEnter', 'onMouseLeave', 'onchange', 'onblur', 'onclick', 'onfocus', 'onkeydown',
    'onkeypress'
  ]);
  let attributes = $derived(Object.fromEntries(Object.entries(props)
    .filter(([key]) => !owned.has(key))));

  $effect.pre(() => {
    // Native blur during keyed removal avoids reading the parent's disposed derived props.
    blurCallbacks = { onBlur: props.onBlur, onblur: props.onblur };
  });

  $effect(() => {
    const input = control;
    if (!input || !inGroup || groupValue === undefined) {
      return;
    }

    return group?.register(input, groupValue);
  });

  $effect(() => {
    const input = control;
    const root = controlRoot;
    if (!input || !root) {
      return;
    }

    const handle = {
      input,
      nativeElement: root,
      focus: (options?: FocusOptions) => input.focus(options),
      blur: () => input.blur()
    };
    ref = handle;
    // Retain the same handle that Form saw before an unbound prop was replaced.
    if (alive) controlRef = untrack(() => ref ?? handle);

    return () => {
      controlRef = undefined;
      // The ref object can pass through the owner's $state proxy. DOM references retain their identity.
      if (ref?.input === input && ref.nativeElement === root) ref = undefined;
    };
  });

  onMount(() => {
    if (props.autoFocus) control?.focus();
  });

  onDestroy(() => {
    alive = false;
    clickLock.destroy();
    clearTimeout(checkedRestore);
  });

  function setControl(node: HTMLInputElement | undefined) {
    control = node;
    inputElement = node;
  }

  function setControlRoot(node: HTMLSpanElement | undefined) {
    controlRoot = node;
    nativeElement = node;
  }

  export function focus(options?: FocusOptions) {
    control?.focus(options);
  }

  export function blur() {
    control?.blur();
  }

  function setChecked(next: boolean) {
    if (!alive) {
      return;
    }

    const input = control;
    checkedState.set(next);
    if (!alive || !input || inGroup || next === resolvedChecked) {
      return;
    }

    // A native reset can update checked after the binding setter's microtask has finished.
    clearTimeout(checkedRestore);
    checkedRestore = setTimeout(() => {
      if (alive && control === input && !inGroup) {
        input.checked = resolvedChecked;
      }
    }, 0);
  }

  function handleChange(event: Event & { currentTarget: EventTarget & HTMLInputElement; }) {
    if (!alive || resolvedDisabled) {
      return;
    }

    const input = event.currentTarget;
    const next = input.checked;
    const optionValue = inGroup ? groupValue : undefined;
    const completeToggle = optionValue === undefined
      ? undefined
      : group?.prepareToggle(optionValue, next);
    const { onCheckedChange, onChange, onchange } = props;
    const change: CheckboxChangeEvent = {
      target: { ...info.props, type: 'checkbox', checked: next },
      nativeEvent: event,
      stopPropagation: () => event.stopPropagation(),
      preventDefault: () => event.preventDefault()
    };

    indeterminate = false;
    // Both callbacks report the toggle even when the owner restores a previous draft.
    onCheckedChange?.call(props, next);
    onChange?.call(props, change);
    completeToggle?.();

    if (alive) onchange?.call(props, event);

    if (alive && !inGroup && control === input && input.checked !== resolvedChecked) {
      input.checked = resolvedChecked;
    }
  }

  function handleBlur(event: FocusEvent & { currentTarget: EventTarget & HTMLInputElement; }) {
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
</script>

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`checkbox-prefix:${prefix}:${rootPrefix}`} />{/if}<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (The label blocks duplicate clicks. The native input handles keyboard input and focus.) --><label class={[
  `${prefix}-wrapper ant-checkbox-css-var`,
  componentTheme.className,
  resolvedChecked && `${prefix}-wrapper-checked`,
  resolvedDisabled && `${prefix}-wrapper-disabled`,
  config.direction === 'rtl' && `${prefix}-rtl`,
  formFeedback.isFormItemInput && `${prefix}-wrapper-in-form-item`,
  config.checkbox?.class,
  props.class,
  contextClasses?.root,
  localClasses?.root,
  props.rootClassName
]} style={rootStyle} onclick={clickLock.label} {@attach wave}
  data-ant-checkbox-wrapper
  data-ant-checkbox-prefix={hasCustomPrefix ? prefix : undefined}
  data-ant-checkbox-global={hasCustomPrefix ? rootPrefix : undefined}
  onmouseenter={event => props.onMouseEnter?.(event)}
  onmouseleave={event => props.onMouseLeave?.(event)}>
  <span bind:this={() => controlRoot, setControlRoot} class={[
    prefix,
    'ant-wave-target',
    resolvedChecked && `${prefix}-checked`,
    indeterminate && `${prefix}-indeterminate`,
    resolvedDisabled && `${prefix}-disabled`,
    contextClasses?.icon,
    localClasses?.icon
  ]} title={props.title}
    style={inlineStyleText(contextStyles?.icon, localStyles?.icon) || undefined}>
    <!-- svelte-ignore a11y_autofocus (Preserves public autoFocus and HTML autofocus.) -->
    <input {...attributes} bind:this={() => control, setControl} type="checkbox" class={`${prefix}-input`}
      id={inputId} name={nativeName} form={nativeForm}
      value={typeof value === 'boolean' ? String(value) : value} defaultChecked={resolvedDefault}
      bind:checked={() => resolvedChecked, setChecked}
      bind:indeterminate={() => indeterminate ?? false, next => { indeterminate = next; }}
      disabled={resolvedDisabled} required={props.required ?? (inGroup ? false : field?.required)}
      autofocus={props.autoFocus ?? props.autofocus} tabindex={props.tabIndex ?? props.tabindex}
      aria-checked={indeterminate ? 'mixed' : resolvedChecked}
      aria-invalid={field?.invalid || field?.status === 'error' || props['aria-invalid'] || undefined}
      aria-describedby={[props['aria-describedby'], field?.describedBy].filter(Boolean).join(' ') || undefined}
      onchange={handleChange} onblur={handleBlur}
      onclick={event => {
        clickLock.input(event);
        props.onClick?.(event);
        if (alive) props.onclick?.(event);
      }}
      onfocus={event => {
        props.onFocus?.(event);
        if (alive) props.onfocus?.(event);
      }}
      onkeydown={event => {
        props.onKeyDown?.(event);
        if (alive) props.onkeydown?.(event);
      }}
      onkeypress={event => {
        props.onKeyPress?.(event);
        if (alive) props.onkeypress?.(event);
      }} />
  </span>
  {#if hasContentSlot(props.children)}
    <span class={[`${prefix}-label`, contextClasses?.label, localClasses?.label]} data-ant-checkbox-label
      style={inlineStyleText(contextStyles?.label, localStyles?.label) || undefined}>
      {#if typeof props.children === 'function'}{@render props.children()}
      {:else}<RenderContent value={props.children} />{/if}
    </span>
  {/if}
</label>
