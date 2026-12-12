<script lang="ts">
  import {
    Button, ConfigProvider, FloatButton, Popconfirm, FloatButtonGroup, FloatButtonBackTop,
    type ButtonContent, type ButtonLoading
  } from '@woodger/antd';
  import type { ButtonContentProfile } from './button-content.types';

  let { sample, mutable = false, snippetLabel = false }: {
    sample: ButtonContentProfile;
    mutable?: boolean;
    snippetLabel?: boolean;
  } = $props();
  let phase = $state([1]);
  let open = $state(true);
  let scroll = $state<HTMLDivElement>();
  let clicks = $state(0);
  let emphasisText = $state('changes');
  let cjkText = $state('确定');
  const semantic = {
    classNames: { content: 'array-label', icon: 'array-icon' },
    styles: { content: 'color:#0d4275' }
  };
  const loading = $derived<ButtonLoading>(
    sample.loading === 'local' ? { icon: [localSpinner, [0]] } : sample.loading === 'provider'
  );
  const label = $derived.by((): ButtonContent => {
    if (snippetLabel) {
      return [[null, cjk, [false]]];
    }
    switch (sample.variant) {
      case 'flat': return ['Apply ', [0, ' now']];
      case 'empty': return [[], []];
      case 'number': return [[0]];
      case 'null-runs': return ['First', [null, 0], false, ['Last']];
      case 'sparse': {
        const entries: ButtonContent[] = [];
        entries[1] = 0;
        return ['First', entries, 'Last'];
      }
      case 'nan': return ['First', [NaN, 0], 'Last'];
      case 'cjk': return ['确', ['定']];
      case 'cjk-one': return [[null, '确定', [false]]];
      case 'cjk-gap': return ['确', [false, '定']];
      case 'cjk-empty': return ['', ['确定']];
      case 'state': return ['Run ', [phase, ' ', emphasis]];
      case 'mixed': return ['Apply ', [0, ' ', emphasis]];
    }
  });

  /** Changes the same values with or without replacing the authored arrays. */
  function edit() {
    const next = phase[0] + 1;

    if (mutable) {
      phase[0] = next;
    }
    else {
      phase = [next];
    }
  }
</script>

<style>
  .stage {
    width: 360px;
    margin: 100px 80px;
  }

  .scroll {
    height: 60px;
    overflow: auto;
  }

  .scroll-content {
    height: 1000px;
  }
</style>

{#snippet emphasis()}<strong data-array-mark="label">{emphasisText}</strong>{/snippet}
{#snippet cjk()}<strong data-array-mark="label">{cjkText}</strong>{/snippet}
{#snippet icon()}<i data-array-mark="icon">I</i>{/snippet}
{#snippet localSpinner()}<b data-array-mark="local-spinner">L</b>{/snippet}
{#snippet providerSpinner()}<b data-array-mark="provider-spinner">P</b>{/snippet}

<ConfigProvider theme={{ token: { motion: false } }}
  button={{ loadingIcon: [providerSpinner, [1]] }} floatButton={{ backTopIcon: [icon, [5]] }}>
  <button type="button" onclick={() => { open = !open; }}>Toggle action panel</button>
  <button type="button" onclick={edit}>Update action arrays</button>
  <button type="button" onclick={() => { emphasisText = 'edits'; cjkText = 'Done'; }}>
    Update Snippet capture
  </button>
  <output aria-label="Action clicks">{clicks}</output>
  <div class="stage">
    {#if sample.family === 'button'}
      <Button {...semantic} id="array-action" children={label} {loading}
        icon={sample.icon ? [icon, [0]] : undefined} type={sample.type} href={sample.href}
        autoInsertSpace={sample.autoInsertSpace} onclick={() => { clicks++; }} />
    {:else if sample.family === 'float'}
      <FloatButton {...semantic} id="array-action" shape="square" content={label}
        badge={sample.badge ? { count: 3 } : undefined}
        tooltip={sample.tooltip ? ['Hint ', [0, ' ', emphasis]] : undefined} />
    {:else if sample.family === 'float-group'}
      <FloatButtonGroup trigger="click" open closeIcon={[icon, [0]]}
        classNames={{ trigger: 'array-group-trigger' }}>
        <FloatButton content="Other" />
      </FloatButtonGroup>
    {:else if sample.family === 'float-back-top'}
      <FloatButtonBackTop id="array-action" target={() => scroll ?? null} visibilityHeight={20} />
    {:else}
      <Popconfirm title="Review changes" icon={[icon, sample.variant === 'state' ? phase : [0]]}
        okText={label} cancelText={['Back ', [phase, ' ', emphasis]]}
        okButtonProps={{ ...semantic, icon: ['+0', phase] }} cancelButtonProps={semantic}
        {open} fresh={sample.fresh} motion={{ motionName: '' }}>
        <button type="button">Review action</button>
      </Popconfirm>
    {/if}
  </div>
  {#if sample.family === 'float-back-top'}
    <div class="scroll" id="scroll-probe" bind:this={scroll}><div class="scroll-content"></div></div>
  {/if}
</ConfigProvider>
