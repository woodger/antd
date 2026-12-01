<script lang="ts">
  // Emits changes from the multiline editor, clearing, and FormItem. Focus and ref belong to one
  // textarea.
  import { onDestroy, tick, untrack } from 'svelte';
  import type { HTMLTextareaAttributes } from 'svelte/elements';
  import { useConfig } from '../config-provider/config-context';
  import { useVariant } from '../config-provider/variant.svelte';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { useCompact } from '../space/space-compact-context';
  import { compactClasses } from '../space/space-compact.engine';
  import { useForm, useFormField } from '../form/form-context';
  import { useFormItemStatusContext } from '../form/form-item-status';
  import { useFormFeedback } from '../form/form-feedback-context';
  import FormFeedbackIcon from '../form/FormFeedbackIcon.svelte';
  import {
    textAreaCountInfo,
    textAreaExceedValue,
    resolveTextAreaClear,
    textAreaResizeStyle
  } from './textarea.engine';
  import { createTextAreaMeasure, initializeTextAreaValue, textAreaChangeEvent } from './textarea.dom';
  import { createInputValue } from './input-value.svelte';
  import { getInputPrefixCss } from './input-prefix.engine';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import type { TextAreaProps } from './textarea.types';
  import Icon from '../icon/Icon.svelte';

  let {
    value = $bindable(),
    value: providedValue,
    defaultValue,
    size,
    status,
    variant,
    disabled,
    readonly,
    readOnly,
    id,
    name,
    autoSize = false,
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
    onResize,
    onPressEnter,
    onFocus,
    onBlur,
    onKeyDown,
    onMouseDown,
    onCompositionStart,
    onCompositionEnd,
    oninput,
    onkeydown,
    onblur,
    onfocus,
    onmousedown,
    oncompositionstart,
    oncompositionend,
    nativeElement = $bindable(),
    rootElement = $bindable(),
    rootClassName = '',
    prefixCls: customizePrefixCls,
    class: className = '',
    ...attributes
  }: TextAreaProps = $props();
  const config = useConfig();
  const variantContext = useVariant('textArea', () => ({ variant }));
  const componentTheme = useComponentTheme('Input');
  let componentPrefix = $derived(config.getPrefixCls('input', customizePrefixCls));
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(componentPrefix !== 'ant-input');
  let prefixCss = $derived(runtimeStyles && getInputPrefixCss(componentPrefix));
  const compact = useCompact();
  const form = useForm();
  const controlRef = {
    get nativeElement() {
      return rootElement;
    },
    focus, blur
  };
  const field = useFormField(() => controlRef);
  const itemStatus = useFormItemStatusContext();
  const feedback = useFormFeedback();
  const initialDefault = untrack(() => defaultValue);
  const isClient = typeof document !== 'undefined';
  const fieldValue = createInputValue(() => value, () => providedValue, next => { value = next; });
  let useDefault = $state(true);
  let focused = $state(false);
  let mouseDown = $state(false);
  let resized = $state(false);
  let dirty = $state(false);
  let composing = false;
  let alive = true;
  let wrapper = $state<HTMLSpanElement>();
  let measure: ReturnType<typeof createTextAreaMeasure> | undefined;
  let removeMouseUp: (() => void) | undefined;
  let text = $derived(String(fieldValue.current ?? (useDefault ? initialDefault : '') ?? ''));
  let explicitResetValue = $derived(attributes.defaultvalue);
  let resetValue = $derived(explicitResetValue === undefined ? text : explicitResetValue);
  let resolvedSize = $derived(size ?? compact?.size ?? config.componentSize);
  let resolvedStatus = $derived(status ?? ('status' in itemStatus ? itemStatus.status : field?.status));

  let blocked = $derived(
    disabled ?? field?.disabled ?? form?.disabled ?? config.componentDisabled
  );
  let read = $derived(readonly ?? readOnly);
  let appearance = $derived(variantContext.variant);
  let clear = $derived(resolveTextAreaClear(allowClear, config.textArea?.allowClear));
  let maximum = $derived(maxLength ?? attributes.maxlength ?? undefined);
  let counter = $derived(textAreaCountInfo(text, count, showCount, maximum));
  let wrapped = $derived(Boolean(clear || counter.show || feedback.hasFeedback));
  let canClear = $derived(Boolean(clear && !clear.disabled && !blocked && !read && text));
  let semanticInfo = $derived(
    {
      props: {
        ...attributes,
        value,
        defaultValue,
        size,
        status,
        variant,
        disabled,
        readonly,
        readOnly,
        id,
        name,
        autoSize,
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
        onResize,
        onPressEnter,
        onFocus,
        onBlur,
        onKeyDown,
        onMouseDown,
        onCompositionStart,
        onCompositionEnd,
        oninput,
        onkeydown,
        onblur,
        onfocus,
        onmousedown,
        oncompositionstart,
        oncompositionend,
        nativeElement,
        rootElement,
        class: className,
        rootClassName,
        prefixCls: customizePrefixCls
      }
    }
  );
  let contextClasses = $derived(
    typeof config.textArea?.classNames === 'function'
      ? config.textArea.classNames(semanticInfo)
      : config.textArea?.classNames
  );
  let localClasses = $derived(
    typeof classNames === 'function' ? classNames(semanticInfo) : classNames
  );
  let contextStyles = $derived(
    typeof config.textArea?.styles === 'function'
      ? config.textArea.styles(semanticInfo)
      : config.textArea?.styles
  );
  let localStyles = $derived(typeof styles === 'function' ? styles(semanticInfo) : styles);
  let rootStyleLayers = $derived([
    componentTheme.style, contextStyles?.root, config.textArea?.style, localStyles?.root, style
  ]);
  let rootStyle = $derived(inlineStyleText(...rootStyleLayers));
  let leafStyle = $derived(wrapped
    ? inlineStyleText(
      componentTheme.style,
      textAreaResizeStyle(rootStyle),
      contextStyles?.textarea,
      localStyles?.textarea
    )
    : inlineStyleText(contextStyles?.textarea, localStyles?.textarea, ...rootStyleLayers));
  let variantClasses = $derived(
    [`${componentPrefix}-${appearance}`, resolvedStatus && `${componentPrefix}-status-${resolvedStatus}`]
  );
  let rootClasses = $derived(
    [
      'ant-input-css-var',
      componentTheme.className,
      className,
      rootClassName,
      compactClasses(componentPrefix, config.direction, compact),
      config.textArea?.class,
      contextClasses?.root,
      localClasses?.root,
      counter.exceeded && `${componentPrefix}-out-of-range`,
      dirty && `${componentPrefix}-textarea-affix-wrapper-resize-dirty`
    ]
  );
  const editorAttributes = $derived.by(() => {
    const { defaultvalue: _nativeDefault, ...nativeAttributes } = attributes;
    return {
      ...nativeAttributes,
      id: id ?? field?.id,
      name: name ?? field?.name,
      'data-ant-input-node': true,
      'data-ant-input-prefix': hasCustomPrefix ? componentPrefix : undefined,
      'data-ant-input-mouse-active': mouseDown || undefined,
      required: attributes.required ?? field?.required,
      disabled: blocked,
      readonly: read,
      maxlength: maximum,
      hidden: wrapped ? undefined : hidden,
      autocomplete: attributes.autocomplete ?? autoComplete ?? config.textArea?.autoComplete,
      ...(attributes.autofocus !== undefined || autoFocus !== undefined
        ? { autofocus: attributes.autofocus ?? autoFocus } : {}),
      dir: attributes.dir ?? config.direction,
      'aria-invalid': field?.invalid || resolvedStatus === 'error'
        || attributes['aria-invalid'] || undefined,
      'aria-describedby': [attributes['aria-describedby'], field?.describedBy].filter(Boolean)
        .join(' ') || undefined,
      oninput: handleInput,
      onkeydown: handleKeyDown,
      onfocus: handleFocus,
      onblur: handleBlur,
      onmousedown: handleMouseDown,
      oncompositionstart: handleCompositionStart,
      oncompositionend: handleCompositionEnd,
      style: leafStyle,
      class: [
        componentPrefix,
        blocked && `${componentPrefix}-disabled`,
        resolvedSize === 'large' && `${componentPrefix}-lg`,
        resolvedSize === 'small' && `${componentPrefix}-sm`,
        mouseDown && `${componentPrefix}-mouse-active`,
        contextClasses?.textarea,
        localClasses?.textarea,
        !wrapped && variantClasses,
        !wrapped && rootClasses
      ]
    } satisfies HTMLTextareaAttributes;
  });

  $effect(() => {
    rootElement = wrapper ?? nativeElement;
  });
  $effect(() => {
    if (blocked)
      focused = false;
  });
  $effect(() => {
    if (!nativeElement) {
      return;
    }
    const element = nativeElement;
    const connection = createTextAreaMeasure(element, bounds => {
      onResize?.(bounds);
      if (element.style.height)
        resized = true;
      if (mouseDown
        && element.ownerDocument.defaultView!.getComputedStyle(element).resize === 'both') {
        dirty = true;
      }
    });
    measure = connection;
    return () => {
      connection.destroy();
      if (measure === connection)
        measure = undefined;
    };
  });
  $effect(() => {
    const element = nativeElement;
    const sizing = typeof autoSize === 'object' ? { ...autoSize } : autoSize;
    const css = leafStyle;
    void text;
    void resolvedSize;
    void config.theme;
    void config.direction;
    void attributes.wrap;
    void attributes.placeholder;
    void attributes.rows;
    if (element)
      untrack(() => measure?.configure(sizing, css));
  });
  onDestroy(() => {
    alive = false;
    removeMouseUp?.();
    rootElement = undefined;
  });

  /** Prepares the text body once per editor and primes the live value for a distinct reset. */
  function prepareEditor() {
    const value = text;
    if (!isClient) {
      // The parser removes the first line break immediately after the opening textarea tag.
      const body = value.startsWith('\n') ? '\n' + value : value;
      return { value, body, valueAttributes: {} };
    }

    const body = String(resetValue);
    const valueAttributes = body === value ? {} : { value };
    return { value, body, valueAttributes };
  }

  /** Reconciles the live value and native reset value for the lifetime of this textarea. */
  function connectEditor(element: HTMLTextAreaElement) {
    let previous: { value: string; reset: string; retainedDraft: boolean; } | undefined;
    $effect(() => {
      const value = text;
      const reset = String(resetValue);
      let retainedDraft = false;

      if (!previous) {
        retainedDraft = value === '' && explicitResetValue === undefined && element.value !== '';
        if (retainedDraft) {
          // An empty SSR field keeps a prehydration draft until the first edit, focus, or update.
          void focused;
          void editorAttributes;
        }
        else {
          initializeTextAreaValue(element, value, reset);
        }
      }
      else {
        if (reset !== previous.reset) {
          element.defaultValue = reset;
        }
        if ((value !== previous.value || previous.retainedDraft) && element.value !== value) {
          element.value = value;
        }
      }

      previous = { value, reset, retainedDraft };
    });
  }

  function publish(event: Event, raw: string, legacy = false) {
    const element = nativeElement;
    if (!element) {
      return;
    }
    const next = textAreaExceedValue(raw, count, composing);
    const notifyLegacy = legacy || event.type === 'compositionend' && raw !== next && next !== text;
    const selection = raw !== next ? [element.selectionStart, element.selectionEnd] : undefined;
    useDefault = false;
    fieldValue.update(next);
    if (notifyLegacy)
      onValueChange?.(next);
    onChange?.(textAreaChangeEvent(event, element, next));
    void tick().then(() => {
      if (!alive || nativeElement !== element || !element.isConnected) {
        return;
      }
      if (element.value !== text)
        element.value = text;
      if (selection)
        element.setSelectionRange(selection[0], selection[1]);
      measure?.sync();
    });
  }
  function handleInput(event: Event & { currentTarget: EventTarget & HTMLTextAreaElement; }) {
    publish(event, event.currentTarget.value, true);
    oninput?.(event);
  }
  function handleKeyDown(event: KeyboardEvent & { currentTarget: HTMLTextAreaElement; }) {
    if (event.key === 'Enter' && !event.isComposing) {
      onPressEnter?.(event);
    }
    onKeyDown?.(event);
    onkeydown?.(event);
  }
  function handleFocus(event: FocusEvent & { currentTarget: HTMLTextAreaElement; }) {
    focused = true;
    onFocus?.(event);
    onfocus?.(event);
  }
  function handleBlur(event: FocusEvent & { currentTarget: HTMLTextAreaElement; }) {
    focused = false;
    field?.onBlur();
    onBlur?.(event);
    onblur?.(event);
  }
  function handleCompositionStart(event: CompositionEvent & { currentTarget: HTMLTextAreaElement; }) {
    composing = true;
    onCompositionStart?.(event);
    oncompositionstart?.(event);
  }
  function handleCompositionEnd(event: CompositionEvent & { currentTarget: HTMLTextAreaElement; }) {
    composing = false;
    publish(event, event.currentTarget.value);
    onCompositionEnd?.(event);
    oncompositionend?.(event);
  }
  function handleClear(event: MouseEvent) {
    const element = nativeElement;
    if (!element) {
      return;
    }
    useDefault = false;
    fieldValue.update('');
    focus();
    onValueChange?.('');
    onChange?.(textAreaChangeEvent(event, element, ''));
    onClear?.();
  }
  function handleMouseDown(
    event: MouseEvent & { currentTarget: EventTarget & HTMLTextAreaElement; }
  ) {
    mouseDown = true;
    removeMouseUp?.();
    const document = event.currentTarget.ownerDocument;
    const up = () => {
      mouseDown = false;
      removeMouseUp?.();
      removeMouseUp = undefined;
    };
    document.addEventListener('mouseup', up);
    removeMouseUp = () => document.removeEventListener('mouseup', up);
    onMouseDown?.(event);
    onmousedown?.(event);
  }
  /** Focuses the textarea. cursor selects the start, end, or all text. */
  export function focus(options?: FocusOptions & { cursor?: 'start' | 'end' | 'all'; }) {
    const element = nativeElement;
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
    nativeElement?.blur();
  }
</script>

<style>
  @media (prefers-reduced-motion: reduce) { textarea[data-ant-input-node], textarea[data-ant-input-node][data-ant-input-mouse-active], [data-ant-input-affix] { transition: none; } }
</style>

{#snippet control()}
  {@const initial = untrack(prepareEditor)}
  {#if initial.value === ''}
    <!-- A hydration marker inside an empty textarea changes its selection direction. -->
    <textarea {...editorAttributes} bind:this={nativeElement} {@attach connectEditor}></textarea>
  {:else}
    <!-- A literal textarea loses its SSR text before Svelte initializes its value. -->
    <svelte:element
      this={'textarea'}
      {...editorAttributes}
      {...initial.valueAttributes}
      bind:this={nativeElement}
      {@attach connectEditor}
    >{initial.body}</svelte:element>
  {/if}
{/snippet}

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`input-prefix:${componentPrefix}`} />{/if}{#if wrapped}
  <span bind:this={wrapper} {hidden} dir={config.direction}
    data-ant-input-affix data-ant-input-prefix={hasCustomPrefix ? componentPrefix : undefined} class={[
      `${componentPrefix}-affix-wrapper ${componentPrefix}-textarea-affix-wrapper`,
      rootClasses,
      variantClasses,
      focused && `${componentPrefix}-affix-wrapper-focused`,
      blocked && `${componentPrefix}-disabled ${componentPrefix}-affix-wrapper-disabled`,
      read && `${componentPrefix}-affix-wrapper-readonly`,
      config.direction === 'rtl' && `${componentPrefix}-affix-wrapper-rtl`,
      resolvedSize === 'large' && `${componentPrefix}-affix-wrapper-lg`,
      resolvedSize === 'small' && `${componentPrefix}-affix-wrapper-sm`,
      showCount && `${componentPrefix}-show-count`,
      (showCount || count?.show) && `${componentPrefix}-textarea-show-count`,
      clear && `${componentPrefix}-textarea-allow-clear`,
      (counter.show || feedback.hasFeedback) && clear && text && `${componentPrefix}-affix-wrapper-input-with-clear-btn`
    ]}
    style={[
        rootStyle,
        resized && (autoSize || showCount || clear) && 'height:auto'
      ].filter(
        Boolean
      ).join(
        ';'
      )} data-count={typeof counter.content === 'string' ? counter.content : undefined}>
    {@render control()}
    <span class={`${componentPrefix}-suffix`}>
      {#if clear}<button type="button" aria-label={config.locale.clearText} class={[
          `${componentPrefix}-clear-icon`,
          !canClear && `${componentPrefix}-clear-icon-hidden`,
          (counter.show || feedback.hasFeedback) && `${componentPrefix}-clear-icon-has-suffix`,
          contextClasses?.clear,
          localClasses?.clear
        ]} style={inlineStyleText(contextStyles?.clear, localStyles?.clear)}
        onpointerdown={event => event.preventDefault()} onclick={handleClear}>
        {#if typeof clear.clearIcon === 'function'}{@render clear.clearIcon()}{:else if clear.clearIcon === undefined}<Icon name="close-circle-filled" />{:else}{clear.clearIcon || '✖'}{/if}
      </button>{/if}{#if feedback.hasFeedback}<span class={`${componentPrefix}-textarea-suffix`}>{#if feedback.icon}<FormFeedbackIcon descriptor={feedback.icon} />{/if}</span>{/if}{#if counter.show}<span class={[
          `${componentPrefix}-data-count`,
          contextClasses?.count,
          localClasses?.count
        ]} style={inlineStyleText(contextStyles?.count, localStyles?.count)}>
        {#if typeof counter.content === 'function'}{@render counter.content(counter.info)}{:else if counter.content !== false && counter.content !== true}{counter.content}{/if}
      </span>{/if}
    </span>
  </span>
{:else}{@render control()}{/if}
