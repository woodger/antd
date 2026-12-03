<script module lang="ts">
  export type { InputSearchProps } from './input-search.types';
</script>

<script lang="ts">
  // Adds a search button and event to Input. Search uses the field's current text.
  import Input from './Input.svelte';
  import { createInputValue } from './input-value.svelte';
  import Button from '../button/Button.svelte';
  import SpaceCompact from '../space/SpaceCompact.svelte';
  import { useConfig } from '../config-provider/config-context';
  import { useVariant } from '../config-provider/variant.svelte';
  import { useCompact } from '../space/space-compact-context';
  import { useForm, useFormField } from '../form/form-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { getInputSearchPrefixCss } from './input-search-prefix.engine';
  import { prefixedIconClass } from '../icon/icon-prefix.engine';
  import { inlineStyleText, mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import type { ButtonSlots, ButtonStyle } from '../button/button.types';
  import type { InputChangeEvent, InputContent, InputSemanticSlots, InputStyle } from './input.types';
  import type {
    InputSearchProps, InputSearchButtonContext, InputSearchSemanticSlots
  } from './input-search.types';

  type ButtonStyles = InputSearchSemanticSlots<InputStyle>['button'];

  let {
    value = $bindable(),
    value: providedValue,
    inputElement = $bindable(),
    nativeElement = $bindable(),
    enterButton = false,
    searchIcon,
    loading = false,
    disabled,
    size,
    variant,
    prefixCls: customizePrefixCls,
    inputPrefixCls: customizeInputPrefixCls,
    hidden,
    onSearch,
    onChange,
    onPressEnter,
    onCompositionStart,
    onCompositionEnd,
    class: className = '',
    style,
    classNames,
    styles,
    ...attributes
  }: InputSearchProps = $props();

  const config = useConfig();
  const fieldValue = createInputValue(() => value, () => providedValue, next => { value = next; });
  const componentTheme = useComponentTheme('Input');
  let componentPrefix = $derived(config.getPrefixCls('input-search', customizePrefixCls));
  let inputPrefix = $derived(config.getPrefixCls('input', customizeInputPrefixCls));
  let rootPrefix = $derived(config.getPrefixCls());
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(componentPrefix !== 'ant-input-search' || rootPrefix !== 'ant');
  let prefixCss = $derived(runtimeStyles && getInputSearchPrefixCss(componentPrefix, rootPrefix));
  const buttonContextVariant = useVariant('inputSearch', () => ({ variant }));
  const inputContextVariant = useVariant('inputSearch', () => ({ variant }), 'input');
  const compact = useCompact();
  const form = useForm();
  const field = useFormField();
  const slots = ['input', 'prefix', 'suffix', 'clear', 'count'] as const;
  let composing = false;
  let control = $state<HTMLInputElement>();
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

  let resolvedSize = $derived(size ?? compact?.size ?? config.explicitComponentSize);
  let blocked = $derived(
    disabled ?? field?.disabled ?? form?.disabled ?? config.componentDisabled
  );
  let buttonVariant = $derived(buttonContextVariant.isConfigured
    ? buttonContextVariant.variant : undefined);
  let inputVariant = $derived(inputContextVariant.variant);
  let info = $derived<{ props: InputSearchProps; }>({
    props: {
      ...attributes,
      value,
      inputElement,
      nativeElement,
      enterButton,
      searchIcon,
      loading,
      disabled,
      size,
      variant: buttonVariant,
      prefixCls: customizePrefixCls,
      inputPrefixCls: customizeInputPrefixCls,
      hidden,
      onSearch,
      onChange,
      onPressEnter,
      onCompositionStart,
      onCompositionEnd,
      class: className,
      style,
      classNames,
      styles
    }
  });
  let contextClasses = $derived(
    typeof config.inputSearch?.classNames === 'function'
      ? config.inputSearch.classNames(info)
      : config.inputSearch?.classNames
  );
  let localClasses = $derived(typeof classNames === 'function' ? classNames(info) : classNames);
  let contextStyles = $derived(
    typeof config.inputSearch?.styles === 'function'
      ? config.inputSearch.styles(info)
      : config.inputSearch?.styles
  );
  let localStyles = $derived(typeof styles === 'function' ? styles(info) : styles);
  let inputClasses = $derived<InputSemanticSlots>(Object.fromEntries(slots.map(slot => [
    slot,
    [contextClasses?.[slot], localClasses?.[slot]].filter(Boolean).join(' ')
  ])));
  let inputStyles = $derived<InputSemanticSlots<InputStyle>>(Object.fromEntries(slots.map(slot => [
    slot,
    mergeInlineStyleLayers(contextStyles?.[slot], localStyles?.[slot])
  ])));
  let buttonClasses = $derived(mergeButtonClasses(contextClasses?.button, localClasses?.button));
  let buttonStyles = $derived(mergeButtonStyles(contextStyles?.button, localStyles?.button));
  let rootStyle = $derived(inlineStyleText(
    componentTheme.style, contextStyles?.root, config.inputSearch?.style, localStyles?.root, style
  ));
  let buttonClass = $derived([
    `${componentPrefix}-btn`,
    buttonVariant && `${componentPrefix}-btn-${buttonVariant}`
  ].filter(Boolean).join(' '));
  let resolvedIcon = $derived(
    searchIcon !== undefined ? searchIcon : config.inputSearch?.searchIcon
  );
  let rootData = $derived(Object.fromEntries(Object.entries(attributes).filter(([key]) =>
    key.startsWith('data-')
  )));
  let inputAttributes = $derived(Object.fromEntries(Object.entries(attributes).filter(([key]) =>
    !key.startsWith('data-')
  )));

  const buttonContext: InputSearchButtonContext = {
    getButtonProps(props = {}) {
      return {
        ...props,
        class: [buttonClass, props.class].filter(Boolean).join(' '),
        size: resolvedSize,
        disabled: blocked || props.disabled,
        loading: loading || props.loading,
        onmousedown: event => {
          props.onmousedown?.(event);
          handleMouseDown(event);
        },
        onclick: event => {
          const search = prepareSearch(event);
          (props.onclick ?? props.onClick)?.(event);
          search();
        }
      };
    },
    getNativeProps(props = {}) {
      const unavailable = blocked || props.disabled || loading;
      return {
        ...props,
        disabled: unavailable,
        onmousedown: event => {
          if (unavailable) {
            return;
          }
          props.onmousedown?.(event);
          handleMouseDown(event);
        },
        onclick: event => {
          if (unavailable) {
            return;
          }
          const search = prepareSearch(event);
          props.onclick?.(event);
          search();
        }
      };
    }
  };

  function mergeButtonClasses(
    context: ButtonSlots | string | undefined,
    local: ButtonSlots | string | undefined
  ): ButtonSlots {
    const inherited = typeof context === 'string' ? { root: context } : context;
    const own = typeof local === 'string' ? { root: local } : local;
    return Object.fromEntries(['root', 'icon', 'content'].map(slot => [
      slot,
      [inherited?.[slot as keyof ButtonSlots], own?.[slot as keyof ButtonSlots]]
        .filter(Boolean).join(' ')
    ]));
  }

  function mergeButtonStyles(context: ButtonStyles, local: ButtonStyles): ButtonSlots<ButtonStyle> {
    const inherited = typeof context === 'string' ? { root: context } : context;
    const own = typeof local === 'string' ? { root: local } : local;
    const result: ButtonSlots<ButtonStyle> = {};

    for (const slot of ['root', 'icon', 'content'] as const) {
      const first = inherited?.[slot];
      const last = own?.[slot];
      // Search merges the button map shallowly. String slots keep the existing CSS text cascade.
      const replaces = own && Object.hasOwn(own, slot)
        && (typeof first === 'object' || typeof last === 'object');
      result[slot] = replaces ? last : mergeInlineStyleLayers(first, last);
    }

    return result;
  }

  const handleChange = $derived.by(() => {
    const notifySearch = onSearch;
    const notifyChange = onChange;
    return (event: InputChangeEvent) => {
      if (event.type === 'click') notifySearch?.(event.target.value, event, { source: 'clear' });
      notifyChange?.(event);
    };
  });

  function handleMouseDown(event: MouseEvent) {
    const element = control;
    if (element && element.ownerDocument.activeElement === element)
      event.preventDefault();
  }

  function handleSearch(event: MouseEvent | KeyboardEvent) {
    onSearch?.(control?.value ?? '', event, { source: 'input' });
  }

  function prepareSearch(event: MouseEvent | KeyboardEvent) {
    const notify = onSearch;
    const originalText = control?.value ?? '';

    return () => notify?.(control?.value ?? originalText, event, { source: 'input' });
  }

  const handlePressEnter: NonNullable<InputSearchProps['onPressEnter']> = event => {
    if (composing || loading) {
      return;
    }
    const search = prepareSearch(event);
    onPressEnter?.(event);
    search();
  };

  function setControl(element: HTMLInputElement | undefined) {
    control = element;
    inputElement = element;
  }

  /** Focuses the inner Input with cursor and preventScroll options. */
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
  [data-ant-input-search-glyph] {
    display: inline-flex;
    align-items: center;
    line-height: 0;
  }
  svg {
    display: inline-block;
    width: 1em;
    height: 1em;
    vertical-align: -0.125em;
  }
</style>

{#snippet content(node: InputContent | undefined)}
  {#if typeof node === 'function'}{@render node()}{:else if node !== true && node !== false}{node ?? ''}{/if}
{/snippet}

{#snippet icon()}
  {#if resolvedIcon !== undefined}{@render content(resolvedIcon)}{:else}
    <!-- SearchOutlined from @ant-design/icons-svg 4.6.0 under MIT. See vendor/LICENSE.ant-design-icons. -->
    <span class={prefixedIconClass(config.iconPrefixCls, 'search')} data-ant-input-search-glyph
      aria-hidden="true"><svg viewBox="64 64 896 896" fill="currentColor" focusable="false" aria-hidden="true">
      <path d="M909.6 854.5L649.9 594.8C690.2 542.7 712 479 712 412c0-80.2-31.3-155.4-87.9-212.1-56.6-56.7-132-87.9-212.1-87.9s-155.5 31.3-212.1 87.9C143.2 256.5 112 331.8 112 412c0 80.1 31.3 155.5 87.9 212.1C256.5 680.8 331.8 712 412 712c67 0 130.6-21.8 182.7-62l259.7 259.6a8.2 8.2 0 0011.6 0l43.6-43.5a8.2 8.2 0 000-11.6zM570.4 570.4C528 612.7 471.8 636 412 636s-116-23.3-158.4-65.6C211.3 528 188 471.8 188 412s23.3-116.1 65.6-158.4C296 211.3 352.2 188 412 188s116.1 23.2 158.4 65.6S636 352.2 636 412s-23.3 116.1-65.6 158.4z" />
    </svg></span>
  {/if}
{/snippet}

{#snippet fieldControl()}
  <Input
    {...inputAttributes}
    bind:value={() => fieldValue.current, fieldValue.update}
    bind:inputElement={() => control, setControl}
    bind:nativeElement
    bind:this={input}
    type="search"
    prefixCls={inputPrefix}
    size={resolvedSize}
    {disabled}
    variant={inputVariant}
    classNames={inputClasses}
    styles={inputStyles}
    onChange={handleChange}
    onPressEnter={handlePressEnter}
    onCompositionStart={event => {
      composing = true;
      onCompositionStart?.(event);
    }}
    onCompositionEnd={event => {
      composing = false;
      onCompositionEnd?.(event);
    }}
  />
{/snippet}

{#snippet searchButton()}
  {#if typeof enterButton === 'function'}{@render enterButton(buttonContext)}{:else}
    <Button
      class={buttonClass}
      classNames={buttonClasses}
      styles={buttonStyles}
      color={enterButton ? 'primary' : 'default'}
      size={resolvedSize}
      disabled={blocked}
      {loading}
      icon={typeof enterButton === 'boolean' && (resolvedIcon === undefined || resolvedIcon)
        ? icon : undefined}
      variant={buttonVariant === 'borderless' || buttonVariant === 'filled' || buttonVariant === 'underlined'
        ? 'text'
        : enterButton ? 'solid' : undefined}
      aria-label={typeof enterButton === 'boolean' ? config.locale.searchText : undefined}
      onmousedown={handleMouseDown}
      onclick={handleSearch}
      children={typeof enterButton !== 'boolean' ? enterButton : undefined}
    />
  {/if}
{/snippet}

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`input-search-prefix:${componentPrefix}:${rootPrefix}`} />{/if}<SpaceCompact
  {...rootData}
  data-ant-input-search-root
  data-ant-input-search-prefix={hasCustomPrefix ? componentPrefix : undefined}
  data-ant-input-search-global={hasCustomPrefix ? rootPrefix : undefined}
  {hidden}
  class={[
    `${componentPrefix} ant-input-search-css-var`,
    componentTheme.className,
    config.direction === 'rtl' && `${componentPrefix}-rtl`,
    resolvedSize && `${componentPrefix}-${resolvedSize}`,
    enterButton && `${componentPrefix}-with-button`,
    className,
    config.inputSearch?.class,
    contextClasses?.root,
    localClasses?.root
  ].filter(Boolean).join(' ')}
  style={rootStyle}
  items={[
    { key: 'input', children: fieldControl },
    { key: 'button', children: searchButton }
  ]}
/>
