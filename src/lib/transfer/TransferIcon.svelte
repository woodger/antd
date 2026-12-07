<script module lang="ts">
  // Transfer's controls supply accessible names. Its five built-in glyphs are decorative.
  // Ant Design 6.6.8 / @ant-design/icons-svg 4.6.0, vendor/LICENSE.ant-design-icons.
  import { downIconPath, leftIconPath, rightIconPath, searchIconPath }
    from '../icon/outline-icon-paths';

  const paths = {
    down: downIconPath,
    left: leftIconPath,
    right: rightIconPath,
    search: searchIconPath,
    delete: 'M360 184h-8c4.4 0 8-3.6 8-8v8h304v-8c0 4.4 3.6 8 8 8h-8v72h72v-80c0-35.3-28.7-64-64-64H352c-35.3 0-64 28.7-64 64v80h72v-72zm504 72H160c-17.7 0-32 14.3-32 32v32c0 4.4 3.6 8 8 8h60.4l24.7 523c1.6 34.1 29.8 61 63.9 61h454c34.2 0 62.3-26.8 63.9-61l24.7-523H888c4.4 0 8-3.6 8-8v-32c0-17.7-14.3-32-32-32zM731.3 840H292.7l-24.2-512h487l-24.2 512z'
  } as const;
</script>

<script lang="ts">
  import { useConfig } from '../config-provider/config-context';
  import { prefixedIconClass } from '../icon/icon-prefix.engine';

  let { name }: { name: keyof typeof paths } = $props();
  const config = useConfig();
  const iconClass = $derived(prefixedIconClass(config.iconPrefixCls, name));
</script>

<span class={iconClass} aria-hidden="true"><svg viewBox="64 64 896 896" data-icon={name}
  width="1em" height="1em" fill="currentColor" focusable="false"><path d={paths[name]} /></svg></span>
