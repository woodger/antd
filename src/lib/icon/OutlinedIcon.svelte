<script lang="ts">
  // An outlined glyph keeps the configured namespace on the wrapper and rotation on the SVG.
  import type { HTMLAttributes } from 'svelte/elements';
  import { useConfig } from '../config-provider/config-context';
  import { prefixedIconClass } from './icon-prefix.engine';
  import { checkIconPath, rightIconPath } from './outline-icon-paths';

  const paths = { check: checkIconPath, right: rightIconPath };
  let { name, rotate, class: className, ...attributes }: HTMLAttributes<HTMLSpanElement> & {
    name: keyof typeof paths;
    rotate?: number;
  } = $props();
  const config = useConfig();
  const iconClass = $derived(prefixedIconClass(config.iconPrefixCls, name));
  const transform = $derived(rotate === undefined ? undefined : `rotate(${rotate}deg)`);
</script>

<style>
  span {
    display: inline-flex;
    align-items: center;
    line-height: 0;
    vertical-align: -0.125em;
  }

  svg {
    display: inline-block;
    vertical-align: inherit;
  }
</style>

<span {...attributes} class={[iconClass, className]} aria-hidden="true"><svg
  viewBox="64 64 896 896" data-icon={name} width="1em" height="1em" fill="currentColor"
  style:transform={transform} focusable="false" aria-hidden="true"><path d={paths[name]} /></svg></span>
