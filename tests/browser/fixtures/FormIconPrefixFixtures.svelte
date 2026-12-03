<script lang="ts">
  import { Button, ConfigProvider, Form, FormItem, Input, InputNumber } from '@woodger/antd';
  import {
    feedbackStatuses, formIconProfiles, formIconTheme
  } from '../config-provider/form-icon-prefix-driver';

  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const componentPrefix = formIconProfiles.find(profile => profile.id === params?.get('profile'))
    ?.componentPrefix;
  const theme = params?.get('styles') === 'prebuilt'
    ? { ...formIconTheme, zeroRuntime: true } : formIconTheme;
  const csp = { nonce: 'form-icon-nonce' };
  let iconPrefix = $state('glyph');
</script>

{#snippet authoredIcon()}<span class="authored-icon" aria-hidden="true">+</span>{/snippet}

<main id="form-icon-prefix-fixture">
  <section id="outside" data-form-icon-field><Input.Password /></section>
  <button id="rename-form-icons" type="button" data-icon-prefix={iconPrefix}
    onclick={() => { iconPrefix = 'moved'; }}>Rename icons</button>
  <ConfigProvider prefixCls={componentPrefix} iconPrefixCls={iconPrefix} {theme} {csp}>
    <section id="password" data-form-icon-field><Input.Password defaultValue="secret" /></section>
    <section id="search" data-form-icon-field data-form-icon-button><Input.Search /></section>
    <section id="search-loading" data-form-icon-field data-form-icon-button>
      <Input.Search enterButton loading />
    </section>
    <section id="stepper" data-form-icon-field><InputNumber defaultValue={2} /></section>
    <section id="spinner" data-form-icon-field><InputNumber mode="spinner" /></section>
    <section id="button" data-form-icon-field data-form-icon-button><Button loading>Save</Button></section>
    <section id="button-icon-only" data-form-icon-field data-form-icon-button>
      <Button loading icon={authoredIcon} color="primary" variant="solid" />
    </section>
    <section id="button-small" data-form-icon-field data-form-icon-button><Button loading size="small" /></section>
    <section id="button-large" data-form-icon-field data-form-icon-button><Button loading size="large" /></section>
    <section id="clear" data-form-icon-field><Input allowClear defaultValue="Clear me" /></section>
    <section id="textarea-clear" data-form-icon-field><Input.TextArea allowClear defaultValue="Clear me" /></section>
    <Form layout="vertical">
      {#each feedbackStatuses as status (status)}
        <section id={`feedback-${status}`} data-form-icon-field>
          <FormItem label={status} hasFeedback validateStatus={status}
            tooltip={status === 'success' ? 'Hint' : undefined}><Input /></FormItem>
        </section>
      {/each}
      <section id="feedback-local" data-form-icon-field>
        <FormItem label="Nested" tooltip="Hint" hasFeedback validateStatus="success">
          <ConfigProvider iconPrefixCls="local"><Input /></ConfigProvider>
        </FormItem>
      </section>
      <section id="feedback-authored" data-form-icon-field>
        <FormItem label="Authored" validateStatus="error" tooltip={{ title: 'Hint', icon: authoredIcon }}
          hasFeedback={{ icons: () => ({ error: authoredIcon }) }}><Input /></FormItem>
      </section>
    </Form>
    <section id="authored" data-form-icon-field>
      <Input.Password iconRender={() => authoredIcon} />
      <Input.Search searchIcon={authoredIcon} />
      <InputNumber controls={{ upIcon: authoredIcon }} />
      <Button loading={{ icon: authoredIcon }} />
    </section>
    <ConfigProvider iconPrefixCls="">
      <section id="inherit" data-form-icon-field><Input.Password /></section>
    </ConfigProvider>
    <ConfigProvider iconPrefixCls="local">
      <section id="override" data-form-icon-field><Input.Password /></section>
    </ConfigProvider>
    <ConfigProvider iconPrefixCls="anticon">
      <section id="reset" data-form-icon-field><Input.Password /></section>
    </ConfigProvider>
  </ConfigProvider>
</main>
