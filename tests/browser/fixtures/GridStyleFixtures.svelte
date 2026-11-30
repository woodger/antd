<script lang="ts">
  import { Col, ConfigProvider, Form, FormItem, Input, Row } from '@woodger/antd';
  import reference from './ant-design-grid-style-reference.json' with { type: 'json' };

  const { settings } = reference;
  const [horizontal, vertical] = settings.gutter;
  const gutter: [number, number] = [horizontal, vertical];
  const theme = { token: { motion: false } };
  const initialValues = { first: 'Initial' };
  let phase = $state(0);
  const styles = $derived(settings.phases[phase]);
</script>

<section id="grid-style-fixture">
  <select aria-label="Grid style phase" bind:value={phase}>
    {#each settings.phases as phase, index (phase)}
      <option value={index}>{index}</option>
    {/each}
  </select>
  <Row id="grid-style-row" {gutter} wrap={false} style={styles.row}>
    <Col id="grid-style-col" flex={1} md={{ flex: '32px' }} style={styles.col}>Grid</Col>
  </Row>
  <ConfigProvider prefixCls={settings.formPrefix} {theme}>
    <Form layout="horizontal" {initialValues}
      labelCol={{ span: 7, style: styles.label }} wrapperCol={{ span: 17, style: styles.wrapper }}>
      <section id="grid-style-inherited">
        <FormItem name="first" label="Inherited">
          {#snippet control(editor)}
            <Input {...editor.props} aria-label="Grid column editor"
              onChange={event => editor.emit('onChange', event)} />
          {/snippet}
        </FormItem>
      </section>
      <section id="grid-style-local">
        <FormItem name="second" label="Local"
          labelCol={styles.localLabel && { span: 8, style: styles.localLabel }}
          wrapperCol={styles.localWrapper && { span: 16, style: styles.localWrapper }}>
          <Input />
        </FormItem>
      </section>
    </Form>
  </ConfigProvider>
</section>
