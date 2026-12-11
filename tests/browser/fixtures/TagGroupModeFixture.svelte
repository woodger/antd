<script lang="ts">
  import { CheckableTagGroup } from '@woodger/antd';
  import {
    tagGroupModeOptions, tagGroupModeProfiles, type TagGroupSelection
  } from './tag-group-presets';

  const requested = new URLSearchParams(globalThis.location?.search).get('profile');
  const profile = tagGroupModeProfiles.find(entry => entry.name === requested)
    ?? tagGroupModeProfiles[0];
  const options = tagGroupModeOptions(profile);
  let multiple = $state(false);
  let events = $state<TagGroupSelection[]>([]);
  const settings = $derived(multiple
    ? { multiple: true as const, defaultValue: [profile.initial.value] }
    : { multiple: false as const, defaultValue: profile.initial.value });

  /** Records selection requests while the mounted group still owns the value. */
  function handleChange(next: TagGroupSelection) {
    events = [...events, next];
  }
</script>

<section id="tag-group-mode-fixture">
  <button type="button" onclick={() => multiple = !multiple}>Change selection mode</button>
  <CheckableTagGroup {...settings} {options} role="group" aria-label="Mode-changing tag group"
    onChange={handleChange} />
  <output aria-label="Tag group mode events">{JSON.stringify(events)}</output>
</section>
