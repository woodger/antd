<script lang="ts">
  // Renders the stock feedback glyph inside the host's semantic icon slot.
  import { useConfig } from '../config-provider/config-context';
  import { prefixedIconClass } from './icon-prefix.engine';
  import { loadingIconPath } from './outline-icon-paths';
  import { statusIcons } from './status-icons';

  let { name }: { name: keyof typeof statusIcons | 'loading'; } = $props();
  const config = useConfig();
  const spinning = $derived(name === 'loading');
  const glyph = $derived(name.replace('-filled', ''));
  const glyphClass = $derived(prefixedIconClass(config.iconPrefixCls, glyph, spinning));
  const path = $derived(name === 'loading' ? loadingIconPath : statusIcons[name]);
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

  /* Rotation belongs to the icon wrapper, including with custom prefixes and prebuilt CSS. */
  .loading {
    animation: loadingCircle 1s linear infinite;
  }
</style>

<span class={glyphClass} class:loading={spinning} aria-hidden="true"><svg
  viewBox={spinning ? '0 0 1024 1024' : '64 64 896 896'} width="1em" height="1em"
  fill="currentColor" fill-rule={glyph === 'close-circle' ? 'evenodd' : undefined}
  data-icon={glyph} focusable="false" aria-hidden="true"><path d={path} /></svg></span>
