<script lang="ts">
  import { Button, ConfigProvider, type ButtonContent } from '@woodger/antd';
  import { buttonSpacingProfiles, buttonSpacingStates } from './button-spacing-cases';

  const profileId = new URLSearchParams(globalThis.location?.search).get('profile');
  const profile = buttonSpacingProfiles.find(({ id }) => id === profileId)
    ?? buttonSpacingProfiles[0];
  let phase = $state(0);
  const captionState = $derived(buttonSpacingStates[phase]);
  const label = $derived<ButtonContent>(captionState.separate ? [first, null, last]
    : profile.link ? [[null, caption, false]] : caption);
  let clicks = $state(0);

  /** Changes caption or Button props while leaving the user's focus on the action. */
  function advance() {
    phase = (phase + 1) % buttonSpacingStates.length;
  }
</script>

{#snippet first()}<span data-spacing-part="first">确</span>{/snippet}
{#snippet last()}<span data-spacing-part="last">{captionState.last ?? '定'}</span>{/snippet}
{#snippet caption()}{@render first()}{@render last()}{/snippet}
{#snippet graphic()}<span data-spacing-icon aria-hidden="true">+</span>{/snippet}

<section id="button-spacing-fixture">
  <ConfigProvider theme={{ token: { motion: false } }} direction={profile.link ? 'rtl' : 'ltr'}
    button={{ autoInsertSpace: captionState.providerSpace }}>
    <Button id="spacing-action" data-spacing-phase={captionState.id}
      href={profile.link ? '#details' : undefined} prefixCls={profile.prefix}
      children={label} type={captionState.type} icon={captionState.icon ? graphic : undefined}
      loading={captionState.loading} autoInsertSpace={captionState.localSpace}
      onclick={() => { clicks++; }} />
  </ConfigProvider>
  <button id="spacing-next" type="button" onclick={advance}>Update caption</button>
  <output aria-label="Caption clicks">{clicks}</output>
</section>
