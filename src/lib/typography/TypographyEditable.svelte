<script lang="ts">
  // Coordinates the Typography text editor. Enter, Escape, and blur produce different completion
  // outcomes.
  import { onDestroy, tick, untrack } from 'svelte';
  import type { Snippet } from 'svelte';
  import { provideFormField, useFormField } from '../form/form-context';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { getTypographyPrefixCss } from './typography-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { typographyEditKey, typographyEditValue } from './typography.engine';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import type { CSSStyle } from '../style/inline-style.types';
  import type { TypographyEditConfig, TypographySlots } from './typography.types';
  import TextArea from '../input/TextArea.svelte';
  import TypographyIcon from './TypographyIcon.svelte';
  import TypographyContent from './TypographyContent.svelte';

  let {
    value,
    prefixCls,
    direction,
    component,
    class: className,
    style,
    classNames,
    styles,
    maxLength,
    autoSize = true,
    enterIcon,
    onSave,
    onCancel,
    onEnd,
    children
  }: {
    value: string;
    prefixCls: string;
    direction: 'ltr' | 'rtl';
    component: keyof HTMLElementTagNameMap;
    class?: string;
    style?: CSSStyle;
    classNames: TypographySlots;
    styles: TypographySlots<CSSStyle>;
    maxLength?: number;
    autoSize?: TypographyEditConfig['autoSize'];
    enterIcon?: TypographyEditConfig['enterIcon'];
    onSave: (value: string) => void;
    onCancel: () => void;
    onEnd?: () => void;
    children?: Snippet;
  } = $props();

  const field = useFormField();
  const config = useConfig();
  const componentTheme = useComponentTheme('Typography');
  let rootStyle = $derived(inlineStyleText(componentTheme.style, styles.root, style));
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(prefixCls !== 'ant-typography');
  let prefixCss = $derived(runtimeStyles && getTypographyPrefixCss(prefixCls));
  provideFormField(field ? {
    get status() { return field.status; },
    get invalid() { return field.invalid; },
    get disabled() { return field.disabled; },
    required: false,
    describedBy: undefined,
    // The editor does not register as a control in the outer FormItem or emit its blur and value.
    onBlur() {}
  } : undefined);
  let current = $state(untrack(() => value));
  let textarea = $state<HTMLTextAreaElement>();
  let composing = false;
  let lastKey: number | undefined;
  let initialFocus = false;
  let confirming = false;

  onDestroy(() => {
    confirming = true;
  });

  function finish(action: () => void) {
    // Native blur during textarea removal must not repeat an Enter or Escape already handled.
    confirming = true;
    action();
    void tick().then(() => {
      if (textarea?.isConnected) confirming = false;
    });
  }

  $effect(() => {
    current = value;
  });

  $effect(() => {
    const element = textarea;
    if (!element || initialFocus) {
      return;
    }
    initialFocus = true;
    let active = true;
    void tick().then(() => {
      if (!active || !element.isConnected) {
        return;
      }
      element.focus();
      element.setSelectionRange(element.value.length, element.value.length);
    });
    return () => {
      active = false;
    };
  });

  function getKeyCode(event: KeyboardEvent) {
    return event.keyCode || (event.key === 'Enter' ? 13 : event.key === 'Escape' ? 27 : 0);
  }

  function getEditAction(event: KeyboardEvent) {
    return typographyEditKey(lastKey, {
      keyCode: getKeyCode(event),
      ctrlKey: event.ctrlKey,
      altKey: event.altKey,
      metaKey: event.metaKey,
      shiftKey: event.shiftKey
    }, composing);
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (composing) {
      return;
    }
    lastKey = getKeyCode(event);
    if (!event.isComposing && getEditAction(event) === 'save') {
      // The textarea's default Enter would replace selected text before keyup saves the draft.
      event.preventDefault();
    }
  }

  function handleKeyUp(event: KeyboardEvent) {
    const action = getEditAction(event);
    if (action === 'save') {
      const end = onEnd;
      finish(() => {
        onSave(current.trim());
        end?.();
      });
    }
    else if (action === 'cancel') {
      finish(onCancel);
    }
  }

  function handleBlur(event: FocusEvent) {
    if (confirming) {
      return;
    }
    const element = textarea;
    const value = current.trim();
    if (event.relatedTarget !== null) {
      onSave(value);
      return;
    }
    // Chromium fires blur before removing focused DOM. Svelte teardown follows.
    void tick().then(() => {
      if (!confirming && element?.isConnected) onSave(value);
    });
  }
</script>

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`typography-prefix:${prefixCls}`} />{/if}<div data-ant-typography-prefix={hasCustomPrefix ? prefixCls : undefined}
  class={[prefixCls, componentTheme.className,
  `${prefixCls}-edit-content`, direction === 'rtl' && `${prefixCls}-rtl`,
  `${prefixCls}-${component}`, className, classNames.root, 'ant-typography-css-var',
  config.theme.compact && 'ant-typography-compact']}
  style={rootStyle}>
  <TextArea value={current} onChange={event => {
    current = typographyEditValue(event.target.value);
  }}
    onKeyDown={handleKeyDown} onkeyup={handleKeyUp} onBlur={handleBlur}
    onCompositionStart={() => { composing = true; }} onCompositionEnd={() => { composing = false; }}
    {maxLength} {autoSize} rows={1} dir={direction} class={classNames.textarea} style={styles.textarea}
    bind:nativeElement={textarea} />
  {#if enterIcon === undefined}
    <TypographyIcon name="enter" class={`${prefixCls}-edit-content-confirm`} />
  {:else if typeof enterIcon === 'function'}
    {@render enterIcon(`${prefixCls}-edit-content-confirm`)}
  {:else}<TypographyContent value={enterIcon} />{/if}
  {@render children?.()}
</div>
