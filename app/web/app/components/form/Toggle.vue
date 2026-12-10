<script setup lang="ts">
type ControlSize = 'xs' | 'sm' | 'md' | 'lg'

defineOptions({ inheritAttrs: false })

const model = defineModel<boolean>({ default: false })

withDefaults(
  defineProps<{
    label?: string
    error?: string
    required?: boolean
    size?: ControlSize
    toggleClass?: string
  }>(),
  {
    size: 'md',
  },
)

const fieldId = useId()
</script>

<template>
  <div class="flex flex-col gap-1">
    <label :for="fieldId" class="inline-flex items-center gap-2.5 cursor-pointer w-fit">
      <input
        :id="fieldId"
        v-model="model"
        type="checkbox"
        :required="required"
        class="toggle toggle-primary"
        :class="[
          size !== 'md' ? `toggle-${size}` : '',
          { 'toggle-error': error },
          toggleClass,
        ]"
        v-bind="$attrs"
      />
      <span v-if="label || $slots.default" class="text-sm text-base-content">
        <slot>{{ label }}</slot>
        <span v-if="required" class="text-error ml-0.5" aria-hidden="true">*</span>
      </span>
    </label>
    <p v-if="error" class="text-xs text-error">
      {{ error }}
    </p>
  </div>
</template>
