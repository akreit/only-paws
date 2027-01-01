<template>
  <fieldset>
    <legend class="mb-1 text-xs font-medium text-gray-700">{{ label }}</legend>
    <div class="flex flex-wrap gap-1.5" role="radiogroup" :aria-label="label">
      <button
        v-for="option in options"
        :key="option.value"
        type="button"
        role="radio"
        :aria-checked="modelValue === option.value"
        :class="[
          'rounded-full border px-2.5 py-1 text-xs transition-colors',
          modelValue === option.value
            ? 'border-blue-600 bg-blue-600 text-white'
            : 'border-gray-300 text-gray-700 hover:border-gray-400',
        ]"
        :data-testid="`chip-${name}-${option.value}`"
        @click="select(option.value)"
      >
        {{ option.label }}
      </button>
    </div>
  </fieldset>
</template>

<script setup lang="ts" generic="T extends string">
const props = withDefaults(
  defineProps<{
    label: string
    /** Used in test ids */
    name: string
    options: readonly { value: T; label: string }[]
    modelValue: T | null
    /** Tapping the selected chip again clears it (for optional fields without "Not sure") */
    toggleable?: boolean
  }>(),
  { toggleable: false }
)

const emit = defineEmits<{ 'update:modelValue': [value: T | null] }>()

function select(value: T) {
  emit('update:modelValue', props.toggleable && props.modelValue === value ? null : value)
}
</script>
