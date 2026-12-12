<script lang="ts">
  import '../style/base.css';
  import './radio.css';
  import '../vendor/wave.css';
  // Delegates selection to the registered Radio group and emits native events. Ref and blur refer
  // to the bound input.
  import { onDestroy, onMount, untrack } from 'svelte';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { useWave } from '../wave/wave.svelte';
  import { useForm, useFormField } from '../form/form-context';
  import { useFormFeedback } from '../form/form-feedback-context';
  import { useRadioGroup, useRadioOptionType } from './radio-context';
  import { connectRadio, restoreRadioPeers, syncRadioPeers } from './radio.dom';
  import { createCheckableClickLock } from '../checkable.dom';
  import { createBoundValue } from '../bound-value.model.svelte';
  import { getRadioPrefixCss } from './radio-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import RenderContent from '../RenderContent.svelte';
  import { hasContentSlot } from '../render-content.engine';
  import type { RadioChangeEvent, RadioProps, RadioRef } from './radio.types';

  let {
    checked: providedChecked,
    checked = $bindable<boolean | undefined>(),
    nativeElement = $bindable(),
    inputElement = $bindable(),
    ref = $bindable(),
    ...props
  }: RadioProps = $props();

  const config = useConfig();
  const componentTheme = useComponentTheme('Radio');
  const wave = useWave('Radio', () => resolvedDisabled);
  const form = useForm();
  let control = $state<HTMLInputElement>();
  let controlRoot = $state<HTMLSpanElement>();
  let controlRef = $state.raw<RadioRef>();
  const field = useFormField(() => ref ?? controlRef);
  const formFeedback = useFormFeedback();
  const group = useRadioGroup();
  const optionType = useRadioOptionType();
  const initialDefault = untrack(() => props.defaultChecked ?? false);
  const resets = new Set<ReturnType<typeof setTimeout>>();
  const clickLock = createCheckableClickLock();
  let alive = true;
  const checkedState = createBoundValue({
    initialValue: initialDefault,
    readProvided: () => providedChecked ?? undefined,
    readBinding: () => checked,
    writeBinding: next => { checked = next; },
    isActive: () => alive
  });
  let value = $derived(props.value ?? 'on');
  let button = $derived((group?.optionType || optionType) === 'button');
  let radioPrefix = $derived(config.getPrefixCls('radio', props.prefixCls));
  let rootPrefix = $derived(config.getPrefixCls());
  let prefix = $derived(`${radioPrefix}${button ? '-button' : ''}`);
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(radioPrefix !== 'ant-radio' || rootPrefix !== 'ant');
  let prefixCss = $derived(runtimeStyles && getRadioPrefixCss(radioPrefix, rootPrefix));
  let resolvedChecked = $derived(group ? group.value === value : checkedState.value ?? false);
  let resolvedDefault = $derived(group ? group.defaultValue === value : initialDefault);
  let resolvedDisabled = $derived(
    group
      ? group.disabled || Boolean(props.disabled)
      : props.disabled ?? field?.disabled ?? form?.disabled ?? config.componentDisabled
  );
  let fieldId = $derived(field?.id);
  let inputId = $derived(props.id ?? (fieldId === group?.formFieldId ? undefined : fieldId));
  let nativeGroup = $derived({ name: group?.name ?? props.name ?? field?.name, form: props.form });
  let info = $derived({ props: {
    ...props,
    checked: resolvedChecked,
    value,
    disabled: resolvedDisabled,
    name: nativeGroup.name
  } });
  let contextClasses = $derived(typeof config.radio?.classNames === 'function'
    ? config.radio.classNames(info) : config.radio?.classNames);
  let localClasses = $derived(typeof props.classNames === 'function'
    ? props.classNames(info) : props.classNames);
  let contextStyles = $derived(typeof config.radio?.styles === 'function'
    ? config.radio.styles(info) : config.radio?.styles);
  let localStyles = $derived(typeof props.styles === 'function'
    ? props.styles(info) : props.styles);
  let rootStyle = $derived(inlineStyleText(
    componentTheme.style,
    contextStyles?.root,
    config.radio?.style,
    localStyles?.root,
    props.style
  ) || undefined);
  const owned = new Set([
    'checked', 'defaultChecked', 'value', 'children', 'onCheckedChange', 'onChange',
    'disabled', 'id', 'name', 'title', 'style', 'class', 'rootClassName', 'prefixCls',
    'classNames', 'styles', 'nativeElement', 'inputElement', 'ref', 'autoFocus', 'tabIndex',
    'onClick', 'onFocus', 'onBlur', 'onKeyDown', 'onKeyPress', 'onMouseEnter', 'onMouseLeave',
    'onchange', 'onblur', 'onclick', 'onfocus', 'onkeydown', 'onkeypress', 'aria-invalid'
  ]);
  let attributes = $derived(Object.fromEntries(Object.entries(props)
    .filter(([key]) => !owned.has(key))));

  $effect(() => {
    if (!control || group) {
      return;
    }

    return connectRadio(control, {
      update: checkedState.set,
      readChecked: () => resolvedChecked
    });
  });

  onMount(() => {
    if (props.autoFocus) control?.focus();
  });

  $effect(() => {
    const input = control;
    if (!input || !group) {
      return;
    }

    return group.register(input, value);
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
      // The ref can pass through the owner's $state proxy. DOM references keep their identity.
      if (ref?.input === input && ref.nativeElement === root) ref = undefined;
    };
  });

  $effect(() => {
    if (control && !group && resolvedChecked && nativeGroup.name) {
      const input = control;

      // Native deselection of another radio does not fire a change event on it.
      untrack(() => syncRadioPeers(input));
    }
  });

  onDestroy(() => {
    alive = false;
    clickLock.destroy();
    for (const reset of resets) clearTimeout(reset);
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

  function handleChange(event: Event & { currentTarget: EventTarget & HTMLInputElement; }) {
    if (!alive || resolvedDisabled) {
      return;
    }

    const input = event.currentTarget;
    const next = input.checked;
    const { onCheckedChange, onChange, onchange } = props;
    const change: RadioChangeEvent = {
      target: { ...info.props, type: 'radio', checked: next },
      nativeEvent: event,
      stopPropagation: () => event.stopPropagation(),
      preventDefault: () => event.preventDefault()
    };
    const completeSelection = next ? group?.prepareSelection(value, change) : undefined;

    if (!group) {
      checkedState.set(next);
      onCheckedChange?.call(props, next);
    }

    onChange?.call(props, change);
    completeSelection?.();

    if (alive) onchange?.call(props, event);

    if (!alive || group || control !== input) {
      return;
    }

    const accepted = resolvedChecked;
    if (input.checked !== accepted) {
      input.checked = accepted;
    }

    if (next && !accepted) {
      // The browser has already deselected the peer. Restore it before its binding observes that.
      restoreRadioPeers(input);
    }
  }

  function handleBlur(event: FocusEvent & { currentTarget: EventTarget & HTMLInputElement; }) {
    field?.onBlur();
    if (!alive) {
      return;
    }

    props.onBlur?.(event);
    if (alive) props.onblur?.(event);
  }

  function handleReset(event: Event) {
    const input = control;

    if (group || !input || event.target !== input.form) {
      return;
    }

    const reset = setTimeout(() => {
      resets.delete(reset);

      if (event.defaultPrevented || !input.isConnected || input !== control) {
        return;
      }

      checkedState.set(input.checked);
      if (alive && control === input) {
        input.checked = resolvedChecked;
      }
    }, 0);
    resets.add(reset);
  }
</script>

<style>
  .ant-radio-label {
    min-width: 0;
    overflow-wrap: anywhere;
  }
</style>

<svelte:document onreset={handleReset} />
{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`radio-prefix:${radioPrefix}:${rootPrefix}`} />{/if}<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (The label blocks duplicate clicks. The native input handles keyboard input and focus.) --><label class={[
    `${prefix}-wrapper ant-radio-css-var`,
    componentTheme.className,
    button && 'ant-radio-button-css-var',
    resolvedChecked && `${prefix}-wrapper-checked`,
    resolvedDisabled && `${prefix}-wrapper-disabled`,
    config.direction === 'rtl' && `${prefix}-wrapper-rtl`,
    group?.block && `${prefix}-wrapper-block`,
    formFeedback.isFormItemInput && `${prefix}-wrapper-in-form-item`,
    config.radio?.class,
    props.class,
    props.rootClassName,
    contextClasses?.root,
    localClasses?.root
  ]} style={rootStyle} title={props.title} {@attach wave}
  data-ant-radio-wrapper={!button || undefined}
  data-ant-radio-button-wrapper={button || undefined}
  data-ant-radio-prefix={hasCustomPrefix ? radioPrefix : undefined}
  data-ant-radio-global={hasCustomPrefix ? rootPrefix : undefined}
  onclick={clickLock.label}
  onmouseenter={event => props.onMouseEnter?.(event)}
  onmouseleave={event => props.onMouseLeave?.(event)}>
  <span bind:this={() => controlRoot, setControlRoot} class={[
      prefix,
      !button && 'ant-wave-target',
      resolvedChecked && `${prefix}-checked`,
      resolvedDisabled && `${prefix}-disabled`,
      contextClasses?.icon,
      localClasses?.icon
    ]} style={inlineStyleText(contextStyles?.icon, localStyles?.icon) || undefined}>
    <!-- svelte-ignore a11y_autofocus (Preserves public autoFocus and HTML autofocus.) -->
    <input
      {...attributes}
      bind:this={() => control, setControl}
      type="radio"
      class={`${prefix}-input`}
      id={inputId}
      name={nativeGroup.name}
      form={nativeGroup.form}
      value={String(value)}
      defaultChecked={resolvedDefault}
      checked={resolvedChecked}
      disabled={resolvedDisabled}
      required={group ? group.required || props.required : props.required ?? field?.required}
      autofocus={props.autoFocus ?? props.autofocus}
      tabindex={props.tabIndex ?? props.tabindex}
      aria-checked={resolvedChecked}
      data-ant-form-invalid={!group
          && (field?.invalid || field?.status === 'error'
            || props['aria-invalid'] === true
            || props['aria-invalid'] === 'true')
          || undefined}
      aria-describedby={[attributes['aria-describedby'], field?.describedBy].filter(
          Boolean
        )
          .join(
            ' '
          )
          || undefined}
      onchange={handleChange}
      onblur={handleBlur}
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
      }}
    />
  </span>
  {#if hasContentSlot(props.children)}
    <span class={[`${prefix}-label`, contextClasses?.label, localClasses?.label]}
      style={inlineStyleText(contextStyles?.label, localStyles?.label) || undefined}>
      {#if typeof props.children === 'function'}{@render props.children()}
      {:else}<RenderContent value={props.children} />{/if}
    </span>
  {/if}
</label>
