<script lang="ts">
  import { useConfig } from '../config-provider/config-context';
  import { prefixedIconClass } from '../icon/icon-prefix.engine';
  import { downIconPath, searchIconPath } from '../icon/outline-icon-paths';

  // Ant Design 6.6.8 / @ant-design/icons-svg; MIT, vendor/LICENSE.ant-design-icons.
  // Pinned revision 984592267de88fbf9cdaecc96a56629e721c709d.
  const icons = {
    down: {
      attrs: { viewBox: '64 64 896 896', focusable: 'false' },
      path: downIconPath
    },
    search: {
      attrs: { viewBox: '64 64 896 896', focusable: 'false' },
      path: searchIconPath
    },
    loading: {
      attrs: { viewBox: '0 0 1024 1024', focusable: 'false' },
      path: 'M988 548c-19.9 0-36-16.1-36-36 0-59.4-11.6-117-34.6-171.3a440.45 440.45 0 00-94.3-139.9 437.71 437.71 0 00-139.9-94.3C629 83.6 571.4 72 512 72c-19.9 0-36-16.1-36-36s16.1-36 36-36c69.1 0 136.2 13.5 199.3 40.3C772.3 66 827 103 874 150c47 47 83.9 101.8 109.7 162.7 26.7 63.1 40.2 130.2 40.2 199.3.1 19.9-16 36-35.9 36z'
    },
    check: {
      attrs: { viewBox: '64 64 896 896', focusable: 'false' },
      path: 'M912 190h-69.9c-9.8 0-19.1 4.5-25.1 12.2L404.7 724.5 207 474a32 32 0 00-25.1-12.2H112c-6.7 0-10.4 7.7-6.3 12.9l273.9 347c12.8 16.2 37.4 16.2 50.3 0l488.4-618.9c4.1-5.1.4-12.8-6.3-12.8z'
    },
    close: {
      attrs: { 'fill-rule': 'evenodd', viewBox: '64 64 896 896', focusable: 'false' },
      path: 'M799.86 166.31c.02 0 .04.02.08.06l57.69 57.7c.04.03.05.05.06.08a.12.12 0 010 .06c0 .03-.02.05-.06.09L569.93 512l287.7 287.7c.04.04.05.06.06.09a.12.12 0 010 .07c0 .02-.02.04-.06.08l-57.7 57.69c-.03.04-.05.05-.07.06a.12.12 0 01-.07 0c-.03 0-.05-.02-.09-.06L512 569.93l-287.7 287.7c-.04.04-.06.05-.09.06a.12.12 0 01-.07 0c-.02 0-.04-.02-.08-.06l-57.69-57.7c-.04-.03-.05-.05-.06-.07a.12.12 0 010-.07c0-.03.02-.05.06-.09L454.07 512l-287.7-287.7c-.04-.04-.05-.06-.06-.09a.12.12 0 010-.07c0-.02.02-.04.06-.08l57.7-57.69c.03-.04.05-.05.07-.06a.12.12 0 01.07 0c.03 0 .05.02.09.06L512 454.07l287.7-287.7c.04-.04.06-.05.09-.06a.12.12 0 01.07 0z'
    },
    'close-circle': {
      attrs: { 'fill-rule': 'evenodd', viewBox: '64 64 896 896', focusable: 'false' },
      path: 'M512 64c247.4 0 448 200.6 448 448S759.4 960 512 960 64 759.4 64 512 264.6 64 512 64zm127.98 274.82h-.04l-.08.06L512 466.75 384.14 338.88c-.04-.05-.06-.06-.08-.06a.12.12 0 00-.07 0c-.03 0-.05.01-.09.05l-45.02 45.02a.2.2 0 00-.05.09.12.12 0 000 .07v.02a.27.27 0 00.06.06L466.75 512 338.88 639.86c-.05.04-.06.06-.06.08a.12.12 0 000 .07c0 .03.01.05.05.09l45.02 45.02a.2.2 0 00.09.05.12.12 0 00.07 0c.02 0 .04-.01.08-.05L512 557.25l127.86 127.87c.04.04.06.05.08.05a.12.12 0 00.07 0c.03 0 .05-.01.09-.05l45.02-45.02a.2.2 0 00.05-.09.12.12 0 000-.07v-.02a.27.27 0 00-.05-.06L557.25 512l127.87-127.86c.04-.04.05-.06.05-.08a.12.12 0 000-.07c0-.03-.01-.05-.05-.09l-45.02-45.02a.2.2 0 00-.09-.05.12.12 0 00-.07 0z'
    }
  } as const;

  let { name, spin = false }: { name: keyof typeof icons; spin?: boolean; } = $props();
  const config = useConfig();
  let icon = $derived(icons[name]);
  let iconClass = $derived(prefixedIconClass(config.iconPrefixCls, name, spin || name === 'loading'));
</script>

{#key name}
  <span {...{
    role: 'img',
    'aria-label': name,
    class: iconClass
  }}><svg {...icon.attrs} data-icon={name} width="1em" height="1em" fill="currentColor"
    aria-hidden="true"><path d={icon.path} /></svg></span>
{/key}
