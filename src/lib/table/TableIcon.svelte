<script module lang="ts">
  // Table owns these decorative glyphs while the surrounding controls supply their names.
  // Ant Design 6.6.8 / @ant-design/icons-svg, vendor/LICENSE.ant-design-icons.
  import { downIconPath, searchIconPath } from '../icon/outline-icon-paths';

  const paths = {
    'caret-up': 'M858.9 689L530.5 308.2c-9.4-10.9-27.5-10.9-37 0L165.1 689c-12.2 14.2-1.2 35 18.5 35h656.8c19.7 0 30.7-20.8 18.5-35z',
    'caret-down': 'M840.4 300H183.6c-19.7 0-30.7 20.8-18.5 35l328.4 380.8c9.4 10.9 27.5 10.9 37 0L858.9 335c12.2-14.2 1.2-35-18.5-35z',
    filter: 'M349 838c0 17.7 14.2 32 31.8 32h262.4c17.6 0 31.8-14.3 31.8-32V642H349v196zm531.1-684H143.9c-24.5 0-39.8 26.7-27.5 48l221.3 376h348.8l221.3-376c12.1-21.3-3.2-48-27.7-48z',
    down: downIconPath,
    search: searchIconPath
  } as const;
</script>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements';
  import { useConfig } from '../config-provider/config-context';
  import { prefixedIconClass } from '../icon/icon-prefix.engine';

  let { name, class: className }: { name: keyof typeof paths; class?: ClassValue } = $props();
  const config = useConfig();
  const iconClass = $derived(prefixedIconClass(config.iconPrefixCls, name));
  const viewBox = $derived(name === 'caret-up' || name === 'caret-down'
    ? '0 0 1024 1024' : '64 64 896 896');
</script>

<span class={[iconClass, className]} aria-hidden="true"><svg {viewBox} data-icon={name}
  width="1em" height="1em" fill="currentColor" focusable="false"><path d={paths[name]} /></svg></span>
