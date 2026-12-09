<script lang="ts">
  import { ConfigProvider, Select } from '@woodger/antd';
  import { selectModeOptions, selectModeProfiles } from './select-mode-profiles';

  const ModeSelect = Select<
    string | number,
    'multiple' | 'tags' | undefined,
    (typeof selectModeOptions)[number],
    boolean
  >;
  const requested = new URLSearchParams(globalThis.location?.search).get('profile');
  const profile = selectModeProfiles.find(entry => entry.name === requested) ?? selectModeProfiles[0];
  let multiple = $state(false);
  let events = $state<unknown[]>([]);
  const mode = $derived(multiple ? profile.mode : undefined);
  const defaultValue = $derived(multiple && profile.defaultValue !== undefined
    ? [profile.defaultValue] : profile.defaultValue);

  /** Leaves the selection with Select and records changes requested by its editor. */
  function onChange(value: unknown) {
    events = [...events, value];
  }
</script>

<section id="select-mode-fixture">
  <button type="button" id="switch-select-mode" onclick={() => multiple = !multiple}>
    Change mode
  </button>
  <form>
    <ConfigProvider theme={{ token: { motion: false } }}>
      <ModeSelect id="mode-choice" name="choice" {mode} {defaultValue} options={selectModeOptions}
        labelInValue={profile.labelInValue} {onChange} showSearch={{}} virtual={false}
        style="width: 240px" />
    </ConfigProvider>
  </form>
  <output aria-label="Mode selection events">{JSON.stringify(events)}</output>
</section>
