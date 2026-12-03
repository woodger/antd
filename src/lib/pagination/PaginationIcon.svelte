<script module lang="ts">
  // Paging artwork from Ant Design 6.6.8 / @ant-design/icons-svg 4.6.0.
  // See vendor/LICENSE.ant-design-icons. The surrounding buttons own the accessible names.
  import { leftIconPath, rightIconPath } from '../icon/outline-icon-paths';

  const paths = {
    left: leftIconPath,
    right: rightIconPath,
    'double-left': 'M272.9 512l265.4-339.1c4.1-5.2.4-12.9-6.3-12.9h-77.3c-4.9 0-9.6 2.3-12.6 6.1L186.8 492.3a31.99 31.99 0 000 39.5l255.3 326.1c3 3.9 7.7 6.1 12.6 6.1H532c6.7 0 10.4-7.7 6.3-12.9L272.9 512zm304 0l265.4-339.1c4.1-5.2.4-12.9-6.3-12.9h-77.3c-4.9 0-9.6 2.3-12.6 6.1L490.8 492.3a31.99 31.99 0 000 39.5l255.3 326.1c3 3.9 7.7 6.1 12.6 6.1H836c6.7 0 10.4-7.7 6.3-12.9L576.9 512z',
    'double-right': 'M533.2 492.3L277.9 166.1c-3-3.9-7.7-6.1-12.6-6.1H188c-6.7 0-10.4 7.7-6.3 12.9L447.1 512 181.7 851.1A7.98 7.98 0 00188 864h77.3c4.9 0 9.6-2.3 12.6-6.1l255.3-326.1c9.1-11.7 9.1-27.9 0-39.5zm304 0L581.9 166.1c-3-3.9-7.7-6.1-12.6-6.1H492c-6.7 0-10.4 7.7-6.3 12.9L751.1 512 485.7 851.1A7.98 7.98 0 00492 864h77.3c4.9 0 9.6-2.3 12.6-6.1l255.3-326.1c9.1-11.7 9.1-27.9 0-39.5z',
    ellipsis: 'M176 511a56 56 0 10112 0 56 56 0 10-112 0zm280 0a56 56 0 10112 0 56 56 0 10-112 0zm280 0a56 56 0 10112 0 56 56 0 10-112 0z'
  } as const;
</script>

<script lang="ts">
  import { useConfig } from '../config-provider/config-context';
  import { prefixedIconClass } from '../icon/icon-prefix.engine';

  let { name, class: className }: { name: keyof typeof paths; class?: string } = $props();
  const config = useConfig();
  const iconClass = $derived(prefixedIconClass(config.iconPrefixCls, name));
</script>

<style>
  .paging-icon {
    display: inline-flex;
    line-height: 0;
    vertical-align: -0.125em;
  }
  /* Prebuilt styles must size the ellipsis even when the icon reset uses another namespace. */
  .ellipsis > svg {
    width: var(--ant-size-lg);
    height: var(--ant-size-lg);
  }
</style>

<span class={[iconClass, 'paging-icon', className]} class:ellipsis={name === 'ellipsis'}
  aria-hidden="true">
  <svg viewBox="64 64 896 896" data-icon={name} width="1em" height="1em" fill="currentColor"
    focusable="false">
    <path d={paths[name]} />
  </svg>
</span>
