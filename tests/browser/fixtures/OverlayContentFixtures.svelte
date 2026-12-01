<script lang="ts">
  import OverlayContentCase from './OverlayContentCase.svelte';
  import reference from './ant-design-overlay-content-reference.json';
  import type { OverlayContentProfile } from './overlay-content.types';

  const params = new URLSearchParams(location.search);
  const name = params.get('sample');
  const sample = reference.cases.find(entry => entry.name === name) ?? reference.cases[0];
</script>

<section id="overlay-content-fixture">
  <OverlayContentCase sample={sample as OverlayContentProfile}
    destroyOnHidden={params.has('destroy')} />
</section>
