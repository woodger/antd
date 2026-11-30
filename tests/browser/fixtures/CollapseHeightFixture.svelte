<script lang="ts">
  import { untrack } from 'svelte';
  import { Collapse, ConfigProvider } from '@woodger/antd';
  import type reference from '../../reference/ant-design-collapse-height-reference.json';

  let { profile }: { profile: typeof reference.samples[number]['profile'] } = $props();
  let open = $state(untrack(() => Boolean(profile.initial)));
  let motion = $state<boolean | undefined>(untrack(() => profile.disabled ? false : undefined));
  let events = $state<string[][]>([]);

  function change(keys: string[]) {
    open = keys.includes('panel');
    events = [...events, keys];
  }
</script>

{#snippet content()}
  <div style:height="120px">
    <label>Panel draft<input id="probe-draft" name="draft" value="Initial draft" /></label>
    <span id="probe-descendant">Panel content</span>
  </div>
{/snippet}

<ConfigProvider prefixCls={profile.prefix} theme={{ token: {
  ...(motion === undefined ? {} : { motion }),
  ...(profile.duration ? { motionDurationMid: profile.duration } : {})
} }}>
  <form id="probe-form">
    <Collapse prefixCls={profile.local} activeKey={open ? ['panel'] : []}
      destroyOnHidden={profile.destroy} onChange={change}
      items={[{
        key: 'panel', id: 'probe-item', label: 'Section', styles: { body: { padding: 0 } },
        forceRender: profile.force, children: content
      }]} />
    <output id="probe-events">{JSON.stringify(events)}</output>
  </form>
</ConfigProvider>
<button id="probe-close" type="button" onclick={() => { open = false; }}>Close from owner</button>
<button id="probe-disable" type="button" onclick={() => { motion = false; }}>Disable motion</button>
