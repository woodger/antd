<script lang="ts" generics="Value extends CheckboxGroupValue = string">
  import '../style/base.css';
  import '../vendor/antd/checkbox.css';
  // Tracks the checkboxes registered for a single selection and synchronizes the group when
  // membership changes.
  import { onDestroy, untrack } from 'svelte';
  import Checkbox from './Checkbox.svelte';
  import RenderContent from '../RenderContent.svelte';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { getCheckboxPrefixCss } from './checkbox-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { useForm, useFormField } from '../form/form-context';
  import { createBoundValue } from '../bound-value.model.svelte';
  import { provideCheckboxGroup } from './checkbox-context';
  import {
    getCheckboxGroupOptions,
    getCheckboxGroupValue,
    toggleCheckboxGroupChildren
  } from './checkbox-group.engine';
  import type {
    CheckboxGroupProps,
    CheckboxGroupValue
  } from './checkbox-group.types';

  let {
    options = [],
    children,
    value = $bindable<Value[]>(),
    value: providedValue,
    defaultValue,
    disabled,
    id,
    name,
    onValueChange,
    onChange,
    prefixCls: customizePrefixCls,
    rootClassName,
    role = 'group',
    nativeElement = $bindable(),
    onfocus,
    'aria-invalid': ariaInvalid,
    style,
    class: className = '',
    ...attributes
  }: CheckboxGroupProps<Value> = $props();

  const config = useConfig();
  const componentTheme = useComponentTheme('Checkbox');
  const form = useForm();
  const field = useFormField(() => nativeElement);
  let prefixCls = $derived(config.getPrefixCls('checkbox', customizePrefixCls));
  let rootPrefix = $derived(config.getPrefixCls());
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(prefixCls !== 'ant-checkbox' || rootPrefix !== 'ant');
  let prefixCss = $derived(runtimeStyles && getCheckboxPrefixCss(prefixCls, rootPrefix));
  const generatedId = $props.id();
  const initialDefault = untrack(() => [...(defaultValue ?? [])]);
  const resets = new Set<ReturnType<typeof setTimeout>>();
  const members = new Map<HTMLInputElement, Value>();
  let registeredValues: Value[] = [];
  let container = $derived(nativeElement);
  let alive = true;
  const selection = createBoundValue<Value[]>({
    initialValue: initialDefault,
    readProvided: () => providedValue ?? undefined,
    readBinding: () => value,
    writeBinding: next => { value = next; },
    isActive: () => alive
  });
  let controlId = $derived(id ?? field?.id ?? `ant-checkbox-group-${generatedId}`);
  let items = $derived(getCheckboxGroupOptions(options));
  const checkedValues = $derived(selection.value ?? []);
  let selected = $derived(new Set(checkedValues));
  let resolvedDisabled = $derived(
    disabled ?? field?.disabled ?? form?.disabled ?? config.componentDisabled
  );
  let describedBy = $derived(
    [attributes['aria-describedby'], field?.describedBy].filter(Boolean).join(' ') || undefined
  );

  provideCheckboxGroup<Value>({
    get value() {
      return checkedValues;
    },
    get defaultValue() {
      return initialDefault;
    },
    get name() {
      return name ?? field?.name;
    },
    get formFieldId() {
      return field?.id;
    },
    get form() {
      return attributes.form;
    },
    get disabled() {
      return resolvedDisabled;
    },
    register(input, optionValue) {
      members.set(input, optionValue);
      registeredValues = [...registeredValues, optionValue];

      return () => {
        members.delete(input);
        registeredValues = registeredValues.filter(item => item !== optionValue);
      };
    },
    prepareToggle
  });

  onDestroy(() => {
    alive = false;
    members.clear();
    registeredValues = [];
    for (const reset of resets)
      clearTimeout(reset);
  });

  function syncMembers() {
    for (const [input, optionValue] of members) input.checked = selected.has(optionValue);
  }

  function prepareToggle(optionValue: Value, checked: boolean) {
    if (resolvedDisabled) {
      return;
    }

    let values: Value[];
    let nextValue: Value[];

    if (items.length) {
      const option = items.find(item => item.value === optionValue);
      if (!option || option.disabled || selected.has(optionValue) === checked) {
        return;
      }

      const next = new Set(selected);
      if (checked) {
        next.add(optionValue);
      }
      else {
        next.delete(optionValue);
      }

      values = getCheckboxGroupValue(items, [...next]);
      nextValue = values;
    }
    else {
      const next = toggleCheckboxGroupChildren(
        checkedValues,
        optionValue,
        registeredValues
      );
      nextValue = next.value;
      values = next.callbackValue;
    }

    // The child can replace the group before this selection reaches its callbacks.
    const notify = onChange;
    const notifyValue = onValueChange;

    return () => {
      if (alive) selection.set([...nextValue]);
      notify?.([...values]);
      if (!alive) return;

      notifyValue?.(values);
      if (alive) syncMembers();
    };
  }

  function handleFocus(event: FocusEvent & { currentTarget: EventTarget & HTMLFieldSetElement; }) {
    if (!event.defaultPrevented && event.target === event.currentTarget) {
      event.currentTarget.querySelector<HTMLInputElement>('input:not(:disabled)')?.focus();
    }

    onfocus?.(event);
  }

  function handleReset(event: Event) {
    const element = container;

    if (!element || event.target !== element.form) {
      return;
    }

    // The next task honors reset cancellation even from a late window listener.
    const reset = setTimeout(() => {
      resets.delete(reset);

      if (event.defaultPrevented || !element.isConnected || element !== container) {
        return;
      }

      selection.set([...initialDefault]);
      if (alive) syncMembers();
    }, 0);
    resets.add(reset);
  }
</script>

<style>
  [data-ant-checkbox-group] {
    min-width: 0;
    max-width: 100%;
    border: 0;
    row-gap: var(--ant-margin-xs);
  }
  [data-ant-checkbox-group]:focus-visible {
    outline: 2px solid var(--ant-color-primary);
    outline-offset: 2px;
  }
  [data-ant-checkbox-group] :global([data-ant-checkbox-wrapper]) {
    min-width: 0;
    max-width: 100%;
    overflow-wrap: anywhere;
  }
  [data-ant-checkbox-group] :global([data-ant-checkbox-label]) { min-width: 0; }
</style>

<svelte:document onreset={handleReset} />
{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`checkbox-prefix:${prefixCls}:${rootPrefix}`} />{/if}<fieldset
  {...attributes}
  bind:this={nativeElement}
  id={controlId}
  {name}
  style={inlineStyleText(componentTheme.style, style) || undefined}
  {role}
  class={[
      `${prefixCls}-group ant-checkbox-css-var`,
      componentTheme.className,
      config.direction === 'rtl' && `${prefixCls}-group-rtl`,
      className,
      rootClassName
    ]}
  data-ant-checkbox-group
  data-ant-checkbox-prefix={hasCustomPrefix ? prefixCls : undefined}
  data-ant-checkbox-global={hasCustomPrefix ? rootPrefix : undefined}
  disabled={resolvedDisabled}
  aria-label={attributes['aria-label']
      ?? (attributes['aria-labelledby']
        ? undefined
        : field?.label)}
  aria-labelledby={attributes['aria-labelledby']
    ?? (attributes['aria-label'] != null ? undefined : field?.labelledBy)}
  data-ant-form-invalid={field?.invalid || field?.status === 'error'
      || ariaInvalid === true
      || ariaInvalid === 'true'
      || undefined}
  aria-describedby={describedBy}
  tabindex="-1"
  onfocus={handleFocus}
>
  {#if items.length}
    {#each items as option, index (option.value)}
      <Checkbox id={option.id ?? `${controlId}-${index}`} value={option.value} {prefixCls}
        disabled={resolvedDisabled || option.disabled || false} required={option.required ?? false}
        title={option.title} class={[`${prefixCls}-group-item`, option.className].filter(Boolean).join(' ')}
        style={option.style} onChange={option.onChange}
        aria-label={typeof option.label === 'string' || typeof option.label === 'number'
          ? String(option.label) : undefined}
        aria-invalid={ariaInvalid} aria-describedby={attributes['aria-describedby']}>
        {#if typeof option.label === 'function'}{@render option.label()}
        {:else if Array.isArray(option.label)}<RenderContent value={option.label} />
        {:else if typeof option.label !== 'boolean'}{option.label}{/if}
      </Checkbox>
    {/each}
  {:else if typeof children === 'function'}
    {@render children()}
  {:else if children !== undefined}
    <RenderContent value={children} />
  {/if}
</fieldset>
