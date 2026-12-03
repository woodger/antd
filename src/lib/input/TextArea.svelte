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
  import { createTextAreaMeasure, textAreaChangeEvent } from './textarea.dom';
  import { createNativeTextareaValue } from './textarea-value.svelte';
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
  let editorElement = $state<HTMLTextAreaElement>();
  const controlRef = {
    get nativeElement() {
      return wrapper ?? editorElement;
    },
    focus, blur
  };
  const field = useFormField(() => controlRef);
  const itemStatus = useFormItemStatusContext();
  const feedback = useFormFeedback();
  const initialDefault = untrack(() => defaultValue);
  const fieldValue = createInputValue(() => value, () => providedValue, next => { value = next; });
  let useDefault = $state(true);
  let focused = $state(false);
  let mouseDown = $state(false);
  let resized = $state(false);
  let dirty = $state(false);
  let composing = false;
  let alive = true;
  let lastNativeInput: string | undefined;
  let lastInputEdit: { raw: string; value: string; } | undefined;
  let wrapper = $state<HTMLSpanElement>();
  let measure: ReturnType<typeof createTextAreaMeasure> | undefined;
  let removeMouseUp: (() => void) | undefined;
  let text = $derived(String(fieldValue.current ?? (useDefault ? initialDefault : '') ?? ''));
  let blurCallbacks = untrack(readBlurCallbacks);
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
      onbeforeinput: handleBeforeInput,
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
  const nativeEditorValue = createNativeTextareaValue(
    () => text,
    () => attributes.defaultvalue,
    () => {
      void focused;
      void editorAttributes;
    }
  );

  $effect(() => {
    rootElement = wrapper ?? editorElement;
  });
  $effect(() => {
    if (blocked)
      focused = false;
  });
  $effect(() => {
    const element = editorElement;
    if (!element) {
      return;
    }
    const connection = createTextAreaMeasure(element, bounds => handleResize(element, bounds));
    measure = connection;
    return () => {
      connection.destroy();
      if (measure === connection)
        measure = undefined;
    };
  });
  $effect(() => {
    const element = editorElement;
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
  $effect.pre(() => {
    // Native blur may fire as the focused editor's owner is removed.
    blurCallbacks = readBlurCallbacks();
  });

  onDestroy(() => {
    alive = false;
    removeMouseUp?.();
    rootElement = undefined;
  });

  function setEditorElement(element: HTMLTextAreaElement | undefined) {
    lastNativeInput = undefined;
    lastInputEdit = undefined;
    editorElement = element;
    nativeElement = element;
  }

  function readBlurCallbacks() {
    return { onBlur, onblur };
  }

  function handleResize(element: HTMLTextAreaElement, bounds: { width: number; height: number; }) {
    if (!alive || editorElement !== element || !element.isConnected) return;

    onResize?.(bounds);
    if (!alive || editorElement !== element || !element.isConnected) return;

    if (element.style.height) resized = true;
    const view = element.ownerDocument.defaultView;
    if (mouseDown && view?.getComputedStyle(element).resize === 'both') dirty = true;
  }

  function publish(event: Event, raw: string, reportChange = true) {
    const element = editorElement;
    if (!alive || !element) {
      return;
    }

    const notifyValue = onValueChange;
    const notifyChange = reportChange ? onChange : undefined;
    const compositionEnd = event.type === 'compositionend';
    const startingText = compositionEnd ? text : undefined;
    let next = raw;
    if (reportChange) {
      next = textAreaExceedValue(raw, count, composing);
      if (!compositionEnd) lastInputEdit = { raw, value: next };
    }
    else if (lastInputEdit?.raw === raw) {
      next = lastInputEdit.value;
    }
    const reportValue = !compositionEnd || raw !== next && next !== (alive ? text : startingText);
    const selection = raw !== next ? [element.selectionStart, element.selectionEnd] : undefined;
    const change = notifyChange ? textAreaChangeEvent(event, element, next) : undefined;

    // The formatter may dispose the editor. The originating notification still completes.
    if (alive) {
      useDefault = false;
      fieldValue.update(next);
    }
    if (reportValue) notifyValue?.(next);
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
      lastNativeInput = element.value;
      measure?.sync();
    });
  }

  function handleBeforeInput(event: InputEvent & { currentTarget: HTMLTextAreaElement; }) {
    // A new editing attempt may start from the same bound value after a rejection.
    lastNativeInput = event.currentTarget.value;
    lastInputEdit = undefined;
    attributes.onbeforeinput?.(event);
  }

  function handleInput(event: Event & { currentTarget: EventTarget & HTMLTextAreaElement; }) {
    const notify = oninput;
    const element = event.currentTarget;
    const raw = element.value;
    // Chromium can emit several native inputs for a single multiline insertion.
    if (alive) {
      const changed = !event.isTrusted || (raw !== lastNativeInput && raw !== text);
      lastNativeInput = raw;
      publish(event, raw, changed);
    }
    notify?.(event);
    if (alive && editorElement === element) lastNativeInput = element.value;
  }

  function handleKeyDown(event: KeyboardEvent & { currentTarget: HTMLTextAreaElement; }) {
    const notifyEnter = onPressEnter;
    const notifyKey = onKeyDown;
    const notifyNative = onkeydown;
    if (event.key === 'Enter' && !event.isComposing) {
      notifyEnter?.(event);
    }
    notifyKey?.(event);
    notifyNative?.(event);
  }

  function handleFocus(event: FocusEvent & { currentTarget: HTMLTextAreaElement; }) {
    const notify = onFocus;
    const notifyNative = onfocus;
    focused = true;
    notify?.(event);
    notifyNative?.(event);
  }

  function handleBlur(event: FocusEvent & { currentTarget: HTMLTextAreaElement; }) {
    const { onBlur: notify, onblur: notifyNative } = blurCallbacks;
    focused = false;
    field?.onBlur();
    notify?.(event);
    notifyNative?.(event);
  }

  function handleCompositionStart(event: CompositionEvent & { currentTarget: HTMLTextAreaElement; }) {
    const notify = onCompositionStart;
    const notifyNative = oncompositionstart;
    composing = true;
    notify?.(event);
    notifyNative?.(event);
  }

  function handleCompositionEnd(event: CompositionEvent & { currentTarget: HTMLTextAreaElement; }) {
    const notify = onCompositionEnd;
    const notifyNative = oncompositionend;
    composing = false;
    publish(event, event.currentTarget.value);
    notify?.(event);
    notifyNative?.(event);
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

    const change = notifyChange ? textAreaChangeEvent(event, editor ?? element, '') : undefined;
    notifyValue?.('');
    if (change) notifyChange?.(change);
    notifyClear?.();
  }

  function handleMouseDown(
    event: MouseEvent & { currentTarget: EventTarget & HTMLTextAreaElement; }
  ) {
    const notify = onMouseDown;
    const notifyNative = onmousedown;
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
    notify?.(event);
    notifyNative?.(event);
  }

  /** Focuses the textarea. cursor selects the start, end, or all text. */
  export function focus(options?: FocusOptions & { cursor?: 'start' | 'end' | 'all'; }) {
    const element = editorElement;
    if (!alive || !element) return;

    element.focus(options);
    if (alive && editorElement === element && options?.cursor) {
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
</script>

<style>
  @media (prefers-reduced-motion: reduce) { textarea[data-ant-input-node], textarea[data-ant-input-node][data-ant-input-mouse-active], [data-ant-input-affix] { transition: none; } }
</style>

{#snippet control()}
  {@const initial = untrack(nativeEditorValue.prepare)}
  {#if initial.value === ''}
    <!-- A hydration marker inside an empty textarea changes its selection direction. -->
    <textarea {...editorAttributes} bind:this={() => editorElement, setEditorElement}
      {@attach nativeEditorValue.connect}></textarea>
  {:else}
    <!-- A literal textarea loses its SSR text before Svelte initializes its value. -->
    <svelte:element
      this={'textarea'}
      {...editorAttributes}
      {...initial.valueAttributes}
      bind:this={() => editorElement, setEditorElement}
      {@attach nativeEditorValue.connect}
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
        {#if typeof clear.clearIcon === 'function'}{@render clear.clearIcon()}
        {:else if clear.clearIcon === undefined}<Icon name="close-circle-filled" iconName="close-circle" />
        {:else}{clear.clearIcon || '✖'}{/if}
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
