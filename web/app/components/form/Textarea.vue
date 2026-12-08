<script setup lang="ts">
type ControlSize = 'xs' | 'sm' | 'md' | 'lg'

defineOptions({ inheritAttrs: false })

const model = defineModel<string | null>({ default: '' })

withDefaults(
  defineProps<{
    label?: string
    error?: string
    hint?: string
    required?: boolean
    rows?: number
    size?: ControlSize
    textareaClass?: string
  }>(),
  {
    rows: 3,
    size: 'md',
  },
)

const fieldId = useId()
const textareaRef = ref<HTMLTextAreaElement | null>(null)
defineExpose({ focus: () => textareaRef.value?.focus() })
</script>

<template>
  <FormField :label="label" :for-id="fieldId" :required="required" :error="error" :hint="hint">
    <textarea
      :id="fieldId"
      ref="textareaRef"
      v-model="model"
      :rows="rows"
      :required="required"
      class="textarea w-full"
      :class="[
        size !== 'md' ? `textarea-${size}` : '',
        { 'textarea-error': error },
        textareaClass,
      ]"
      v-bind="$attrs"
    />
  </FormField>
</template>
