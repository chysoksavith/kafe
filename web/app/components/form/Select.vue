<script setup lang="ts">
type ControlSize = 'xs' | 'sm' | 'md' | 'lg'

export interface SelectOption {
  label: string
  value: string | number
  disabled?: boolean
}

defineOptions({ inheritAttrs: false })

const model = defineModel<string | number | null>({ default: '' })

withDefaults(
  defineProps<{
    options?: SelectOption[]
    placeholder?: string
    label?: string
    error?: string
    hint?: string
    required?: boolean
    size?: ControlSize
    selectClass?: string
  }>(),
  {
    options: () => [],
    size: 'md',
  },
)

const fieldId = useId()
</script>

<template>
  <FormField :label="label" :for-id="fieldId" :required="required" :error="error" :hint="hint">
    <select
      :id="fieldId"
      v-model="model"
      :required="required"
      class="select w-full"
      :class="[
        size !== 'md' ? `select-${size}` : '',
        { 'select-error': error },
        selectClass,
      ]"
      v-bind="$attrs"
    >
      <option v-if="placeholder" disabled value="">
        {{ placeholder }}
      </option>
      <option
        v-for="opt in options"
        :key="String(opt.value)"
        :value="opt.value"
        :disabled="opt.disabled"
      >
        {{ opt.label }}
      </option>
      <slot />
    </select>
  </FormField>
</template>
