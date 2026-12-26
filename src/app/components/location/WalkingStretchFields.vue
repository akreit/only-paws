<template>
  <div class="space-y-4">
    <!-- Sidewalk / low traffic -->
    <fieldset>
      <legend class="mb-2 text-sm font-medium text-gray-700">Sidewalk / low traffic</legend>
      <div class="flex flex-wrap gap-2" role="group" aria-label="Sidewalk / low traffic">
        <button
          v-for="option in triStateOptions"
          :key="option.key"
          type="button"
          :aria-pressed="sidewalkLowTraffic === option.value"
          :data-testid="`sidewalk-${option.key}`"
          :class="[
            'rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
            sidewalkLowTraffic === option.value
              ? 'bg-green-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200',
          ]"
          @click="sidewalkLowTraffic = option.value"
        >
          {{ option.label }}
        </button>
      </div>
    </fieldset>

    <!-- Shaded / well-lit -->
    <fieldset>
      <legend class="mb-2 text-sm font-medium text-gray-700">Shaded / well-lit</legend>
      <div class="flex flex-wrap gap-2" role="group" aria-label="Shaded / well-lit">
        <button
          v-for="option in triStateOptions"
          :key="option.key"
          type="button"
          :aria-pressed="shadedWellLit === option.value"
          :data-testid="`shaded-${option.key}`"
          :class="[
            'rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
            shadedWellLit === option.value
              ? 'bg-green-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200',
          ]"
          @click="shadedWellLit = option.value"
        >
          {{ option.label }}
        </button>
      </div>
    </fieldset>

    <!-- Best time of day -->
    <fieldset>
      <legend class="mb-2 text-sm font-medium text-gray-700">Best time of day</legend>
      <div class="flex flex-wrap gap-2" role="group" aria-label="Best time of day">
        <button
          v-for="option in bestTimeOptions"
          :key="option.value"
          type="button"
          :aria-pressed="bestTimeOfDay === option.value"
          :data-testid="`best-time-${option.value}`"
          :class="[
            'rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
            bestTimeOfDay === option.value
              ? 'bg-green-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200',
          ]"
          @click="toggleBestTime(option.value)"
        >
          {{ option.label }}
        </button>
      </div>
    </fieldset>
  </div>
</template>

<script setup lang="ts">
import type { BestTimeOfDay } from '~/types'

const sidewalkLowTraffic = defineModel<boolean | null>('sidewalkLowTraffic', { default: null })
const shadedWellLit = defineModel<boolean | null>('shadedWellLit', { default: null })
const bestTimeOfDay = defineModel<BestTimeOfDay | null>('bestTimeOfDay', { default: null })

const triStateOptions: Array<{ key: string; label: string; value: boolean | null }> = [
  { key: 'yes', label: 'Yes', value: true },
  { key: 'no', label: 'No', value: false },
  { key: 'unknown', label: 'Unknown', value: null },
]

const bestTimeOptions = BEST_TIME_OF_DAY_VALUES.map((value) => ({
  value: value as BestTimeOfDay,
  label: BEST_TIME_OF_DAY_LABELS[value],
}))

function toggleBestTime(value: BestTimeOfDay) {
  bestTimeOfDay.value = bestTimeOfDay.value === value ? null : value
}
</script>
