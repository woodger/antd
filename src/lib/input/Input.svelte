<script module lang="ts">
  export type { InputProps } from './input.types';
</script>

<script lang="ts">
  // Coordinates the native editor with value, clearing, the counter, and FormItem. The public ref
  // delegates to the same input.
  import { onDestroy, tick, untrack } from 'svelte';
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
  const controlRef = {
    get nativeElement() {
      return affix ?? inputElement;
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
  let rootStyle = $derived(
    [
      componentTheme.style,
      contextStyles?.root,
      config.input?.style,
      localStyles?.root,
      style
    ].filter(Boolean).join(';')
  );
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
    nativeElement = affix ?? inputElement;
  });

  $effect(() => {
    if (blocked) {
      focused = false;
      keyLock = false;
    }
  });

  $effect.pre(() => {
    if (nativeType !== 'number' || explicitResetValue !== undefined) {
      numberResetValue = undefined;
      return;
    }

    const element = inputElement;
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
    if (nativeType === 'password' && inputElement) removePasswordAttribute();
  });

  onDestroy(() => {
    alive = false;
    passwordTimers.forEach(clearTimeout);
    nativeElement = undefined;
  });

  function removePasswordAttribute() {
    const timeout = setTimeout(() => {
      passwordTimers.delete(timeout);
      if (inputElement?.type === 'password' && inputElement.hasAttribute('value'))
        inputElement.removeAttribute('value');
    });

    passwordTimers.add(timeout);
  }

  function publish(event: Event, raw: string) {
    const element = inputElement;
    if (!element) {
      return;
    }

    const next = inputExceedValue(raw, count, composing);
    // Input skips an unchanged compositionend. TextArea handles it.
    if (event.type === 'compositionend' && raw === next) {
      return;
    }

    const selection = raw !== next &&
      typeof element.selectionStart === 'number' &&
      typeof element.selectionEnd === 'number'
      ? [element.selectionStart, element.selectionEnd]
      : undefined;
    useDefault = false;
    fieldValue.update(next);

    onValueChange?.(next);
    removePasswordAttribute();
    onChange?.(inputChangeEvent(event, element, next));

    void tick().then(() => {
      if (!alive || inputElement !== element || !element.isConnected) {
        return;
      }
      if (element.value !== text)
        element.value = text;
      if (selection)
        element.setSelectionRange(selection[0], selection[1]);
    });
  }

  function handleClear(event: MouseEvent) {
    const element = inputElement;
    if (!element) {
      return;
    }

    useDefault = false;
    fieldValue.update('');

    focus();
    onValueChange?.('');
    removePasswordAttribute();
    onChange?.(inputChangeEvent(event, element, ''));
    onClear?.();
  }

  function handleBlur(event: FocusEvent & { currentTarget: HTMLInputElement; }) {
    focused = false;
    keyLock = false;

    if (nativeType === 'number' && explicitResetValue === undefined) {
      const element = event.currentTarget;
      const next = element.value;
      numberResetValue = next;
      if (element.defaultValue !== next) element.defaultValue = next;
    }

    removePasswordAttribute();
    field?.onBlur();
    onBlur?.(event);
    onblur?.(event);
  }

  function focusOnClick(element: HTMLSpanElement) {
    const click = (event: MouseEvent) => {
      if (element.contains(event.target as Node))
        focus();
    };
    element.addEventListener('click', click);

    return {
      destroy() {
        element.removeEventListener('click', click);
      }
    };
  }

  /** Focuses the input. cursor controls selection on input types that support the selection API. */
  export function focus(options?: FocusOptions & { cursor?: 'start' | 'end' | 'all'; }) {
    const element = inputElement;
    element?.focus(options);

    if (element && options?.cursor) {
      const length = element.value.length;
      element.setSelectionRange(
        options.cursor === 'end' ? length : 0,
        options.cursor === 'start' ? 0 : length
      );
    }
  }

  export function blur() {
    inputElement?.blur();
  }

  export function select() {
    inputElement?.select();
  }

  /** Delegates to the native input. Selection API limits depend on its type. */
  export function setSelectionRange(
    start: number,
    end: number,
    direction?: 'forward' | 'backward' | 'none'
  ) {
    inputElement?.setSelectionRange(start, end, direction);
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
    bind:this={inputElement}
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
        publish(event, event.currentTarget.value);
        oninput?.(event);
      }}
    onkeydown={event => {
        if (onPressEnter && event.key === 'Enter' && !keyLock && !event.isComposing) {
          keyLock = true;
          onPressEnter(event);
        }

        onKeyDown?.(event);
        onkeydown?.(event);
      }}
    onkeyup={event => {
        if (event.key === 'Enter')
          keyLock = false;

        onKeyUp?.(event);
        onkeyup?.(event);
      }}
    onfocus={event => {
        focused = true;
        removePasswordAttribute();
        onFocus?.(event);
        onfocus?.(event);
      }}
    onblur={handleBlur}
    oncompositionstart={event => {
        composing = true;
        onCompositionStart?.(event);
        oncompositionstart?.(event);
      }}
    oncompositionend={event => {
        composing = false;
        publish(event, event.currentTarget.value);
        onCompositionEnd?.(event);
        oncompositionend?.(event);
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
    style={[
        wrapped && componentTheme.style,
        contextStyles?.input,
        localStyles?.input,
        !wrapped && rootStyle
      ].filter(Boolean).join(';')} />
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
        style={[contextStyles?.prefix, localStyles?.prefix].filter(Boolean).join(
            ';'
          )}
      >{@render content(prefix)}</span>{/if}
      {@render control()}
      {#if suffix || counter.show || clear || feedback.hasFeedback}
        <span
          class={[
              `${componentPrefix}-suffix`,
              contextClasses?.suffix,
              localClasses?.suffix
            ]}
          style={[contextStyles
              ?.suffix, localStyles
              ?.suffix]
              .filter(Boolean)
              .join(
                ';'
              )}>
          {#if clear}<button
            type="button"
            aria-label={config.locale.clearText}
            class={[
                `${componentPrefix}-clear-icon`,
                !canClear && `${componentPrefix}-clear-icon-hidden`,
                (suffix || counter.show || feedback.hasFeedback) && `${componentPrefix}-clear-icon-has-suffix`,
                contextClasses?.clear,
                localClasses?.clear
              ]}
            style={[contextStyles
                ?.clear, localStyles
                ?.clear]
                .filter(Boolean)
                .join(
                  ';'
                )}
            onmousedown={event => event.preventDefault()}
            onclick={handleClear}>
            {#if typeof clear.clearIcon === 'function'}{@render clear.clearIcon()}{:else if clear.clearIcon === undefined}<Icon name="close-circle-filled" />{:else}{clear.clearIcon || '✖'}{/if}
          </button>{/if}{#if counter.show}<span
            class={[
                `${componentPrefix}-show-count-suffix`,
                (suffix || feedback.hasFeedback) && `${componentPrefix}-show-count-has-suffix`,
                contextClasses?.count,
                localClasses?.count
              ]}
            style={[contextStyles
                ?.count, localStyles
                ?.count]
                .filter(Boolean)
                .join(
                  ';'
                )}>
            {#if typeof counter.content === 'function'}{@render counter.content(counter.info)}{:else if counter.content !== false && counter.content !== true}{counter.content}{/if}
          </span>{/if}{@render content(suffix)}{#if feedback.hasFeedback && feedback.icon}<FormFeedbackIcon descriptor={feedback.icon} />{/if}
        </span>
      {/if}
    </span>
  {:else}{@render control()}{/if}
{/snippet}

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`input-prefix:${componentPrefix}`} />{/if}{@render fieldControl()}
