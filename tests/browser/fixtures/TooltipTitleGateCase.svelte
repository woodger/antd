<script lang="ts">
  import { Tooltip } from '@woodger/antd';
  import {
    tooltipTitleGateOptions, type TooltipTitleGateProfile
  } from '../tooltip/tooltip-title-gate-driver';

  let { profile }: { profile: TooltipTitleGateProfile } = $props();
  let title = $state<string>();
  let events = $state<boolean[]>([]);
  const options = $derived(tooltipTitleGateOptions(profile, title, record));

  function record(next: boolean) {
    events.push(next);
  }
</script>

<button id="tooltip-title-next" type="button" onclick={() => { title = 'Help'; }}>Add title</button>
<Tooltip {...options}>
  <button type="button" id="tooltip-title-trigger">Title trigger</button>
</Tooltip>
<output id="tooltip-title-events" hidden>{JSON.stringify(events)}</output>
