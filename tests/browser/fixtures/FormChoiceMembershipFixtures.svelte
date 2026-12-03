<script lang="ts">
  import {
    Checkbox, CheckboxGroup, ConfigProvider, Form, FormItem, Radio, RadioButton, RadioGroup
  } from '@woodger/antd';

  const controls = ['checkbox', 'radio', 'radio-button'] as const;
  type Control = typeof controls[number];
  let prefix = $state('audit');
</script>

{#snippet choice(control: Control)}
  {#if control === 'checkbox'}<Checkbox>Choice</Checkbox>
  {:else if control === 'radio'}<Radio>Choice</Radio>
  {:else}<RadioButton>Choice</RadioButton>{/if}
{/snippet}

<div id="form-choice-membership-fixture">
  <button type="button" onclick={() => { prefix = 'alternate'; }}>Change prefix</button>
  <ConfigProvider prefixCls={prefix}>
    <Form>
      {#each controls as control}
        {@const valuePropName = control === 'checkbox' ? 'checked' : 'value'}
        <section data-case={`${control}:outside`}>{@render choice(control)}</section>
        <section data-case={`${control}:named`}>
          <FormItem name={`${control}-named`} {valuePropName}>{@render choice(control)}</FormItem>
        </section>
        <section data-case={`${control}:nameless`}>
          <FormItem label="Layout only">{@render choice(control)}</FormItem>
        </section>
        <section data-case={`${control}:bare-no-style`}>
          <FormItem name={`${control}-bare`} {valuePropName} noStyle>
            {@render choice(control)}
          </FormItem>
        </section>
        <section data-case={`${control}:nested-no-style`}>
          <FormItem label="Owner">
            <FormItem name={`${control}-nested`} {valuePropName} noStyle>
              {@render choice(control)}
            </FormItem>
          </FormItem>
        </section>
        <section data-case={`${control}:hidden-no-style`}>
          <FormItem name={`${control}-hidden`} {valuePropName} noStyle hidden>
            {@render choice(control)}
          </FormItem>
        </section>
      {/each}
    </Form>
    <Form name="group-fields">
      <FormItem name={['choices', 'flags']} htmlFor="group-fields_choices_flags">
        <CheckboxGroup>
          <Checkbox skipGroup>Same field</Checkbox>
          <FormItem name={['choices', 'flag']} htmlFor="group-fields_choices_flag" noStyle>
            <Checkbox skipGroup>Independent checkbox</Checkbox>
          </FormItem>
        </CheckboxGroup>
      </FormItem>
      <FormItem name={['choices', 'tone']} htmlFor="group-fields_choices_tone">
        <RadioGroup>
          <Radio>Group radio</Radio>
          <FormItem name={['choices', 'radio']} htmlFor="group-fields_choices_radio" noStyle>
            <Radio value="second">Independent radio</Radio>
          </FormItem>
        </RadioGroup>
      </FormItem>
    </Form>
  </ConfigProvider>
</div>
