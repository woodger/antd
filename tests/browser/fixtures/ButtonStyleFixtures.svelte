<script lang="ts">
  import { Button, ConfigProvider, InputSearch } from '@woodger/antd';
  import type { ButtonConfig, ButtonSemanticProps, ButtonType } from '@woodger/antd';
  import reference from './ant-design-button-style-reference.json' with { type: 'json' };
  import boundaries from './ant-design-input-style-boundaries-reference.json' with { type: 'json' };

  const { phases, provider } = reference.settings;
  const config: ButtonConfig = {
    shape: 'round',
    style: provider.style,
    styles: ({ props }) => props.size === 'small' ? provider.slots : undefined
  };
  let phase = $state(0);
  let authored = $derived(phases[phase]);
  let kind = $derived<ButtonType>(authored.type === 'primary' ? 'primary' : 'default');
  let actionRef = $state<HTMLButtonElement | HTMLAnchorElement>();
  let linkRef = $state<HTMLButtonElement | HTMLAnchorElement>();
  let activated = $state('');

  const classes = { icon: 'probe-icon', content: 'probe-content' };
  const searchButtonRoot = boundaries.settings.providerButtonRoot;
  const searchText = new URLSearchParams(globalThis.location?.search).get('format') === 'text';
  const searchProvider = {
    styles: { root: searchText ? `color:${searchButtonRoot.color}` : searchButtonRoot }
  };
  let searchStyles = $derived({
    button: { root: boundaries.settings.searchButtonRoot[phase === 0 ? 0 : 1] }
  });

  function localStyles({ props }: { props: ButtonSemanticProps }) {
    return props.type === kind && props.shape === provider.shape ? authored.slots : undefined;
  }

  let presentation = $derived({
    type: kind, style: authored.style, styles: localStyles, classNames: classes
  });
</script>

{#snippet icon()}<span aria-hidden="true">◇</span>{/snippet}
{#snippet indicator()}<span aria-hidden="true">◉</span>{/snippet}

<section id="button-style-fixture">
  <select aria-label="Style phase" bind:value={phase}>
    {#each phases as authored, index (authored)}
      <option value={index}>{index}</option>
    {/each}
  </select>
  <ConfigProvider button={config} componentSize="small" theme={{ token: { motion: false } }}>
    <Button id="native" {...presentation} {icon} bind:nativeElement={actionRef}
      onclick={event => {
        activated = event.currentTarget === actionRef ? event.currentTarget.localName : 'changed';
      }}>Action</Button>
    <Button id="link" {...presentation} {icon} href="#destination" bind:nativeElement={linkRef}
      onclick={event => {
        activated = event.currentTarget === linkRef ? event.currentTarget.localName : 'changed';
      }}>Action</Button>
    <Button id="spinner" {...presentation} loading>Action</Button>
    <Button id="custom" {...presentation} loading={{ icon: indicator }}>Action</Button>
    <ConfigProvider button={{}}><Button id="replaced">Other</Button></ConfigProvider>
  </ConfigProvider>
  <ConfigProvider button={searchProvider}>
    <InputSearch aria-label="Search field" defaultValue="draft" enterButton="Find" styles={searchStyles} />
  </ConfigProvider>
  <ConfigProvider button={{
    style: 'display:inline-flex;display:future-layout;color:rgb(11,22,33) !important',
    styles: { icon: 'opacity:.5' }
  }}>
    <Button id="mixed" {icon} classNames={classes} style={{ color: 'red', height: 36 }}
      styles={{ icon: { opacity: undefined }, root: { width: 85 } }}>Mixed</Button>
  </ConfigProvider>
  <output aria-label="Activated control">{activated}</output>
  <span id="destination">Destination</span>
</section>
