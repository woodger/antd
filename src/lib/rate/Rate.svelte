<script lang="ts">
  import '../style/base.css';
  import './rate.css';
  // Maps pointer position or keys to a rating. Hover previews a value independently of the
  // committed rating.
  import { onDestroy, onMount, untrack } from 'svelte';
  import { useConfig } from '../config-provider/config-context';
  import { prefixedIconClass } from '../icon/icon-prefix.engine';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { useDesignTokenContext, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { useForm, useFormField } from '../form/form-context';
  import { getRateKeyValue, getRatePointerValue, getRateStarClass } from './rate.engine';
  import { getRatePrefixCss } from './rate-prefix.engine';
  import type {
    RateCharacterInfo, RateProps, RateStarNode, RateStarNodeProps, RateStarRenderResult
  } from './rate.types';
  import type { RenderEmptyContent } from '../types';
  import RenderContent from '../RenderContent.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import RateStarTooltip from './RateStarTooltip.svelte';

  type ListEvent<E extends Event> = E & { currentTarget: HTMLUListElement; };

  let {
    prefixCls: customizePrefixCls,
    value,
    defaultValue,
    count = 5,
    allowHalf = false,
    allowClear = true,
    keyboard = true,
    disabled,
    size,
    character,
    characterRender,
    tooltips,
    autoFocus = false,
    tabIndex,
    onChange,
    onHoverChange,
    onFocus,
    onBlur,
    onKeyDown,
    onMouseLeave,
    class: className = '',
    rootClassName = '',
    style,
    nativeElement = $bindable(),
    ...attributes
  }: RateProps = $props();
  const config = useConfig();
  const starIconClass = $derived(prefixedIconClass(config.iconPrefixCls, 'star'));
  let componentPrefix = $derived(config.getPrefixCls('rate', customizePrefixCls));
  const runtimeStyles = useRuntimeStyles();
  let prefixCss = $derived(runtimeStyles && getRatePrefixCss(componentPrefix));
  const componentTheme = useComponentTheme('Rate');
  const tokens = useDesignTokenContext();
  const structuredTransform = $derived.by(() => {
    const transform = tokens.enabled ? tokens.state.token.Rate?.starHoverScale : undefined;
    if (!transform || typeof transform !== 'object') {
      return undefined;
    }

    // The token serializer only handles scalars. Resolve repeated declarations here,
    // before the provider and local styles, without changing the shared theme.
    const values = 'value' in transform ? transform.value : transform;
    const candidates = Array.isArray(values) ? values.flat() : [values];
    let selected = 'scale(1.1)';
    for (const candidate of candidates) {
      if (typeof candidate !== 'string' || !candidate.trim() || /[;{}]/.test(candidate)) {
        continue;
      }

      // SSR has no CSS parser. Hydration resolves browser-specific alternatives.
      if (typeof CSS === 'undefined' || CSS.supports('transform', candidate)) {
        selected = candidate;
      }
    }

    const prefix = tokens.state.prefix;
    const scale = prefix === 'ant' ? selected : `var(--${prefix}-rate-star-hover-scale,${selected})`;
    return `--ant-rate-star-hover-scale:${scale}`;
  });
  const form = useForm();
  let root = $state<HTMLUListElement>();
  let starElements = $state<Array<HTMLLIElement | undefined>>([]);
  const controlRef = {
    get nativeElement() {
      return root;
    },
    focus, blur
  };
  const field = useFormField(() => controlRef);
  let innerValue = $state<number | undefined>(untrack(() => defaultValue || 0));
  let actualValue = $derived(value !== undefined ? value : innerValue);
  let hoverValue = $state<number | null>(null);
  let cleanedValue: number | null = null;
  let focused = $state(false);
  let shownValue = $derived(hoverValue === null ? actualValue : hoverValue);
  let blocked = $derived(
    disabled ?? field?.disabled ?? form?.disabled ?? config.componentDisabled
  );
  const characterRenderer = $derived(
    character != null && typeof character === 'object' && 'render' in character
      ? character : undefined
  );
  const stars = $derived.by(() => {
    const slots = Array(count).fill(0);
    return slots.map((_, index) => prepareStar(index));
  });
  const blurHandlers = $derived({ blocked, onBlur, native: attributes.onfocusout });
  let renderedBlur = untrack(() => blurHandlers);
  const enterHandlers = new WeakMap<KeyboardEvent, (event: ListEvent<KeyboardEvent>) => void>();
  let active = true;
  let resolvedSize = $derived(size ?? config.componentSize);
  let previous = untrack(() => value);

  $effect(() => {
    const next = value;
    if (next !== previous)
      innerValue = next;
    previous = next;
  });
  $effect.pre(() => {
    // A native blur can be dispatched while the rendered list is being removed.
    renderedBlur = blurHandlers;
  });

  onMount(() => {
    if (autoFocus)
      focus();
  });
  onDestroy(() => { active = false; });

  function setRoot(node: HTMLUListElement | undefined) {
    root = node;
    nativeElement = node;
  }

  export function focus() {
    if (active && !blocked) root?.focus();
  }
  export function blur() {
    if (active && !blocked) root?.blur();
  }

  function publishValue(next: number, notify: RateProps['onChange']) {
    if (active) innerValue = next;
    notify?.(next);
  }

  function handleFocusin(event: ListEvent<FocusEvent>) {
    if (!active) return;

    const native = attributes.onfocusin;
    if (!blocked) {
      focused = true;
      onFocus?.();
    }
    native?.call(attributes, event);
  }

  function handleFocusout(event: ListEvent<FocusEvent>) {
    const { blocked: wasBlocked, onBlur: notify, native } = renderedBlur;
    if (!wasBlocked) {
      if (active) focused = false;
      notify?.();
    }
    native?.call(attributes, event);
  }

  function pointerValue(index: number, event: MouseEvent | KeyboardEvent) {
    if (!allowHalf) {
      return index + 1;
    }

    const element = (event.currentTarget as HTMLElement).closest('li');
    if (!element) {
      return index + 1;
    }

    const box = element.getBoundingClientRect();
    const document = element.ownerDocument;
    return getRatePointerValue(
      index,
      'pageX' in event && (event.detail !== 0 || event.pageX !== 0) ? event.pageX : undefined,
      box.left + document.defaultView!.scrollX - (document.documentElement.clientLeft
        || document.body.clientLeft
        || 0),
      element.clientWidth,
      allowHalf,
      config.direction === 'rtl'
    );
  }

  function handleHover(index: number, event: MouseEvent) {
    if (!active || blocked) {
      return;
    }
    const next = pointerValue(index, event);
    if (next !== cleanedValue) {
      hoverValue = next;
      cleanedValue = null;
    }
    onHoverChange?.(next);
  }

  function clearHover() {
    hoverValue = null;
    cleanedValue = null;
    onHoverChange?.(undefined);
  }

  function handleMouseLeave(event: ListEvent<MouseEvent>) {
    if (!active) return;

    const notify = onMouseLeave;
    const native = attributes.onmouseleave;
    if (!blocked) clearHover();
    notify?.(event);
    native?.call(attributes, event);
  }

  function handleClick(index: number, event: MouseEvent | KeyboardEvent) {
    if (!active || blocked) {
      return;
    }
    const next = pointerValue(index, event);
    const reset = allowClear && next === actualValue;
    const notify = onChange;
    clearHover();
    publishValue(reset ? 0 : next, notify);
    if (active) cleanedValue = reset ? next : null;
  }

  function handleKeydown(event: ListEvent<KeyboardEvent>) {
    const fromStar = enterHandlers.get(event);
    if (fromStar) {
      enterHandlers.delete(event);
      fromStar(event);
      return;
    }
    if (!active) return;

    const native = attributes.onkeydown;
    if (!blocked) {
      const notify = onKeyDown;
      const next = keyboard
        ? getRateKeyValue(actualValue, count, allowHalf, event.key, config.direction === 'rtl')
        : undefined;
      if (next !== undefined) {
        publishValue(next, onChange);
        event.preventDefault();
      }
      notify?.(event);
    }
    native?.call(attributes, event);
  }

  function handleStarKeydown(index: number, event: KeyboardEvent) {
    if (event.key !== 'Enter' || !active || blocked) return;

    // The same event reaches the list after the star handler may have replaced or removed it.
    const notify = onKeyDown;
    const native = attributes.onkeydown;
    enterHandlers.set(event, rootEvent => {
      notify?.(rootEvent);
      native?.call(attributes, rootEvent);
    });
    event.preventDefault();
    handleClick(index, event);
  }

  function handleStarHover(event: MouseEvent, index: number) {
    handleHover(index, event);
  }
  function handleStarClick(event: MouseEvent | KeyboardEvent, index: number) {
    handleClick(index, event);
  }

  /** Вычисляет символ и результат звезды подряд до обновления списка DOM. */
  function prepareStar(index: number) {
    const info: RateCharacterInfo = {
      index, count, value: shownValue, allowHalf, disabled: Boolean(blocked), focused,
      prefixCls: `${componentPrefix}-star`, onHover: handleStarHover, onClick: handleStarClick
    };
    const symbol = characterRenderer?.render(info);
    const tooltip = characterRender ? undefined : (tooltips?.[index] ?? undefined);
    // Keep the native wrapper where the owner has supplied its CSS class or style.
    const wrapperTooltip = typeof tooltip === 'object'
      && (tooltip.class !== undefined || tooltip.style !== undefined) ? tooltip : undefined;
    const original: RateStarNode = {
      star: {
        class: getRateStarClass(index, shownValue, allowHalf, focused, componentPrefix),
        style: wrapperTooltip && index < count - 1
          ? 'margin-inline-end:var(--ant-margin-xs);' : undefined
      }
    };
    const result = typeof characterRender === 'object' && characterRender
      ? characterRender.render(original, info) : original;

    return { info, symbol, original, result, tooltip, wrapperTooltip };
  }
</script>

<style>
  [data-ant-rate-star] > button {
    display: block;
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    line-height: inherit;
    cursor: inherit;
  }
  [data-ant-rate]:focus-visible {
    outline: var(--ant-rate-line-width-focus) dashed var(--ant-rate-star-color);
    outline-offset: 2px;
  }
  [data-ant-rate-first], [data-ant-rate-second] { display: block; }
  [data-ant-rate-star-icon] {
    display: inline-flex;
    align-items: center;
    color: inherit;
    line-height: 0;
    vertical-align: -0.125em;
  }
  @media (prefers-reduced-motion: reduce) { [data-ant-rate-star] > button, [data-ant-rate-first], [data-ant-rate-second] { transition: none; } }
</style>

{#snippet symbol(info: RateCharacterInfo, content: RenderEmptyContent)}
  {#if characterRenderer}<RenderContent value={content} />
  {:else if typeof character === 'function'}{@render character(info)}
  {:else if Array.isArray(character)}<RenderContent value={character} />
  {:else if character !== undefined}{typeof character === 'boolean' ? null : character}
  {:else}<span data-ant-rate-star-icon class={starIconClass} aria-hidden="true"><svg
    viewBox="64 64 896 896" data-icon="star" width="1em" height="1em" fill="currentColor"
    focusable="false"><path d="M908.1 353.1l-253.9-36.9L540.7 86.1c-3.1-6.3-8.2-11.4-14.5-14.5-15.8-7.8-35-1.3-42.9 14.5L369.8 316.2l-253.9 36.9c-7 1-13.4 4.3-18.3 9.3a32.05 32.05 0 00.6 45.3l183.7 179.1-43.4 252.9a31.95 31.95 0 0046.4 33.7L512 754l227.1 119.4c6.2 3.3 13.4 4.4 20.3 3.2 17.4-3 29.1-19.5 26.1-36.9l-43.4-252.9 183.7-179.1c5-4.9 8.3-11.3 9.3-18.3 2.7-17.5-9.5-33.7-27-36.3z" /></svg></span>{/if}
{/snippet}

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`rate-prefix:${componentPrefix}`} />{/if}<ul role="radiogroup" {...attributes} data-ant-rate data-ant-rate-prefix={componentPrefix} bind:this={() => root, setRoot} tabindex={blocked ? -1 : tabIndex ?? attributes.tabindex ?? 0}
  class={[
      `${componentPrefix} ant-rate-css-var`,
      componentTheme.className,
      blocked && `${componentPrefix}-disabled`,
      config.direction === 'rtl' && `${componentPrefix}-rtl`,
      resolvedSize === 'small' && `${componentPrefix}-small`,
      resolvedSize === 'large' && `${componentPrefix}-large`,
      className,
      rootClassName,
      config.rate?.class
    ]}
  style={inlineStyleText(componentTheme.style, structuredTransform, config.rate?.style, style)}
  onfocusin={handleFocusin} onfocusout={handleFocusout}
  onkeydown={handleKeydown} onmouseleave={handleMouseLeave}>
  {#each stars as prepared, index (index)}
    {#snippet starNode({ style, ...nodeProps }: RateStarNodeProps)}
      <li {...nodeProps} data-ant-rate-star bind:this={starElements[index]}
        style={typeof style === 'string' ? style : inlineStyleText(style) || undefined}>
        <button
          type="button"
          role="radio"
          aria-checked={shownValue !== undefined && shownValue > index}
          aria-posinset={index + 1}
          aria-setsize={count}
          aria-label={String(index + 1)}
          disabled={blocked}
          tabindex={blocked ? -1 : 0}
          onmousemove={event => handleHover(index, event)}
          onclick={event => handleClick(index, event)}
          onkeydown={event => handleStarKeydown(index, event)}>
          <span data-ant-rate-first class={`${componentPrefix}-star-first`} aria-hidden="true">
            {@render symbol(prepared.info, prepared.symbol)}
          </span>
          <span data-ant-rate-second class={`${componentPrefix}-star-second`} aria-hidden="true">
            {@render symbol(prepared.info, prepared.symbol)}
          </span>
        </button>
      </li>
    {/snippet}
    {#snippet star()}
      {@render starNode(prepared.original.star)}
    {/snippet}
    {#snippet renderResult(result: RateStarRenderResult)}
      {#if Array.isArray(result)}
        {#each result as part}
          {@render renderResult(part)}
        {/each}
      {:else if result && typeof result === 'object' && 'wrap' in result}
        {@const props = { ...prepared.original.star, ...result.star }}
        {#snippet wrapped()}
          {@render starNode(props)}
        {/snippet}
        {@render result.wrap(wrapped)}
      {:else if result && typeof result === 'object' && 'star' in result}
        {@render starNode({ ...prepared.original.star, ...result.star })}
      {:else if typeof result === 'function'}
        {@render result()}
      {:else if typeof result !== 'boolean'}
        {result}
      {/if}
    {/snippet}
    {#if typeof characterRender === 'function'}
      {@render characterRender(star, prepared.info)}
    {:else if prepared.wrapperTooltip}
      <RateStarTooltip options={prepared.wrapperTooltip}>
        {@render star()}
      </RateStarTooltip>
    {:else}
      {@render renderResult(prepared.result)}
    {/if}
  {/each}
</ul>
{#each stars as prepared, index (index)}
  {#if prepared.tooltip !== undefined && !prepared.wrapperTooltip}
    <RateStarTooltip anchor={starElements[index]} options={prepared.tooltip} />
  {/if}
{/each}
