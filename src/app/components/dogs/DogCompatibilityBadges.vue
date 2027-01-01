<template>
  <ul v-if="badges.length" class="flex flex-wrap gap-1.5" data-testid="dog-badges">
    <li
      v-for="badge in badges"
      :key="badge.key"
      :class="[
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs',
        badge.caution
          ? 'border border-amber-300 bg-amber-100 font-semibold text-amber-900'
          : 'bg-gray-100 text-gray-700',
      ]"
      :data-testid="badge.caution ? 'dog-badge-caution' : 'dog-badge'"
    >
      <span v-if="badge.caution" aria-hidden="true">⚠</span>
      <span v-if="badge.caution" class="sr-only">Caution:</span>
      {{ badge.label }}
    </li>
  </ul>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { DogCompatibilityFacts } from '~/types'
import { getDogCompatibilityBadges } from '#shared/utils/dogs'

const props = defineProps<{ dog: Partial<DogCompatibilityFacts> }>()

const badges = computed(() => getDogCompatibilityBadges(props.dog))
</script>
