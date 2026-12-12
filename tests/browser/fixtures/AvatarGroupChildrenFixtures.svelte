<script lang="ts">
  import {
    Avatar, ConfigProvider, AvatarGroup, type AvatarGroupMax, type RenderEmptyContent
  } from '@woodger/antd';
  import reference from './ant-design-avatar-group-children-reference.json' with { type: 'json' };

  let { id }: { id: string; } = $props();
  const { profiles } = reference.settings;
  let profile = $derived(profiles.find(item => item.id === id) ?? profiles[0]);
  let direction = $derived<'ltr' | 'rtl'>(profile.direction === 'rtl' ? 'rtl' : 'ltr');
  const theme = { token: { motion: false } };
  let phase = $state(0);
  let pressed = $state(0);
  let size = $derived(phase === 0 ? 42 : profile.size);
  let shape = $derived<'square' | 'circle'>(phase === 0 ? 'square' : 'circle');
  const children: RenderEmptyContent = [null, [false, primary], [action, 0, [editor, [true, nested]]]];
  let max = $derived<AvatarGroupMax>({
    count: phase < 2 ? 2 : 3,
    popover: {
      trigger: 'click',
      title: 'More authors',
      classNames: { content: 'probe-author-content' },
      ...(phase === 3 ? { content: ['Replacement ', [0]] } : {})
    }
  });
</script>

{#snippet primary()}<Avatar data-authored-primary children={['A', 0]} />{/snippet}
{#snippet action()}
  <button type="button" data-authored-action onclick={() => { pressed += 1; }}>Action {pressed}</button>
{/snippet}
{#snippet editor()}<input data-authored-editor aria-label="Author draft" value="Draft" />{/snippet}
{#snippet inherited()}<Avatar data-authored-inherited>B</Avatar>{/snippet}
{#snippet override()}<Avatar data-authored-override size={24} shape="square">C</Avatar>{/snippet}
{#snippet nested()}<AvatarGroup class="nested-authors" children={[inherited, override]} />{/snippet}

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Change group</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {direction} {theme}>
  <div style:margin="90px">
    <AvatarGroup prefixCls={profile.prefix} class="probe-group" {size} {shape} {max} {children} />
  </div>
</ConfigProvider>
