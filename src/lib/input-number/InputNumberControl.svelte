<script lang="ts" generics="Value extends InputNumberValue = number">
  // Tracks draft text separately from the committed number. Formatting, stepping, and blur rely on
  // decimal operations.
  import { onDestroy, untrack } from 'svelte';
  import { useConfig } from '../config-provider/config-context';
  import { useVariant } from '../config-provider/variant.svelte';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import type { CSSStyle } from '../style/inline-style.types';
  import { getInputNumberPrefixCss } from './input-number-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { useCompact } from '../space/space-compact-context';
  import { compactClasses } from '../space/space-compact.engine';
  import { useForm, useFormField } from '../form/form-context';
  import { useFormItemStatusContext } from '../form/form-item-status';
  import { useFormFeedback } from '../form/form-feedback-context';
  import FormFeedbackIcon from '../form/FormFeedbackIcon.svelte';
  import RenderContent from '../RenderContent.svelte';
  import { formatInputNumber, normalizeInputNumber } from './input-number.engine';
  import {
    commitInputNumberValue,
    inputNumberDecimal,
    inputNumberValue,
    isInputNumberValueInRange,
    parseInputNumberValue,
    resolveInputNumberValueOptions,
    stepInputNumberValue
  } from './input-number-value.engine';
  import { getDecupleSteps, getNumberPrecision, validateNumber } from './decimal-format.engine';
  import { toFixed, type MiniDecimal } from './mini-decimal.engine';
  import {
    createInputNumberRef,
    focusInputNumber,
    recordInputNumberCursor,
    restoreInputNumberCursor
  } from './input-number.dom';
  import type {
    InputNumberFocusOptions,
    InputNumberProps,
    InputNumberRef,
    InputNumberSlots,
    InputNumberStepInfo,
    InputNumberValue
  } from './input-number.types';
  import { ruRU } from '../types';
  import InputNumberAction from './InputNumberAction.svelte';

  let {
    value,
    writeValue,
    inputElement = $bindable(),
    nativeElement = $bindable(),
    ref = $bindable(),
    ...props
  }: InputNumberProps<Value> & {
    writeValue: (value: Value | null, fromBlur?: boolean) => void;
  } = $props();
  const config = useConfig();
  const variantContext = useVariant('inputNumber', () => props);
  const componentTheme = useComponentTheme('InputNumber');
  const compact = useCompact();
  const form = useForm();
  let control = $state<HTMLInputElement>();
  let controlRoot = $state<HTMLDivElement>();
  let controlRef = $state.raw<InputNumberRef>();
  const field = useFormField(() => ref ?? controlRef);
  const itemStatus = useFormItemStatusContext();
  const feedback = useFormFeedback();
  const generatedId = $props.id();
  const initialDefault = untrack(() => props.defaultValue);
  const resets = new Set<ReturnType<typeof setTimeout>>();
  let focused = $state(false);
  let composing = false;
  let alive = true;
  let publishing = false;
  let userTyping = false;
  let shiftKey = false;
  let cursor: ReturnType<typeof recordInputNumberCursor>;
  let frame: { view: Window; id: number; } | undefined;
  let previousValue = untrack(() => value);
  // Use the mount default only until value is defined. Native reset reads initialDefault.
  let defaultValueFallback = $state(previousValue === undefined ? initialDefault : undefined);
  let previousPrecision = untrack(() => props.precision);
  let previousFormatter = untrack(() => props.formatter);
  let previousReset = untrack(() => form?.resetKey);
  let decimal = $derived(inputNumberDecimal(value === undefined ? defaultValueFallback : value,
    props.stringMode ?? false));
  let options = $derived(resolveInputNumberValueOptions(props));
  let precision = $derived(options.precision);
  let resolvedValue = $derived(inputNumberValue(decimal, props.stringMode ?? false));
  let size = $derived(props.size ?? compact?.size ?? config.componentSize);
  let status = $derived(
    props.status || ('status' in itemStatus ? itemStatus.status : field?.status)
  );
  let disabled = $derived(props.disabled ?? field?.disabled ?? form?.disabled
    ?? config.componentDisabled);
  let readonly = $derived(props.readonly ?? props.readOnly);
  let prefixCls = $derived(config.getPrefixCls('input-number', props.prefixCls));
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(prefixCls !== 'ant-input-number');
  let prefixCss = $derived(runtimeStyles && getInputNumberPrefixCss(prefixCls));
  let variant = $derived(variantContext.variant);
  let mode = $derived(props.mode ?? 'input');
  let controls = $derived(props.controls !== false && !disabled && !readonly);
  let icons = $derived(typeof props.controls === 'object' ? props.controls : {});
  // The upstream wrapper forwards direct handlers after choosing its icons. An own undefined
  // therefore clears the icon too. Removing the prop restores the wrapper's choice.
  let hasUpHandler = $derived(Object.hasOwn(props, 'upHandler'));
  let hasDownHandler = $derived(Object.hasOwn(props, 'downHandler'));
  let upIcon = $derived(hasUpHandler ? props.upHandler : icons.upIcon);
  let downIcon = $derived(hasDownHandler ? props.downHandler : icons.downIcon);
  let controlId = $derived(props.id ?? field?.id ?? `ant-input-number-${generatedId}`);
  let fieldName = $derived(props.name ?? field?.name);
  // Serialize ARIA from the decimal string to preserve stringMode precision.
  let numericAria: Record<string, InputNumberValue | undefined> = $derived({
    'aria-valuenow': resolvedValue ?? undefined,
    'aria-valuemin': options.min
      ? inputNumberValue(options.min, props.stringMode ?? false) ?? undefined : undefined,
    'aria-valuemax': options.max
      ? inputNumberValue(options.max, props.stringMode ?? false) ?? undefined : undefined
  });
  let upValue = $derived(stepInputNumberValue(decimal, 1, options));
  let downValue = $derived(stepInputNumberValue(decimal, -1, options));
  let editor = $state.raw(untrack(() => ({ text: formatValue(decimal), dirty: false })));
  let parsed = $derived(parseInputNumberValue(editor.text, props));
  let outOfRange = $derived(!decimal.isInvalidate() && !isInputNumberValueInRange(decimal, options)
    || !parsed.isInvalidate() && !isInputNumberValueInRange(parsed, options));
  let blurState = untrack(captureCommitState);
  let info = $derived({ props: {
    ...props,
    value,
    size,
    disabled,
    controls: controls ? props.controls ?? true : false
  } } as { props: InputNumberProps<InputNumberValue>; });
  let contextClasses = $derived(typeof config.inputNumber?.classNames === 'function'
    ? config.inputNumber.classNames(info) : config.inputNumber?.classNames);
  let localClasses = $derived(typeof props.classNames === 'function'
    ? props.classNames(info) : props.classNames);
  let contextStyles = $derived(typeof config.inputNumber?.styles === 'function'
    ? config.inputNumber.styles(info) : config.inputNumber?.styles);
  let localStyles = $derived(typeof props.styles === 'function'
    ? props.styles(info) : props.styles);
  const semanticSlots = ['root', 'prefix', 'suffix', 'input', 'actions', 'action'] as const;
  let classes = $derived(mergeClassSlots(
    { root: componentTheme.className },
    contextClasses,
    localClasses
  ));
  let styles = $derived(mergeStyleSlots(
    { root: componentTheme.style },
    contextStyles,
    { root: config.inputNumber?.style },
    localStyles,
    { root: props.style }
  ));
  const owned = new Set([
    'value', 'defaultValue', 'stringMode', 'min', 'max', 'step', 'precision', 'decimalSeparator',
    'formatter', 'parser', 'controls', 'upHandler', 'downHandler', 'keyboard', 'changeOnWheel',
    'changeOnBlur', 'mode', 'size',
    'status', 'variant', 'readOnly', 'readonly', 'disabled', 'prefix', 'suffix',
    'rootClassName', 'prefixCls', 'class', 'style', 'classNames',
    'styles', 'name',
    'inputElement', 'nativeElement', 'ref', 'autoFocus', 'autoComplete', 'tabIndex', 'maxLength',
    'onValueChange', 'onChange', 'onInput', 'onStep', 'onPressEnter', 'onFocus', 'onBlur',
    'onKeyDown',
    'onKeyUp', 'onMouseDown', 'onClick', 'onMouseUp', 'onMouseLeave', 'onMouseMove', 'onMouseEnter',
    'onMouseOut', 'oninput', 'onkeydown', 'onkeyup', 'onfocus', 'onblur', 'oncompositionstart',
    'oncompositionend', 'onbeforeinput'
  ]);
  let attributes = $derived(Object.fromEntries(Object.entries(props)
    .filter(([key]) => !owned.has(key))));

  function mergeClassSlots(...layers: readonly (InputNumberSlots | undefined)[]) {
    const result: InputNumberSlots = {};

    for (const slot of semanticSlots) {
      const classes = layers.map(layer => layer?.[slot]);
      result[slot] = classes.filter(Boolean).join(' ') || undefined;
    }

    return result;
  }

  function mergeStyleSlots(...layers: readonly (InputNumberSlots<CSSStyle> | undefined)[]) {
    const result: InputNumberSlots = {};

    for (const slot of semanticSlots) {
      const styles = layers.map(layer => layer?.[slot]);
      result[slot] = inlineStyleText(...styles) || undefined;
    }

    return result;
  }

  $effect.pre(() => {
    // Native blur on DOM removal precedes teardown of the outer keyed block. Like the
    // rc-input-number closure, the handler uses the last live render.
    blurState = captureCommitState();
  });

  $effect.pre(() => {
    const current = value;
    const nextPrecision = props.precision;
    const formatter = props.formatter;
    const resetKey = form?.resetKey;
    const changed = !Object.is(current, previousValue);
    const formatted = nextPrecision !== previousPrecision || formatter !== previousFormatter;
    const resetChanged = resetKey !== previousReset;

    if (current !== undefined) {
      defaultValueFallback = undefined;
    }

    if (changed || formatted || resetChanged) {
      untrack(() => {
        // Keep the draft during a formatting change when the field has no committed number.
        if (!changed && !resetChanged && decimal.isInvalidate()) {
          return;
        }

        const next = parseInputNumberValue(editor.text, props);
        const nonFinite = typeof current === 'number' && !Number.isFinite(current);

        if (!changed || formatted || resetChanged || nonFinite
          || !decimal.equals(next) || !userTyping || formatter) {
          editor = { text: formatValue(decimal, changed && userTyping), dirty: false };
        }
      });
    }

    previousValue = current;
    previousPrecision = nextPrecision;
    previousFormatter = formatter;
    previousReset = resetKey;
  });

  $effect(() => {
    const input = control;
    const root = controlRoot;
    if (!input || !root) {
      return;
    }

    const handle = createInputNumberRef(input, root);
    ref = handle;
    if (alive) controlRef = untrack(() => ref ?? handle);

    return () => {
      controlRef = undefined;
      if (ref === handle) ref = undefined;
    };
  });

  $effect(() => {
    const input = control;
    if (!input) {
      return;
    }

    input.setCustomValidity(!disabled && !readonly && (parsed.isNaN() || outOfRange)
      ? config.locale.inputNumber?.invalidNumber ?? ruRU.inputNumber.invalidNumber : '');

    return () => input.setCustomValidity('');
  });

  $effect(() => {
    void editor.text;
    untrack(() => {
      if (props.formatter && focused) restoreInputNumberCursor(control, cursor);
    });
  });

  $effect(() => {
    const input = control;
    if (!props.changeOnWheel || !focused || !input) {
      return;
    }

    function wheel(event: WheelEvent) {
      changeStep(event.deltaY < 0 ? 1 : -1, 'wheel');
      event.preventDefault();
    }

    input.addEventListener('wheel', wheel, { passive: false });

    return () => input.removeEventListener('wheel', wheel);
  });

  onDestroy(() => {
    alive = false;
    for (const reset of resets) clearTimeout(reset);
    cancelInputFrame();
  });

  function setControl(node: HTMLInputElement | undefined) {
    control = node;
    inputElement = node;
  }

  function setControlRoot(node: HTMLDivElement | undefined) {
    controlRoot = node;
    nativeElement = node;
  }

  export function focus(options?: InputNumberFocusOptions) {
    if (alive) focusInputNumber(control, options);
  }

  export function blur() {
    if (alive) control?.blur();
  }

  function formatValue(current: MiniDecimal, typing = false, input?: string): string {
    const text = current.isInvalidate() ? current.toString(false) : current.toString(!typing);

    if (props.formatter) {
      return props.formatter(text, {
        userTyping: typing,
        input: input ?? untrack(() => control?.value ?? '')
      });
    }
    if (typing) {
      return text;
    }
    if (!props.stringMode) {
      const number = formatInputNumber(current.isInvalidate() ? null
        : normalizeInputNumber(current.toNumber()), precision);

      return props.decimalSeparator ? number.replace('.', props.decimalSeparator) : number;
    }
    if (!validateNumber(text)) {
      return text;
    }

    const digits = precision ?? Math.max(getNumberPrecision(text),
      getNumberPrecision(untrack(() => props.step ?? 1)));

    return toFixed(text, props.decimalSeparator || '.', digits);
  }

  function captureCommitState(receiver?: typeof props) {
    const currentProps = { ...props };
    return {
      props: currentProps, decimal, options, disabled, readonly,
      publish: prepareValueChange(receiver ?? currentProps)
    };
  }

  function prepareValueChange(receiver = props) {
    const { stringMode, onChange, onValueChange } = receiver;
    const current = resolvedValue;
    const write = writeValue;

    return (next: MiniDecimal, fromBlur = false) => {
      const result = inputNumberValue(next, stringMode ?? false) as Value | null;
      if (result === current) return result;

      const wasPublishing = publishing;
      publishing = true;
      try {
        if (alive) {
          write(result, fromBlur);
          if (alive) {
            const reflectedValue = fromBlur ? result : value;
            // Let the value effect update the editor when a binding setter removes value.
            if (reflectedValue !== undefined) {
              previousValue = reflectedValue;
            }
          }
        }

        onChange?.call(receiver, result);
        if (alive) onValueChange?.call(receiver, result);
      }
      finally {
        publishing = wasPublishing;
      }

      return result;
    };
  }

  function collect(text: string) {
    const onInput = props.onInput;
    cursor = recordInputNumberCursor(control);
    editor = { text, dirty: true };

    if (!composing) {
      const publish = prepareValueChange();
      const currentOptions = options;
      const parsed = parseInputNumberValue(text, props);
      const next = commitInputNumberValue(parsed, currentOptions, true);

      if (next) {
        publish(next);

        if (alive && props.formatter
          && inputNumberValue(next, props.stringMode ?? false) === resolvedValue) {
          editor = { text: formatValue(next, true, text), dirty: true };
        }
      }
    }

    if (alive) blurState = captureCommitState();
    onInput?.call(props, text);
    if (!alive) {
      return;
    }

    const view = control?.ownerDocument.defaultView;
    if (!view) {
      return;
    }
    cancelInputFrame();

    const id = view.requestAnimationFrame(() => {
      frame = undefined;
      if (alive && !props.parser && text.includes('。')) collect(text.replace(/。/g, '.'));
    });
    frame = { view, id };
  }

  function cancelInputFrame() {
    if (!frame) return;

    frame.view.cancelAnimationFrame(frame.id);
    frame = undefined;
  }

  function flush(
    current: ReturnType<typeof captureCommitState>,
    draft: typeof editor,
    input?: HTMLInputElement
  ) {
    if (!draft.dirty && !current.props.stringMode || composing
      || current.disabled || current.readonly) {
      return;
    }

    const next = parseInputNumberValue(draft.text, current.props);
    const committed = commitInputNumberValue(next.isNaN() ? current.decimal : next,
      current.options, false);

    if (committed) current.publish(committed, input !== undefined);
    if (!alive) {
      return;
    }

    if (input) {
      editor = { text: editor.text, dirty: false };
      queueMicrotask(() => {
        if (!alive || !input.isConnected) {
          return;
        }

        previousValue = value;
        editor = { text: formatValue(decimal), dirty: false };
      });
    }
    else {
      editor = { text: formatValue(decimal), dirty: false };
    }
  }

  function changeStep(direction: 1 | -1, emitter: InputNumberStepInfo['emitter']) {
    if (!alive || disabled || readonly || composing) {
      return;
    }

    const shifted = shiftKey;
    const currentOptions = options;
    const next = stepInputNumberValue(decimal, direction, currentOptions, shifted);
    if (!next) {
      return;
    }

    const publish = prepareValueChange();
    const onStep = props.onStep;
    const info: InputNumberStepInfo = {
      offset: shifted ? getDecupleSteps(currentOptions.step) : currentOptions.step,
      type: direction === 1 ? 'up' : 'down',
      emitter
    };

    userTyping = false;
    const result = publish(next);
    if (alive) editor = { text: formatValue(decimal), dirty: false };
    onStep?.call(props, result as Value, info);
    if (alive) control?.focus();
  }

  function handleInput(event: Event & { currentTarget: EventTarget & HTMLInputElement; }) {
    if (!alive || disabled || readonly) {
      return;
    }

    collect(event.currentTarget.value);
    if (alive) props.oninput?.(event);
  }

  function handleKeydown(
    event: KeyboardEvent & { currentTarget: EventTarget & HTMLInputElement; }
  ) {
    const keyboard = props.keyboard;
    const enter = event.key === 'Enter' ? { state: captureCommitState(props), draft: editor } : undefined;

    props.onKeyDown?.(event);
    if (!alive) {
      return;
    }

    props.onkeydown?.(event);
    if (!alive || event.defaultPrevented || event.isComposing
      || composing || disabled || readonly) {
      return;
    }

    userTyping = true;
    shiftKey = event.shiftKey;
    if (enter) {
      userTyping = false;
      flush(enter.state, enter.draft);
      enter.state.props.onPressEnter?.call(props, event);
      return;
    }
    if (keyboard !== false && ['Up', 'Down', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault();
      changeStep(event.key === 'Up' || event.key === 'ArrowUp' ? 1 : -1, 'keyboard');
    }
  }

  function handleKeyup(event: KeyboardEvent & { currentTarget: EventTarget & HTMLInputElement; }) {
    userTyping = false;
    shiftKey = false;
    props.onKeyUp?.(event);
    if (alive) props.onkeyup?.(event);
  }

  function handleFocus(event: FocusEvent & { currentTarget: EventTarget & HTMLInputElement; }) {
    if (!alive || !event.currentTarget.isConnected) {
      return;
    }

    focused = true;
    props.onFocus?.(event);
    if (alive) props.onfocus?.(event);
  }

  function commitOnBlur(current: ReturnType<typeof captureCommitState>, input: HTMLInputElement) {
    if (current.props.changeOnBlur === false) return;

    const draft = editor;
    if (!publishing) {
      flush(current, draft, input);
      return;
    }

    // Removing a focused input can dispatch blur before Svelte runs its cleanup.
    queueMicrotask(() => {
      if (!alive || !input.isConnected || input !== control || focused) return;
      if (props.changeOnBlur !== false) flush(captureCommitState(), draft, input);
    });
  }

  function handleBlur(event: FocusEvent & { currentTarget: EventTarget & HTMLInputElement; }) {
    if (!alive || !event.currentTarget.isConnected) {
      return;
    }

    const current = blurState;
    commitOnBlur(current, event.currentTarget);
    if (!alive) {
      return;
    }

    focused = false;
    userTyping = false;
    field?.onBlur();
    current.props.onBlur?.(event);
    if (alive) current.props.onblur?.(event);
  }

  function handleReset(event: Event) {
    const input = control;
    if (!input || event.target !== input.form) {
      return;
    }

    const reset = setTimeout(() => {
      resets.delete(reset);
      if (event.defaultPrevented || !input.isConnected || input !== control) {
        return;
      }

      composing = false;
      userTyping = false;
      const next = inputNumberValue(inputNumberDecimal(initialDefault, props.stringMode ?? false),
        props.stringMode ?? false) as Value | null;
      writeValue(next);
      previousValue = value;
      editor = { text: formatValue(decimal), dirty: false };
    }, 0);
    resets.add(reset);
  }
</script>

<style>
  .input-number-root {
    max-width: 100%;
    height: var(--ant-control-height);
    min-height: calc(var(--ant-input-number-input-font-size) * var(--ant-line-height) + var(--ant-input-number-padding-block) * 2 + var(--ant-line-width) * 2);
  }
  .input-number-root[data-ant-input-number-size='large'] {
    height: var(--ant-control-height-lg);
    min-height: calc(var(--ant-input-number-input-font-size-lg) * var(--ant-line-height-lg) + var(--ant-input-number-padding-block-lg) * 2 + var(--ant-line-width) * 2);
  }
  .input-number-root[data-ant-input-number-size='small'] {
    height: var(--ant-control-height-sm);
    min-height: calc(var(--ant-input-number-input-font-size-sm) * var(--ant-line-height) + var(--ant-input-number-padding-block-sm) * 2 + var(--ant-line-width) * 2);
  }
  .input-number-input {
    min-width: 0;
    height: 100%;
  }
  .input-number-root .input-number-suffix { height: auto; }
  @media (prefers-reduced-motion: reduce) {
    .input-number-root, .input-number-input, .input-number-actions { transition: none; }
  }
</style>

{#snippet action(direction: 'up' | 'down')}
  {@const isUp = direction === 'up'}
  <InputNumberAction {prefixCls} action={direction} disabled={isUp ? !upValue : !downValue}
    {controlId} content={isUp ? upIcon : downIcon} spinner={mode === 'spinner'}
    fallbackToPlaceholder={isUp ? hasUpHandler : hasDownHandler}
    class={classes.action} style={styles.action}
    onStep={() => changeStep(isUp ? 1 : -1, 'handler')} />
{/snippet}

<svelte:document onreset={handleReset} />
{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`input-number-prefix:${prefixCls}`} />{/if}<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events, a11y_mouse_events_have_key_events (The root receives mouse callbacks. The native input handles keyboard input and focus.) --><div bind:this={() => controlRoot, setControlRoot} class={[
  prefixCls, 'ant-input-number-css-var', 'input-number-root', `${prefixCls}-${variant}`,
  `${prefixCls}-mode-${mode}`, disabled && `${prefixCls}-disabled`, readonly && `${prefixCls}-readonly`,
  focused && !disabled && `${prefixCls}-focused`, focused && `${prefixCls}-mode-${mode}-focused`,
  size === 'large' && `${prefixCls}-lg`, size === 'small' && `${prefixCls}-sm`,
  status && `${prefixCls}-status-${status}`, outOfRange && `${prefixCls}-out-of-range`,
  decimal.isNaN() && `${prefixCls}-not-a-number`, config.direction === 'rtl' && `${prefixCls}-rtl`,
  feedback.hasFeedback && `${prefixCls}-has-feedback`,
  feedback.isFormItemInput && `${prefixCls}-in-form-item`, !controls && `${prefixCls}-without-controls`,
  compactClasses(prefixCls, config.direction, compact), config.inputNumber?.class,
  props.class, props.rootClassName, classes.root
]} style={styles.root} data-ant-number-theme={config.theme.mode}
  data-ant-input-number-prefix={hasCustomPrefix ? prefixCls : undefined}
  data-ant-input-number-size={size}
  onmousedown={event => {
    if (!alive) return;

    const input = control;
    if (input && event.target !== input) {
      input.focus();
      event.preventDefault();
    }
    if (alive) props.onMouseDown?.(event);
  }} onclick={event => {
    if (alive) props.onClick?.(event);
  }}
  onmouseup={event => {
    if (alive) props.onMouseUp?.(event);
  }}
  onmouseleave={event => {
    if (alive) props.onMouseLeave?.(event);
  }}
  onmousemove={event => {
    if (alive) props.onMouseMove?.(event);
  }}
  onmouseenter={event => {
    if (alive) props.onMouseEnter?.(event);
  }}
  onmouseout={event => {
    if (alive) props.onMouseOut?.(event);
  }}>
  {#if mode === 'spinner' && controls}{@render action('down')}{/if}
  {#if props.prefix !== undefined}
    <div class={[`${prefixCls}-prefix`, classes.prefix]} style={styles.prefix}><RenderContent
      value={props.prefix} /></div>
  {/if}
  <!-- svelte-ignore a11y_autofocus (Public autoFocus and HTML autofocus honor the consumer's choice.) -->
  <input {...attributes} {...numericAria} bind:this={() => control, setControl}
    id={controlId} type={props.type ?? 'text'}
    role="spinbutton" class={[`${prefixCls}-input`, 'input-number-input', classes.input]}
    style={styles.input} value={editor.text}
    inputmode={props.inputmode ?? (precision === 0 ? 'numeric' : 'decimal')}
    autocomplete={props.autoComplete ?? props.autocomplete ?? 'off'}
    autofocus={props.autoFocus ?? props.autofocus} tabindex={props.tabIndex ?? props.tabindex}
    maxlength={props.maxLength ?? props.maxlength} step={options.step}
    required={props.required ?? field?.required} {disabled} {readonly}
    aria-label={props['aria-label'] ?? (props['aria-labelledby'] ? undefined : field?.label)}
    aria-invalid={field?.invalid || status === 'error' || props['aria-invalid'] || undefined}
    aria-describedby={[props['aria-describedby'], field?.describedBy].filter(Boolean).join(' ') || undefined}
    oninput={handleInput} onkeydown={handleKeydown} onkeyup={handleKeyup}
    onfocus={handleFocus} onblur={handleBlur}
    onbeforeinput={event => {
      userTyping = true;
      props.onbeforeinput?.(event);
    }}
    oncompositionstart={event => {
      composing = true;
      props.oncompositionstart?.(event);
    }}
    oncompositionend={event => {
      composing = false;
      if (!disabled && !readonly) collect(event.currentTarget.value);
      if (alive) props.oncompositionend?.(event);
    }} />
  {#if props.suffix !== undefined || feedback.hasFeedback}
    <div class={[`${prefixCls}-suffix`, 'input-number-suffix', classes.suffix]}
      style={styles.suffix}><RenderContent value={props.suffix} />{#if feedback.hasFeedback && feedback.icon}<FormFeedbackIcon
      descriptor={feedback.icon} />{/if}
    </div>
  {/if}
  {#if mode === 'spinner' && controls}{@render action('up')}
  {:else if controls}
    <div class={[`${prefixCls}-actions`, 'input-number-actions', classes.actions]} style={styles.actions}>
      {@render action('up')}{@render action('down')}
    </div>
  {/if}
  {#if fieldName}
    <input type="hidden" name={fieldName} value={resolvedValue ?? ''} {disabled} form={props.form} />
  {/if}
</div>
