<script module lang="ts">
  export type { InputProps } from './input.types';
</script>

<script lang="ts">
  // Coordinates the native editor with value, clearing, the counter, and FormItem. The public ref
  // delegates to the same input.
  import { onDestroy, tick, untrack } from 'svelte';
  import { on } from 'svelte/events';
  import { useConfig } from '../config-provider/config-context';
  import { useVariant } from '../config-provider/variant.svelte';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { useCompact } from '../space/space-compact-context';
  import { compactClasses } from '../space/space-compact.engine';
  import { useForm, useFormField } from '../form/form-context';
  import { useFormItemStatusContext } from '../form/form-item-status';
  import { useFormFeedback } from '../form/form-feedback-context';
  import FormFeedbackIcon from '../form/FormFeedbackIcon.svelte';
  import { inputCountInfo, inputExceedValue, resolveInputClear } from './input-count.engine';
  import { inputChangeEvent } from './input-event.dom';
  import { createInputValue } from './input-value.svelte';
  import { getInputPrefixCss } from './input-prefix.engine';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import type { InputProps, InputContent } from './input.types';
  import Icon from '../icon/Icon.svelte';

  let {
    value = $bindable(),
    value: providedValue,
    defaultValue,
    size,
    htmlSize,
    status,
    variant,
    disabled,
    readonly,
    readOnly,
    id,
    name,
    type = 'text',
    prefix,
    suffix,
    allowClear,
    showCount,
    count,
    maxLength,
    autoComplete,
    autoFocus,
    classNames,
    styles,
    style,
    hidden,
    onValueChange,
    onChange,
    onClear,
    onPressEnter,
    onFocus,
    onBlur,
    onKeyDown,
    onKeyUp,
    onCompositionStart,
    onCompositionEnd,
    oninput,
    onkeydown,
    onkeyup,
    onblur,
    onfocus,
    oncompositionstart,
    oncompositionend,
    inputElement = $bindable(),
    nativeElement = $bindable(),
    rootClassName = '',
    prefixCls: customizePrefixCls,
    class: className = '',
    ...attributes
  }: InputProps = $props();

  const config = useConfig();
  const variantContext = useVariant('input', () => ({ variant }));
  const componentTheme = useComponentTheme('Input');
  let componentPrefix = $derived(config.getPrefixCls('input', customizePrefixCls));
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(componentPrefix !== 'ant-input');
  let prefixCss = $derived(runtimeStyles && getInputPrefixCss(componentPrefix));
  const compact = useCompact();
  const form = useForm();
  let editorElement = $state<HTMLInputElement>();
  let clearButton = $state<HTMLButtonElement>();
  const controlRef = {
    get nativeElement() {
      return affix ?? editorElement;
    },
    focus, blur, select, setSelectionRange
  };
  const field = useFormField(() => controlRef);
  const itemStatus = useFormItemStatusContext();
  const feedback = useFormFeedback();
  const initialDefault = untrack(() => defaultValue);
  const fieldValue = createInputValue(() => value, () => providedValue, next => { value = next; });
  let useDefault = $state(true);
  let focused = $state(false);
  let composing = false;
  let keyLock = false;
  let alive = true;
  let affix = $state<HTMLSpanElement>();
  let numberResetValue = $state<string>();
  const passwordTimers = new Set<ReturnType<typeof setTimeout>>();

  let text = $derived(String(fieldValue.current ?? (useDefault ? initialDefault : '') ?? ''));
  let nativeType = $derived(type?.toLowerCase());
  let explicitResetValue = $derived(attributes.defaultvalue);
  let blurState = untrack(captureBlurState);
  let resetValue = $derived.by(() => {
    if (nativeType === 'password') return '';
    if (explicitResetValue !== undefined) return explicitResetValue;

    return nativeType === 'number' ? numberResetValue ?? text : text;
  });
  let resolvedSize = $derived(size ?? compact?.size ?? config.componentSize);
  let resolvedStatus = $derived(status ?? ('status' in itemStatus ? itemStatus.status : field?.status));
  let blocked = $derived(
    disabled ?? field?.disabled ?? form?.disabled ?? config.componentDisabled
  );
  let read = $derived(readonly ?? readOnly);
  let appearance = $derived(variantContext.variant);
  let clear = $derived(resolveInputClear(allowClear, config.input?.allowClear));
  let maximum = $derived(maxLength ?? attributes.maxlength ?? undefined);
  let counter = $derived(inputCountInfo(text, count, showCount, maximum));
  let wrapped = $derived(Boolean(prefix || suffix || clear || counter.show || feedback.hasFeedback));
  let canClear = $derived(Boolean(clear && !clear.disabled && !blocked && !read && text));
  let info = $derived({
    props: {
      ...attributes,
      value,
      defaultValue,
      size: resolvedSize,
      htmlSize,
      status,
      variant,
      disabled: blocked,
      readonly,
      readOnly,
      id,
      name,
      type,
      prefix,
      suffix,
      allowClear,
      showCount,
      count,
      maxLength,
      autoComplete,
      autoFocus,
      classNames,
      styles,
      style,
      hidden,
      onValueChange,
      onChange,
      onClear,
      onPressEnter,
      onFocus,
      onBlur,
      onKeyDown,
      onKeyUp,
      onCompositionStart,
      onCompositionEnd,
      oninput,
      onkeydown,
      onkeyup,
      onblur,
      onfocus,
      oncompositionstart,
      oncompositionend,
      inputElement,
      nativeElement,
      class: className,
      rootClassName,
      prefixCls: customizePrefixCls
    }
  });
  let contextClasses = $derived(
    typeof config.input?.classNames === 'function'
      ? config.input.classNames(info)
      : config.input?.classNames
  );
  let localClasses = $derived(typeof classNames === 'function' ? classNames(info) : classNames);
  let contextStyles = $derived(
    typeof config.input?.styles === 'function' ? config.input.styles(info) : config.input?.styles
  );
  let localStyles = $derived(typeof styles === 'function' ? styles(info) : styles);
  let rootStyleLayers = $derived([
    componentTheme.style, contextStyles?.root, config.input?.style, localStyles?.root, style
  ]);
  let rootStyle = $derived(inlineStyleText(...rootStyleLayers));
  let editorStyle = $derived(wrapped
    ? inlineStyleText(componentTheme.style, contextStyles?.input, localStyles?.input)
    : inlineStyleText(contextStyles?.input, localStyles?.input, ...rootStyleLayers));
  let variantClasses = $derived([
    `${componentPrefix}-${appearance}`,
    resolvedStatus && `${componentPrefix}-status-${resolvedStatus}`
  ]);
  let rootClasses = $derived([
    'ant-input-css-var',
    componentTheme.className,
    className,
    rootClassName,
    compactClasses(componentPrefix, config.direction, compact),
    config.input?.class,
    contextClasses?.root,
    localClasses?.root,
    counter.exceeded && `${componentPrefix}-out-of-range`
  ]);

  $effect(() => {
    nativeElement = affix ?? editorElement;
  });

  $effect(() => {
    if (blocked) {
      focused = false;
      keyLock = false;
    }
  });

  $effect.pre(() => {
    // Removing the focused input can dispatch blur after its owner's props are disposed.
    blurState = captureBlurState();
  });

  $effect.pre(() => {
    if (nativeType !== 'number' || explicitResetValue !== undefined) {
      numberResetValue = undefined;
      return;
    }

    const element = editorElement;
    const next = text;
    if (element?.matches(':focus')) {
      // As in React, changing the default while editing a number can change its native draft.
      if (untrack(() => numberResetValue === undefined)) {
        numberResetValue = element.defaultValue;
      }
      return;
    }

    numberResetValue = next;
  });

  $effect(() => {
    if (nativeType === 'password' && editorElement) removePasswordAttribute();
  });

  onDestroy(() => {
    alive = false;
    passwordTimers.forEach(clearTimeout);
    nativeElement = undefined;
  });

  function removePasswordAttribute() {
    if (!alive) return;

    const timeout = setTimeout(() => {
      passwordTimers.delete(timeout);
      if (editorElement?.type === 'password' && editorElement.hasAttribute('value'))
        editorElement.removeAttribute('value');
    });

    passwordTimers.add(timeout);
  }

  function publish(event: Event, raw: string) {
    if (!alive || !editorElement) {
      return;
    }

    const notifyValue = onValueChange;
    const notifyChange = onChange;
    const next = inputExceedValue(raw, count, composing);
    const element = editorElement;
    if (!alive || !element) {
      return;
    }

    // Input skips an unchanged compositionend. TextArea handles it.
    if (event.type === 'compositionend' && raw === next) {
      return;
    }

    const selection = raw !== next &&
      typeof element.selectionStart === 'number' &&
      typeof element.selectionEnd === 'number'
      ? [element.selectionStart, element.selectionEnd]
      : undefined;
    const change = notifyChange ? inputChangeEvent(event, element, next) : undefined;

    useDefault = false;
    fieldValue.update(next);

    notifyValue?.(next);
    removePasswordAttribute();
    if (change) notifyChange?.(change);

    if (!alive) return;
    void tick().then(() => {
      if (!alive || editorElement !== element || !element.isConnected) {
        return;
      }
      if (element.value !== text)
        element.value = text;
      if (selection)
        element.setSelectionRange(selection[0], selection[1]);
    });
  }

  function handleClear(event: MouseEvent) {
    const element = editorElement;
    if (!alive || !element) {
      return;
    }

    const notifyValue = onValueChange;
    const notifyChange = onChange;
    const notifyClear = onClear;
    useDefault = false;
    fieldValue.update('');

    const wasMounted = alive;
    focus();
    const editor = editorElement;
    if (wasMounted && (!alive || !editor)) {
      notifyClear?.();
      return;
    }

    const change = notifyChange ? inputChangeEvent(event, editor ?? element, '') : undefined;
    notifyValue?.('');
    removePasswordAttribute();
    if (change) notifyChange?.(change);
    notifyClear?.();
  }

  function captureBlurState() {
    return { resetNumber: nativeType === 'number' && explicitResetValue === undefined, onBlur, onblur };
  }

  function handleBlur(event: FocusEvent & { currentTarget: HTMLInputElement; }) {
    const current = blurState;
    focused = false;
    keyLock = false;

    if (current.resetNumber) {
      const element = event.currentTarget;
      const next = element.value;
      numberResetValue = next;
      if (element.defaultValue !== next) element.defaultValue = next;
    }

    removePasswordAttribute();
    field?.onBlur();
    const { onBlur: notify, onblur: notifyNative } = current;
    notify?.(event);
    notifyNative?.(event);
  }

  function focusOnClick(element: HTMLSpanElement) {
    // The delegated affix handlers can change or remove the editor before focus moves.
    const destroy = on(element, 'click', event => {
      const target = event.target as Node;
      // Clear focuses the editor itself after capturing the click's callbacks.
      if (affix === element && element.isConnected
        && element.contains(target) && !clearButton?.contains(target)) {
        focus();
      }
    });

    return { destroy };
  }

  function setControl(node: HTMLInputElement | undefined) {
    editorElement = node;
    inputElement = node;
  }

  /** Focuses the input. cursor controls selection on input types that support the selection API. */
  export function focus(options?: FocusOptions & { cursor?: 'start' | 'end' | 'all'; }) {
    const element = editorElement;
    if (!alive || !element) return;

    element.focus(options);

    if (alive && element === editorElement && options?.cursor) {
      const length = element.value.length;
      element.setSelectionRange(
        options.cursor === 'end' ? length : 0,
        options.cursor === 'start' ? 0 : length
      );
    }
  }

  export function blur() {
    editorElement?.blur();
  }

  export function select() {
    editorElement?.select();
  }

  /** Delegates to the native input. Selection API limits depend on its type. */
  export function setSelectionRange(
    start: number,
    end: number,
    direction?: 'forward' | 'backward' | 'none'
  ) {
    editorElement?.setSelectionRange(start, end, direction);
  }
</script>

<style>
  @media (prefers-reduced-motion: reduce) { input, [data-ant-input-affix] { transition: none; } }
</style>

{#snippet content(node: InputContent | undefined)}
  {#if typeof node === 'function'}{@render node()}{:else if node !== true && node !== false}{node ?? ''}{/if}
{/snippet}
{#snippet control()}
  <input
    {...attributes}
    bind:this={() => editorElement, setControl}
    data-ant-input-node
    data-ant-input-prefix={hasCustomPrefix ? componentPrefix : undefined}
    id={id ?? field?.id}
    name={name ?? field?.name}
    {type}
    value={text}
    defaultValue={resetValue}
    size={htmlSize}
    required={attributes.required ?? field?.required}
    disabled={blocked}
    readonly={read}
    maxlength={maximum}
    hidden={!wrapped ? hidden : undefined}
    autocomplete={attributes.autocomplete
        ?? autoComplete
        ?? config.input?.autoComplete}
    {...(attributes.autofocus !== undefined || autoFocus !== undefined
        ? { autofocus: attributes.autofocus ?? autoFocus }
        : {})}
    aria-invalid={field?.invalid || resolvedStatus === 'error'
        || attributes['aria-invalid']
        || undefined}
    aria-describedby={[attributes['aria-describedby'], field?.describedBy].filter(
        Boolean
      )
        .join(
          ' '
        )
        || undefined}
    oninput={event => {
        const notify = oninput;
        publish(event, event.currentTarget.value);
        notify?.(event);
      }}
    onkeydown={event => {
        const notifyEnter = onPressEnter;
        const notifyKeyDown = onKeyDown;
        const notifyNative = onkeydown;
        if (notifyEnter && event.key === 'Enter' && !keyLock && !event.isComposing) {
          keyLock = true;
          notifyEnter(event);
        }

        notifyKeyDown?.(event);
        notifyNative?.(event);
      }}
    onkeyup={event => {
        if (event.key === 'Enter')
          keyLock = false;

        onKeyUp?.(event);
        onkeyup?.(event);
      }}
    onfocus={event => {
        const notify = onFocus;
        const notifyNative = onfocus;
        focused = true;
        removePasswordAttribute();
        notify?.(event);
        notifyNative?.(event);
      }}
    onblur={handleBlur}
    oncompositionstart={event => {
        composing = true;
        onCompositionStart?.(event);
        oncompositionstart?.(event);
      }}
    oncompositionend={event => {
        const notify = onCompositionEnd;
        const notifyNative = oncompositionend;
        composing = false;
        publish(event, event.currentTarget.value);
        notify?.(event);
        notifyNative?.(event);
      }}
    class={[
        componentPrefix,
        blocked && `${componentPrefix}-disabled`,
        resolvedSize === 'small' && `${componentPrefix}-sm`,
        resolvedSize === 'large' && `${componentPrefix}-lg`,
        config.direction === 'rtl' && `${componentPrefix}-rtl`,
        contextClasses?.input,
        localClasses?.input,
        !wrapped && variantClasses,
        !wrapped && rootClasses
      ]}
    style={editorStyle} />
{/snippet}
{#snippet fieldControl()}
  {#if wrapped}
    <span
      bind:this={affix}
      data-ant-input-affix
      data-ant-input-prefix={hasCustomPrefix ? componentPrefix : undefined}
      use:focusOnClick
      {hidden}
      class={[
          `${componentPrefix}-affix-wrapper`,
          variantClasses,
          blocked && `${componentPrefix}-disabled ${componentPrefix}-affix-wrapper-disabled`,
          read && `${componentPrefix}-affix-wrapper-readonly`,
          focused && `${componentPrefix}-affix-wrapper-focused`,
          resolvedSize === 'small' && `${componentPrefix}-affix-wrapper-sm`,
          resolvedSize === 'large' && `${componentPrefix}-affix-wrapper-lg`,
          config.direction === 'rtl' && `${componentPrefix}-affix-wrapper-rtl`,
          (suffix || feedback.hasFeedback
            || counter.show)
          && clear
          && text
          && `${componentPrefix}-affix-wrapper-input-with-clear-btn`,
          rootClasses
        ]}
      style={rootStyle}>
      {#if prefix}<span
        class={[
            `${componentPrefix}-prefix`,
            contextClasses?.prefix,
            localClasses?.prefix
          ]}
        style={inlineStyleText(contextStyles?.prefix, localStyles?.prefix)}
      >{@render content(prefix)}</span>{/if}
      {@render control()}
      {#if suffix || counter.show || clear || feedback.hasFeedback}
        <span
          class={[
              `${componentPrefix}-suffix`,
              contextClasses?.suffix,
              localClasses?.suffix
            ]}
          style={inlineStyleText(contextStyles?.suffix, localStyles?.suffix)}>
          {#if clear}<button
            bind:this={clearButton}
            type="button"
            aria-label={config.locale.clearText}
            class={[
                `${componentPrefix}-clear-icon`,
                !canClear && `${componentPrefix}-clear-icon-hidden`,
                (suffix || counter.show || feedback.hasFeedback) && `${componentPrefix}-clear-icon-has-suffix`,
                contextClasses?.clear,
                localClasses?.clear
              ]}
            style={inlineStyleText(contextStyles?.clear, localStyles?.clear)}
            onmousedown={event => event.preventDefault()}
            onclick={handleClear}>
            {#if typeof clear.clearIcon === 'function'}{@render clear.clearIcon()}
            {:else if clear.clearIcon === undefined}<Icon name="close-circle-filled" iconName="close-circle" />
            {:else}{clear.clearIcon || '✖'}{/if}
          </button>{/if}{#if counter.show}<span
            class={[
                `${componentPrefix}-show-count-suffix`,
                (suffix || feedback.hasFeedback) && `${componentPrefix}-show-count-has-suffix`,
                contextClasses?.count,
                localClasses?.count
              ]}
            style={inlineStyleText(contextStyles?.count, localStyles?.count)}>
            {#if typeof counter.content === 'function'}{@render counter.content(counter.info)}{:else if counter.content !== false && counter.content !== true}{counter.content}{/if}
          </span>{/if}{@render content(suffix)}{#if feedback.hasFeedback && feedback.icon}<FormFeedbackIcon descriptor={feedback.icon} />{/if}
        </span>
      {/if}
    </span>
  {:else}{@render control()}{/if}
{/snippet}

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`input-prefix:${componentPrefix}`} />{/if}{@render fieldControl()}
