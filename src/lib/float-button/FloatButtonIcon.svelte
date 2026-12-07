<script lang="ts">
  import { useConfig } from '../config-provider/config-context';
  import { prefixedIconClass } from '../icon/icon-prefix.engine';
  import { floatButtonIcons } from './float-button-icons';
  let { name }: { name: keyof typeof floatButtonIcons; } = $props();
  const config = useConfig();
  let iconClass = $derived(prefixedIconClass(config.iconPrefixCls, name));
  let icon = $derived(floatButtonIcons[name]);
</script>
<style>
  [role='img'] {
    display: inline-flex;
    align-items: center;
    color: inherit;
    font-style: normal;
    line-height: 0;
    text-align: center;
    text-transform: none;
    vertical-align: -0.125em;
  }
  svg {
    display: inline-block;
    width: 1em;
    height: 1em;
    fill: currentColor;
  }
</style>
<span role="img" aria-label={name} class={iconClass}><svg viewBox={icon.viewBox} data-icon={name}
    focusable="false" aria-hidden="true">{#each icon.paths as path}<path d={path} />{/each}</svg></span>
