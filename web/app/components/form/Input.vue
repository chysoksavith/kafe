<script setup lang="ts">
type ControlSize = 'xs' | 'sm' | 'md' | 'lg'

defineOptions({ inheritAttrs: false })

const model = defineModel<string | number | null>({ default: '' })

withDefaults(
  defineProps<{
    label?: string
    error?: string
    hint?: string
    required?: boolean
    size?: ControlSize
    inputClass?: string
  }>(),
  {
    size: 'md',
  },
)

const fieldId = useId()
const inputRef = ref<HTMLInputElement | null>(null)
defineExpose({ focus: () => inputRef.value?.focus() })
</script>

<template>
  <FormField :label="label" :for-id="fieldId" :required="required" :error="error" :hint="hint">
    <input
      :id="fieldId"
      ref="inputRef"
      v-model="model"
      :required="required"
      class="input w-full"
      :class="[
        size !== 'md' ? `input-${size}` : '',
        { 'input-error': error },
        inputClass,
      ]"
      v-bind="$attrs"
    />
  </FormField>
</template>
