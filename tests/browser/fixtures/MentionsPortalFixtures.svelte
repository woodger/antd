<script lang="ts">
  import { ConfigProvider, Mentions, type MentionsOption } from '@woodger/antd';
  import { mentionsPortalCases, mentionsPortalText } from './mentions-portal-cases';
  import './mentions-portal.css';

  const params = new URLSearchParams(typeof window === 'undefined' ? '' : location.search);
  const name = params.get('sample') ?? 'plain';
  const entry = mentionsPortalCases.find(sample => sample.name === name);
  if (!entry) throw new Error('Unknown Mentions portal profile');

  const sample = entry;
  const theme = {
    cssVar: { key: 'mentions-portal' },
    token: { motion: params.has('motion') }
  };
  const options: MentionsOption[] = [
    { value: 'alpha', label: 'Alpha' },
    { value: 'beta', label: 'Beta' },
    { value: 'blocked', label: 'Blocked', disabled: true }
  ];
  const transitionName = params.get('transition') ?? undefined;
  let target = $state<HTMLDivElement>();
  let inBody = $state(false);
  let selected = $state<string>();
</script>

{#snippet content()}
  <div class="mentions-portal-content" data-wrap={sample.wrap || undefined}>
    {#if sample.wrap}<p>{mentionsPortalText}</p>
    {:else}<span>Custom suggestions</span>{/if}
  </div>
{/snippet}

<section id="mentions-portal-fixture">
  <div style={sample.frame}>
    <div class="mentions-portal-target" bind:this={target} style={sample.portal}>
      {#if sample.scroll}<div class="mentions-portal-spacer"></div>{/if}
    </div>
  </div>
  <div class="mentions-portal-stage" style={sample.stage}>
    <ConfigProvider {theme} direction={sample.rtl ? 'rtl' : 'ltr'}>
      <Mentions aria-label="Portal mention entry" {options} rows={3}
        defaultValue={sample.text ?? 'hello '} prefix={sample.prefix ?? '@'}
        placement={sample.placement}
        {...sample.direction === undefined ? {} : { direction: sample.direction }}
        styles={{ popup: sample.popupStyle }}
        classNames={{ popup: 'motion-audit-popup' }}
        {transitionName}
        popupRender={sample.custom ? content : undefined}
        getPopupContainer={() => inBody ? document.body : target ?? document.body}
        onSelect={option => { selected = option.value; }} />
    </ConfigProvider>
  </div>
  <output aria-label="Portal mention selection">{selected}</output>
  {#if params.has('retarget')}
    <button type="button" onclick={() => { inBody = !inBody; }}>Switch mention container</button>
  {/if}
</section>
