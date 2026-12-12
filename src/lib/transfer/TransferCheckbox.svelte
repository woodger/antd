<script lang="ts">
  import '../style/base.css';
  import '../vendor/antd/checkbox.css';
  import { tick } from 'svelte';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { useConfig } from '../config-provider/config-context';
  import { getCheckboxPrefixCss } from '../checkbox/checkbox-prefix.engine';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import type { CSSStyle } from '../style/inline-style.types';

  let { checked, indeterminate = false, disabled, label, onSelect,
    class: className = '', style }: {
    checked: boolean;
    indeterminate?: boolean;
    disabled: boolean;
    label: string;
    onSelect: (event: MouseEvent) => void;
    class?: string;
    style?: CSSStyle;
  } = $props();
  let input = $state<HTMLInputElement>();
  const componentTheme = useComponentTheme('Checkbox');
  const config = useConfig();
  let prefix = $derived(config.getPrefixCls('checkbox'));
  let rootPrefix = $derived(config.getPrefixCls());
  const runtimeStyles = useRuntimeStyles();
  let prefixCss = $derived(runtimeStyles && getCheckboxPrefixCss(prefix, rootPrefix));
  let checkboxStyle = $derived(componentTheme.style || style != null
    ? inlineStyleText(componentTheme.style, style) : undefined);

  $effect(() => {
    if (input) input.indeterminate = indeterminate;
  });

  async function handleClick(event: MouseEvent) {
    onSelect(event);
    await tick();

    // The owner can reject controlled selection after the browser has toggled the native checkbox.
    if (input) {
      input.checked = checked;
      input.indeterminate = indeterminate;
    }
  }
</script>

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`transfer-checkbox-prefix:${prefix}:${rootPrefix}`} />{/if}<span data-ant-transfer-checkbox data-ant-checkbox-prefix={prefix} data-ant-checkbox-global={rootPrefix} class={[`${prefix}-wrapper ant-checkbox-css-var`, componentTheme.className, className,
    checked && `${prefix}-wrapper-checked`, disabled && `${prefix}-wrapper-disabled`]}
  style={checkboxStyle}>
  <span class={[prefix, checked && `${prefix}-checked`,
      indeterminate && `${prefix}-indeterminate`, disabled && `${prefix}-disabled`]}>
    <input bind:this={input} type="checkbox" class={`${prefix}-input`} {checked} {disabled}
      aria-label={label} aria-checked={indeterminate ? 'mixed' : checked} onclick={handleClick} />
  </span>
</span>
