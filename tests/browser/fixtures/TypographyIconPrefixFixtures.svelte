<script lang="ts">
  import {
    ConfigProvider, TypographyLink, TypographyParagraph, TypographyText, enUS
  } from '@woodger/antd';
  import {
    typographyClipboardText, typographyIconProfiles, typographyIconTheme
  } from '../typography/typography-icon-prefix-driver';

  let { initialEditing = false }: { initialEditing?: boolean } = $props();
  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = typographyIconProfiles.find(entry => entry.id === params?.get('profile'));
  const theme = params?.get('styles') === 'prebuilt'
    ? { ...typographyIconTheme, zeroRuntime: true } : typographyIconTheme;
  const csp = { nonce: 'typography-icon-nonce' };
  let iconPrefix = $state('glyph');
  let saved = $state('Original draft');
  let copyCount = $state(0);
  let resolveCopy: ((text: string) => void) | undefined;

  /** Holds the clipboard producer open until the fixture releases its value. */
  function prepareCopy() {
    return new Promise<string>(resolve => { resolveCopy = resolve; });
  }
</script>

{#snippet copyIcon()}<span data-authored-icon="copy">+</span>{/snippet}
{#snippet editIcon()}<span data-authored-icon="edit">+</span>{/snippet}
{#snippet enterIcon(className: string)}<span data-authored-icon="enter" class={className}>+</span>{/snippet}

<main id="typography-icon-prefix-fixture" data-typography-icon-prefix={iconPrefix}>
  <section id="outside" data-typography-icon-field>
    <TypographyParagraph copyable children="Outside draft" />
  </section>
  <input id="typography-icon-prefix-value" aria-label="Icon prefix" value={iconPrefix}
    oninput={event => { iconPrefix = event.currentTarget.value; }} />
  <button id="finish-typography-copy" type="button" onclick={() => resolveCopy?.(typographyClipboardText)}>
    Finish copy
  </button>
  <output id="typography-copy-count">{copyCount}</output>
  <output id="typography-saved-draft">{saved}</output>
  <ConfigProvider prefixCls={profile?.componentPrefix} iconPrefixCls={iconPrefix} {theme} {csp} locale={enUS}>
    <section id="copy" data-typography-icon-field>
      <TypographyText children="Copy example" copyable={{
        text: prepareCopy, tooltips: ['Copy draft', 'Draft copied'], onCopy: () => { copyCount += 1; }
      }} />
    </section>
    <section id="editor" data-typography-icon-field>
      <TypographyParagraph children={saved} prefixCls={profile?.editorPrefix} editable={{
        tooltip: 'Edit draft', editing: initialEditing || undefined, onChange: value => { saved = value; }
      }} />
    </section>
    <section id="authored" data-typography-icon-field>
      <TypographyParagraph children="Authored example" copyable={{ icon: copyIcon }}
        editable={{ tooltip: 'Edit authored', icon: editIcon, enterIcon }} />
    </section>
    <ConfigProvider iconPrefixCls="">
      <section id="inherit" data-typography-icon-field><TypographyParagraph copyable children="Inherited" /></section>
    </ConfigProvider>
    <ConfigProvider iconPrefixCls="local">
      <section id="local" data-typography-icon-field><TypographyLink href="#local" copyable children="Local" /></section>
    </ConfigProvider>
    <ConfigProvider iconPrefixCls="anticon">
      <section id="reset" data-typography-icon-field><TypographyParagraph copyable children="Reset" /></section>
    </ConfigProvider>
  </ConfigProvider>
</main>
