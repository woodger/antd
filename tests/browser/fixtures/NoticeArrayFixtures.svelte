<script lang="ts">
  import NoticeArrayCase from './NoticeArrayCase.svelte';
  import reference from './ant-design-notice-arrays-reference.json';
  import type { NoticeArrayProfile } from './notice-arrays.types';

  const params = new URLSearchParams(location.search);
  const name = params.get('sample');
  const sample = reference.cases.find(entry => entry.name === name) ?? reference.cases[0];
</script>

<section id="notice-arrays-fixture">
  <NoticeArrayCase sample={sample as NoticeArrayProfile} timed={params.has('timed')} />
</section>
