<script lang="ts">
  import {
    ConfigProvider, Skeleton, SkeletonAvatar, SkeletonButton, SkeletonImage, SkeletonInput,
    SkeletonNode
  } from '@woodger/antd';
  import source from './ant-design-skeleton-css-object-reference.json';

  let phase = $state(0);
  let loading = $state(true);
  let styles = $derived(source.settings.phases[phase]);
  const { baseElement, main, mainClasses, provider } = source.settings;

  function elementProps(kind: string) {
    return {
      classNames: { root: 'probe-' + kind + '-root', content: 'probe-' + kind + '-content' },
      styles: baseElement,
      style: styles.element
    };
  }
</script>

<button type="button" id="probe-update" onclick={() => phase += 1}>Update styles</button>
<button type="button" id="probe-ready" onclick={() => loading = false}>Ready</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider skeleton={{ ...provider, styles: () => provider.styles }}>
  <Skeleton {...main} {loading} class="probe-main-host" style={styles.host}
    classNames={mainClasses} styles={() => styles.main}>
    <span id="probe-loaded">Loaded</span>
  </Skeleton>
  <SkeletonAvatar size={34} {...elementProps('avatar')} />
  <SkeletonButton {...elementProps('button')} />
  <SkeletonInput {...elementProps('input')} />
  <SkeletonImage {...elementProps('image')} />
  <SkeletonNode {...elementProps('node')}>
    <input id="probe-editor" aria-label="Draft" value="Seed" />
  </SkeletonNode>
</ConfigProvider>
