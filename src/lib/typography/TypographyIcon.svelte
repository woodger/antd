<script lang="ts">
  import { useConfig } from '../config-provider/config-context';
  import { defaultIconPrefix, prefixedIconClass } from '../icon/icon-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import { typographyIcons } from './typography-icons';

  let { name, class: className }: {
    name: keyof typeof typographyIcons;
    class?: string;
  } = $props();

  const config = useConfig();
  const runtimeStyles = useRuntimeStyles();
  const loading = $derived(name === 'loading');
  const namespacedSpin = $derived(loading && config.iconPrefixCls !== defaultIconPrefix);
</script>

<style>
  span {
    display: inline-flex;
    align-items: center;
    color: inherit;
    font-style: normal;
    line-height: 0;
    vertical-align: -0.125em;
    text-align: center;
    text-transform: none;
  }
  svg {
    display: inline-block;
    width: 1em;
    height: 1em;
    fill: currentColor;
  }
  .loading { animation: typography-spin 1s linear infinite; }
  @keyframes typography-spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) {
    .loading, [data-ant-typography-icon-spin] { animation-duration: 2s; }
  }
</style>

<span class={[prefixedIconClass(config.iconPrefixCls, name, namespacedSpin), className]}
  data-ant-typography-icon-spin={namespacedSpin || undefined}
  class:loading={namespacedSpin && !runtimeStyles} aria-hidden="true">
  <svg viewBox={typographyIcons[name].viewBox} focusable="false" class:loading={loading && !namespacedSpin}>
    <path d={typographyIcons[name].path} />
  </svg>
</span>
