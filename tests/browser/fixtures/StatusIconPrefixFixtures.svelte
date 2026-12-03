<script lang="ts">
  import { Alert, ConfigProvider, Progress, Result, theme } from '@woodger/antd';
  import {
    alertStatuses, progressStatuses, resultStatuses, statusIconProfiles, statusIconTheme
  } from '../config-provider/status-icon-prefix-driver';

  const profile = typeof location === 'undefined'
    ? undefined : new URLSearchParams(location.search).get('profile');
  const componentPrefix = profile === 'overlapping' ? 'anticon'
    : statusIconProfiles.find(sample => sample.id === profile)?.componentPrefix;
  const csp = { nonce: 'status-icon-nonce' };
  const darkTheme = { algorithm: theme.darkAlgorithm };
  let iconPrefix = $state(profile === 'overlapping' ? 'glyph.ant-progress' : 'glyph');
</script>

{#snippet authoredIcon()}<span class="authored-icon" aria-hidden="true">+</span>{/snippet}
{#snippet namespacedIcon()}<span class={iconPrefix}>+</span>{/snippet}

<main id="status-icon-prefix-fixture">
  <section id="outside" data-status-icon-field><Result status="success" /></section>
  <button id="rename-status-icons" type="button" data-icon-prefix={iconPrefix}
    onclick={() => { iconPrefix = 'moved'; }}>Rename icons</button>
  <ConfigProvider prefixCls={componentPrefix} iconPrefixCls={iconPrefix} theme={statusIconTheme} {csp}>
    {#each alertStatuses as type (type)}
      <section id={`alert-${type}`} data-status-icon-field>
        <Alert {type} title={type} showIcon description={type === 'success' ? 'Description' : undefined}
          closable={{ disabled: type === 'error', 'aria-label': 'Dismiss status' }} />
      </section>
    {/each}
    {#each progressStatuses as { id, props } (id)}
      <section id={`progress-${id}`} data-status-icon-field><Progress {...props} /></section>
    {/each}
    <ConfigProvider theme={darkTheme}>
      <section id="progress-tiny" data-status-icon-field><Progress percent={100} size={18} type="circle" /></section>
    </ConfigProvider>
    {#each resultStatuses as status (status)}
      <section id={`result-${status}`} data-status-icon-field><Result {status} /></section>
    {/each}
    <section id="result-exception" data-status-icon-field><Result status={404} /></section>
    <section id="authored" data-status-icon-field>
      <Alert title="Authored" showIcon icon={authoredIcon}
        closable={{ closeIcon: authoredIcon, 'aria-label': 'Dismiss authored status' }} />
      <Progress percent={100} format={() => authoredIcon} />
      <Result icon={authoredIcon} />
    </section>
    <section id="result-authored-namespaced" data-status-icon-field>
      <Result status="info" icon={namespacedIcon} />
    </section>
    <ConfigProvider iconPrefixCls="">
      <section id="inherit" data-status-icon-field><Result status="success" /></section>
    </ConfigProvider>
    <ConfigProvider iconPrefixCls="local">
      <section id="override" data-status-icon-field><Result status="success" /></section>
    </ConfigProvider>
    <ConfigProvider iconPrefixCls="anticon">
      <section id="reset" data-status-icon-field><Result status="success" /></section>
    </ConfigProvider>
  </ConfigProvider>
</main>
