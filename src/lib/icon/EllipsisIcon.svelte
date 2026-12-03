<script lang="ts">
  // Menu and Tabs share one decorative glyph. Their buttons supply its accessible name.
  import { useConfig } from '../config-provider/config-context';
  import { prefixedIconClass } from './icon-prefix.engine';
  import { ellipsisIconPath } from './outline-icon-paths';

  const config = useConfig();
  const iconClass = $derived(prefixedIconClass(config.iconPrefixCls, 'ellipsis'));
</script>

<style>
  .ellipsis-icon {
    display: inline-flex;
    line-height: 0;
    vertical-align: -0.125em;
  }
</style>

<span class={[iconClass, 'ellipsis-icon']} aria-hidden="true" inert><svg viewBox="64 64 896 896"
  data-icon="ellipsis" width="1em" height="1em" fill="currentColor" aria-hidden="true" focusable="false">
  <path d={ellipsisIconPath} />
</svg></span>
