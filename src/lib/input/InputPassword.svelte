<script module lang="ts">
  export type { InputPasswordProps } from './input-password.types';
</script>

<script lang="ts">
  // Manages password visibility and delegates editing to Input. The ref points to the same text
  // editor.
  import { onDestroy, untrack } from 'svelte';
  import Input from './Input.svelte';
  import { createInputValue } from './input-value.svelte';
  import { useConfig } from '../config-provider/config-context';
  import { useVariant } from '../config-provider/variant.svelte';
  import { useForm, useFormField } from '../form/form-context';
  import { inputPasswordIcons } from './input-password-icons';
  import { getInputPasswordPrefixCss } from './input-password-prefix.engine';
  import { prefixedIconClass } from '../icon/icon-prefix.engine';
  import { mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import type { InputPasswordProps } from './input-password.types';
  import type { InputSemanticSlots, InputStyle } from './input.types';

  let {
    value = $bindable(),
    value: providedValue,
    inputElement = $bindable(),
    nativeElement = $bindable(),
    action = 'click',
    visibilityToggle = true,
    iconRender,
    disabled,
    variant,
    suffix,
    prefixCls: customizePrefixCls,
    inputPrefixCls: customizeInputPrefixCls,
    class: className = '',
    style,
    classNames,
    styles,
    ...attributes
  }: InputPasswordProps = $props();

  const config = useConfig();
  const fieldValue = createInputValue(() => value, () => providedValue, next => { value = next; });
  let componentPrefix = $derived(config.getPrefixCls('input-password', customizePrefixCls));
  let inputPrefix = $derived(config.getPrefixCls('input', customizeInputPrefixCls));
  const runtimeStyles = useRuntimeStyles();
  let prefixCss = $derived(
    runtimeStyles && getInputPasswordPrefixCss(inputPrefix, componentPrefix)
  );
  const variantContext = useVariant('inputPassword', () => ({ variant }), 'input');
  const form = useForm();
  const field = useFormField();
  const slots = ['root', 'input', 'prefix', 'suffix', 'clear', 'count'] as const;
  let input: {
    focus(options?: FocusOptions & { cursor?: 'start' | 'end' | 'all'; }): void;
    blur(): void;
    select(): void;
    setSelectionRange(
      start: number,
      end: number,
      direction?: 'forward' | 'backward' | 'none'
    ): void;
  } | undefined = $state();
  let visible = $state(untrack(() =>
    typeof visibilityToggle === 'object' ? visibilityToggle.visible ?? false : false
  ));
  let applyPendingVisibility: (() => void) | undefined;
  let controlledVisible = $derived(
    typeof visibilityToggle === 'object' ? visibilityToggle.visible : undefined
  );
  let blocked = $derived(
    disabled ?? field?.disabled ?? form?.disabled ?? config.componentDisabled
  );
  let activation = untrack(readActivation);
  let appearance = $derived(variantContext.variant);
  let info = $derived<{ props: InputPasswordProps; }>({
    props: {
      ...attributes,
      value,
      inputElement,
      nativeElement,
      action,
      visibilityToggle,
      iconRender,
      disabled: blocked,
      variant: appearance,
      suffix,
      prefixCls: customizePrefixCls,
      inputPrefixCls: customizeInputPrefixCls,
      class: className,
      style,
      classNames,
      styles
    }
  });
  let contextClasses = $derived(
    typeof config.inputPassword?.classNames === 'function'
      ? config.inputPassword.classNames(info)
      : config.inputPassword?.classNames
  );
  let localClasses = $derived(typeof classNames === 'function' ? classNames(info) : classNames);
  let contextStyles = $derived(
    typeof config.inputPassword?.styles === 'function'
      ? config.inputPassword.styles(info)
      : config.inputPassword?.styles
  );
  let localStyles = $derived(typeof styles === 'function' ? styles(info) : styles);
  let mergedClasses = $derived<InputSemanticSlots>(Object.fromEntries(slots.map(slot => [
    slot,
    [contextClasses?.[slot], localClasses?.[slot]].filter(Boolean).join(' ')
  ])));
  let mergedStyles = $derived<InputSemanticSlots<InputStyle>>({
    ...Object.fromEntries(slots.map(slot => [
      slot,
      mergeInlineStyleLayers(contextStyles?.[slot], localStyles?.[slot])
    ])),
    root: mergeInlineStyleLayers(contextStyles?.root, config.inputPassword?.style, localStyles?.root, style)
  });
  let renderer = $derived(iconRender ?? config.inputPassword?.iconRender);
  let icon = $derived(renderer?.(visible));

  $effect(() => {
    const next = controlledVisible;
    if (next === undefined) return;

    // Controlled acknowledgement follows the click and the wrapper's focus action.
    let pending = true;
    queueMicrotask(() => {
      if (pending) visible = next;
    });
    return () => { pending = false; };
  });

  $effect.pre(() => {
    // An owner render can apply the request to the surviving field before focus moves.
    void info;
    applyPendingVisibility?.();
    // Nested events use the settings of the render that owns the toggle.
    activation = readActivation();
  });

  onDestroy(() => { applyPendingVisibility = undefined; });

  function readActivation() {
    return { blocked, visible, controlled: controlledVisible !== undefined, toggle: visibilityToggle };
  }

  function requestLocalVisibility(next: boolean) {
    // Keep this outside Svelte's queue until the owner renders or the native action ends.
    const apply = () => {
      if (applyPendingVisibility === apply) {
        applyPendingVisibility = undefined;
        visible = next;
      }
    };
    applyPendingVisibility = apply;
    queueMicrotask(apply);
  }

  function handleVisibleChange() {
    const { blocked, visible: currentVisible, controlled, toggle } = activation;
    if (blocked) {
      return;
    }

    const nextVisible = !currentVisible;
    if (!controlled) requestLocalVisibility(nextVisible);
    if (typeof toggle === 'object') toggle.onVisibleChange?.(nextVisible);
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Enter' && event.key !== ' ') {
      return;
    }

    event.preventDefault();
    if (!event.repeat) handleVisibleChange();
  }

  /** Focuses the input. cursor controls selection as in Input. */
  export function focus(options?: FocusOptions & { cursor?: 'start' | 'end' | 'all'; }) {
    input?.focus(options);
  }

  export function blur() {
    input?.blur();
  }

  export function select() {
    input?.select();
  }

  export function setSelectionRange(
    start: number,
    end: number,
    direction?: 'forward' | 'backward' | 'none'
  ) {
    input?.setSelectionRange(start, end, direction);
  }
</script>

<style>
  [data-ant-input-password-icon] {
    border: 0;
    padding: 0;
    background: transparent;
    font: inherit;
  }
  [data-ant-input-password-glyph] {
    display: inline-flex;
    align-items: center;
    line-height: 0;
  }
  svg {
    width: 1em;
    height: 1em;
  }
</style>

{#snippet passwordSuffix()}
  {#if visibilityToggle}
    <!-- svelte-ignore a11y_mouse_events_have_key_events (Like upstream, Enter and Space toggle visibility. Focus alone leaves it unchanged.) -->
    <button
      type="button"
      class={`${componentPrefix}-icon`}
      data-ant-input-password-icon
      tabindex={blocked ? -1 : typeof visibilityToggle === 'object'
        ? visibilityToggle.tabIndex ?? 0
        : 0}
      aria-disabled={blocked}
      aria-pressed={visible}
      aria-label={visible ? config.locale.global?.hide : config.locale.global?.show}
      onmousedown={event => event.preventDefault()}
      onmouseup={event => event.preventDefault()}
      onkeydown={handleKeyDown}
      onclick={action === 'click' ? handleVisibleChange : undefined}
      onmouseover={action === 'hover' ? handleVisibleChange : undefined}
    >
      {#if renderer}
        {#if typeof icon === 'function'}{@render icon()}{:else if icon !== true && icon !== false}{icon ?? ''}{/if}
      {:else}
        {@const glyph = visible ? 'eye' : 'eye-invisible'}
        <span class={prefixedIconClass(config.iconPrefixCls, glyph)} data-ant-input-password-glyph
          aria-hidden="true">
          <svg viewBox="64 64 896 896" fill="currentColor" focusable="false" aria-hidden="true">
            {#each inputPasswordIcons[glyph] as path}<path d={path} />{/each}
          </svg>
        </span>
      {/if}
    </button>
  {/if}{#if typeof suffix === 'function'}{@render suffix()}{:else if suffix !== true && suffix !== false}{suffix ?? ''}{/if}
{/snippet}

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`input-password-prefix:${inputPrefix}:${componentPrefix}`} />{/if}<Input
  {...attributes}
  bind:value={() => fieldValue.current, fieldValue.update}
  bind:inputElement
  bind:nativeElement
  bind:this={input}
  type={visible ? 'text' : 'password'}
  prefixCls={inputPrefix}
  disabled={blocked}
  variant={appearance}
  class={[
    componentPrefix,
    config.inputPassword?.class,
    className,
    attributes.size && `${componentPrefix}-${attributes.size}`
  ].filter(Boolean).join(' ')}
  classNames={mergedClasses}
  styles={mergedStyles}
  suffix={passwordSuffix}
/>
