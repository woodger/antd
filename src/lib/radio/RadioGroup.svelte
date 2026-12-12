<script lang="ts" generics="Value extends RadioValue = string">
  import '../style/base.css';
  import './radio.css';
  import { onDestroy, untrack } from 'svelte';
  import Radio from './Radio.svelte';
  import RenderContent from '../RenderContent.svelte';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { useForm, useFormField } from '../form/form-context';
  import { createBoundValue } from '../bound-value.model.svelte';
  import { provideRadioGroup } from './radio-context';
  import { getRadioOptions } from './radio.engine';
  import { spaceOrientation } from '../space/space.engine';
  import { getRadioPrefixCss } from './radio-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import type { RadioChangeEvent, RadioGroupProps, RadioValue } from './radio.types';

  let {
    options,
    children,
    value = $bindable<Value | undefined>(),
    value: providedValue,
    defaultValue,
    disabled,
    required,
    orientation,
    vertical,
    optionType,
    size,
    buttonStyle = 'outline',
    block = false,
    id,
    name,
    onValueChange,
    onChange,
    onFocus,
    onBlur,
    onMouseEnter,
    onMouseLeave,
    prefixCls: customizePrefixCls,
    role = 'radiogroup',
    nativeElement = $bindable(),
    onfocus,
    'aria-invalid': ariaInvalid,
    style,
    class: className = '',
    rootClassName,
    ...attributes
  }: RadioGroupProps<Value> = $props();

  const config = useConfig();
  const componentTheme = useComponentTheme('Radio');
  const form = useForm();
  const field = useFormField(() => nativeElement);
  let prefixCls = $derived(config.getPrefixCls('radio', customizePrefixCls));
  let rootPrefix = $derived(config.getPrefixCls());
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(prefixCls !== 'ant-radio' || rootPrefix !== 'ant');
  let prefixCss = $derived(runtimeStyles && getRadioPrefixCss(prefixCls, rootPrefix));
  const generatedId = $props.id();
  const initialDefault = untrack(() => defaultValue);
  const resets = new Set<ReturnType<typeof setTimeout>>();
  const members = new Map<HTMLInputElement, Value>();
  let container = $derived(nativeElement);
  let alive = true;
  const selection = createBoundValue<Value | undefined>({
    initialValue: initialDefault,
    readProvided: () => providedValue ?? undefined,
    readBinding: () => value,
    writeBinding: next => { value = next; },
    isActive: () => alive
  });
  let resolvedOrientation = $derived(spaceOrientation(orientation, vertical));
  let controlId = $derived(id ?? field?.id ?? `ant-radio-group-${generatedId}`);
  let nativeName = $derived(name ?? field?.name ?? `ant-radio-name-${generatedId}`);
  let previousName = untrack(() => nativeName);
  const selected = $derived(selection.value);
  let items = $derived(getRadioOptions(options ?? []));
  let resolvedSize = $derived(size ?? config.componentSize);
  let resolvedDisabled = $derived(
    disabled ?? field?.disabled ?? form?.disabled ?? config.componentDisabled
  );
  let resolvedRequired = $derived(required ?? field?.required ?? false);
  let describedBy = $derived(
    [attributes['aria-describedby'], field?.describedBy].filter(Boolean).join(' ') || undefined
  );

  provideRadioGroup<Value>({
    get value() {
      return selected;
    },
    get defaultValue() {
      return initialDefault;
    },
    get name() {
      return nativeName;
    },
    get formFieldId() {
      return field?.id;
    },
    get disabled() {
      return resolvedDisabled;
    },
    get required() {
      return resolvedRequired;
    },
    get optionType() {
      return optionType;
    },
    get block() {
      return block;
    },
    register(input, optionValue) {
      members.set(input, optionValue);

      return () => { members.delete(input); };
    },
    prepareSelection
  });

  $effect(() => {
    const currentName = nativeName;
    if (currentName === previousName) {
      return;
    }

    previousName = currentName;
    // A list move can briefly give two radio groups the same name while the DOM updates.
    // Once the names settle, restore selection from the typed value of each renamed field.
    if (name == null && field?.name !== undefined) {
      untrack(() => syncMembers(selected));
    }
  });

  onDestroy(() => {
    alive = false;
    members.clear();
    for (const reset of resets)
      clearTimeout(reset);
  });

  function syncMembers(selection: Value | undefined) {
    for (const [input, optionValue] of members) {
      input.checked = optionValue === selection;
    }
  }

  function prepareSelection(next: Value, event: RadioChangeEvent<Value>) {
    const option = items.find(item => item.value === next);
    if ((items.length && !option) || resolvedDisabled || option?.disabled || selected === next) {
      return;
    }

    // The member callback can synchronously change the group's props or unmount it.
    const notify = onChange;
    const notifyValue = onValueChange;

    return () => {
      if (alive) selection.set(next);

      notify?.(event);
      if (!alive) return;

      notifyValue?.(next);
      if (!alive) return;

      // Restore a rejected native activation. Member values retain their original types.
      const accepted = selected;
      if (accepted !== next) {
        syncMembers(accepted);
      }
    };
  }

  function handleFocus(event: FocusEvent & { currentTarget: EventTarget & HTMLFieldSetElement; }) {
    if (!event.defaultPrevented && event.target === event.currentTarget) {
      const element = event.currentTarget;
      const input = element.querySelector<HTMLInputElement>('input:checked:not(:disabled)')
        ?? element.querySelector<
          HTMLInputElement
        >(
          'input:not(:disabled)'
        );

      input?.focus();
    }

    onfocus?.(event);
  }

  function handleReset(event: Event) {
    const element = container;

    if (!element || event.target !== element.form) {
      return;
    }

    const reset = setTimeout(() => {
      resets.delete(reset);

      if (event.defaultPrevented || !element.isConnected || element !== container) {
        return;
      }

      selection.set(initialDefault);
      if (alive) syncMembers(selected);
    }, 0);
    resets.add(reset);
  }
</script>

<style>
  [data-ant-radio-group] {
    display: inline-flex;
    flex-wrap: wrap;
    min-width: 0;
    max-width: 100%;
    padding: 0;
    border: 0;
    row-gap: var(--ant-margin-xs);
  }
  [data-ant-radio-group][data-ant-radio-vertical] {
    display: flex;
    flex-direction: column;
    align-items: stretch;
  }
  [data-ant-radio-vertical]:has(> :global([data-ant-radio-button-wrapper]), > :global(span) > :global([data-ant-radio-button-wrapper])) { align-items: stretch; }
  [data-ant-radio-group][data-ant-radio-block] {
    display: flex;
    width: 100%;
  }
  [data-ant-radio-group]:focus-visible {
    outline: 2px solid var(--ant-color-primary);
    outline-offset: 2px;
  }
  [data-ant-radio-group] :global([data-ant-radio-wrapper]) {
    min-width: 0;
    max-width: 100%;
  }
</style>

<svelte:document onreset={handleReset} />
{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`radio-prefix:${prefixCls}:${rootPrefix}`} />{/if}<fieldset
  {...attributes}
  bind:this={nativeElement}
  id={controlId}
  {name}
  style={inlineStyleText(componentTheme.style, style) || undefined}
  {role}
  class={[
      `${prefixCls}-group ant-radio-css-var`,
      componentTheme.className,
      `${prefixCls}-group-${buttonStyle}`,
      resolvedSize === 'small' && `${prefixCls}-group-small`,
      resolvedSize === 'large' && `${prefixCls}-group-large`,
      block && `${prefixCls}-group-block`,
      resolvedOrientation === 'vertical' && `${prefixCls}-group-vertical`,
      config.direction === 'rtl' && `${prefixCls}-group-rtl`,
      className,
      rootClassName
    ]}
  data-ant-radio-group
  data-ant-radio-block={block || undefined}
  data-ant-radio-vertical={resolvedOrientation === 'vertical' || undefined}
  data-ant-radio-prefix={hasCustomPrefix ? prefixCls : undefined}
  data-ant-radio-global={hasCustomPrefix ? rootPrefix : undefined}
  disabled={resolvedDisabled}
  aria-label={attributes['aria-label']
      ?? (attributes['aria-labelledby']
        ? undefined
        : field?.label)}
  aria-labelledby={attributes['aria-labelledby']
    ?? (attributes['aria-label'] != null ? undefined : field?.labelledBy)}
  aria-required={resolvedRequired || undefined}
  aria-invalid={field?.invalid || field?.status === 'error' || ariaInvalid || undefined}
  aria-orientation={resolvedOrientation}
  aria-describedby={describedBy}
  data-ant-form-invalid={field?.invalid || field?.status === 'error'
      || ariaInvalid === true
      || ariaInvalid === 'true'
      || undefined}
  tabindex="-1"
  onfocus={handleFocus}
  onfocusin={event => {
    onFocus?.(event);
    if (alive) attributes.onfocusin?.(event);
  }}
  onfocusout={event => {
    onBlur?.(event);
    if (alive) attributes.onfocusout?.(event);
  }}
  onmouseenter={event => {
    onMouseEnter?.(event);
    if (alive) attributes.onmouseenter?.(event);
  }}
  onmouseleave={event => {
    onMouseLeave?.(event);
    if (alive) attributes.onmouseleave?.(event);
  }}
>
  {#if items.length}
    {#each items as option, index (option.value)}
      <Radio id={option.id ?? `${controlId}-${index}`} value={option.value}
        disabled={option.disabled} form={attributes.form} {prefixCls}
        title={option.title} style={option.style} class={option.className}
        required={option.required} onChange={option.onChange}
        aria-label={typeof option.label === 'string' || typeof option.label === 'number'
          ? String(option.label) : undefined}
        aria-invalid={ariaInvalid} aria-describedby={attributes['aria-describedby']}>
        {#if typeof option.label === 'function'}{@render option.label()}
        {:else if Array.isArray(option.label)}<RenderContent value={option.label} />
        {:else if typeof option.label !== 'boolean'}{option.label}{/if}
      </Radio>
    {/each}
  {:else if typeof children === 'function'}
    {@render children()}
  {:else if children !== undefined}
    <RenderContent value={children} />
  {/if}
</fieldset>
