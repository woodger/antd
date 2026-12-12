<script lang="ts">
  import {
    Button, ConfigProvider, Input, Space, SpaceAddon, SpaceCompact, type SpaceCompactProps,
    type SpaceContent
  } from '@woodger/antd';

  let { direction }: { direction: 'ltr' | 'rtl'; } = $props();
  let phase = $state(0);
  let presses = $state(0);
  const spaceChildren: SpaceContent = ['Start', [false, 0, [null, heading]], '', []];
  const separator: SpaceContent = [' ', [arrow, false, 0]];
  const addonChildren: SpaceContent = ['Add ', [part, null, 0]];
  let compactItems: SpaceCompactProps['items'] = $derived([
    phase ? '' : null,
    [false, { key: 'editor', children: editor }],
    [{ key: 'addon', children: addon }],
    [{ key: 'action', children: action }, phase ? 0 : false]
  ]);
</script>

{#snippet heading()}<strong>{phase ? 'Second' : 'First'}</strong>{/snippet}
{#snippet arrow()}<i>→</i>{/snippet}
{#snippet groupTitle()}<b>Part</b>{/snippet}
{#snippet part()}<b>part</b>{/snippet}
{#snippet editor()}<Input defaultValue="Draft" aria-label="Compact editor" />{/snippet}
{#snippet addon()}<SpaceAddon children={addonChildren} />{/snippet}
{#snippet action()}<Button onClick={() => { presses += 1; }}>Apply</Button>{/snippet}

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Change entries</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {direction}>
  <Space id="probe-space" children={spaceChildren} {separator} />
  <Space id="probe-keyed" items={[{ key: 'group', children: [groupTitle, [' group ', false, 0]] },
    [null, 'Tail']]} children="Ignored" />
  <SpaceCompact id="probe-compact" size="small" items={compactItems} />
</ConfigProvider>
<output id="probe-presses">{presses}</output>
