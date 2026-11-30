<script lang="ts">
  import { Avatar, ConfigProvider, type AvatarSize, type RenderEmptyContent } from '@woodger/antd';
  import reference from './ant-design-avatar-content-reference.json' with { type: 'json' };

  let { id }: { id: string; } = $props();
  let profile = $derived(reference.settings.profiles.find(profile => profile.id === id)
    ?? reference.settings.profiles[0]);
  let size = $derived<AvatarSize>(profile.size);
  let direction = $derived<'ltr' | 'rtl'>(profile.direction === 'rtl' ? 'rtl' : 'ltr');
  const theme = { token: { motion: false } };
  let phase = $state(0);
  const values: Record<string, RenderEmptyContent> = {
    rich: ['X ', [false, mark, ' ', null, 0]],
    zero: 0,
    true: true,
    empty: [],
    false: false,
    blank: '',
    space: ' ',
    null: null,
    sparse: [false, null],
    fallback: 'Fallback'
  };
</script>

{#snippet mark()}<b data-avatar-mark>{phase ? 'Q' : 'A'}</b>{/snippet}
{#snippet source()}<span data-avatar-src>S</span>{/snippet}

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Change avatars</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {theme} {direction}>
  <input id="probe-editor" aria-label="Draft" value="Draft" />
  {#each reference.settings.children as item (item.id)}
    <Avatar data-avatar-probe={item.id} {size} icon={values[item.icon]}
      children={values[item.children]} src={item.src ? source : undefined} />
  {/each}
</ConfigProvider>
