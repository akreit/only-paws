<template>
  <ul v-if="list.length" :class="compact ? 'space-y-2' : 'space-y-3'" data-testid="dog-list">
    <li v-for="dog in list" :key="dog.id" class="flex items-start gap-3" data-testid="dog-item">
      <img
        v-if="dog.photoUrl"
        :src="squareCropUrl(dog.photoUrl, 96)"
        :alt="dog.name"
        :class="[photoSize, 'shrink-0 rounded-full border border-gray-200 object-cover']"
      />
      <div
        v-else
        :class="[photoSize, 'flex shrink-0 items-center justify-center rounded-full bg-amber-50']"
        aria-hidden="true"
      >
        🐾
      </div>
      <div class="min-w-0 flex-1">
        <p class="text-sm text-gray-700">
          <span class="font-semibold text-gray-900" data-testid="dog-name">{{ dog.name }}</span>
          <span v-if="formatDogMeta(dog).length" class="text-gray-500" data-testid="dog-meta">
            · {{ formatDogMeta(dog).join(' · ') }}
          </span>
        </p>
        <DogCompatibilityBadges :dog="dog" class="mt-1" />
      </div>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { DogProfile } from '~/types'
import { formatDogMeta } from '#shared/utils/dogs'
import { squareCropUrl } from '#shared/utils/profile-photo'
import DogCompatibilityBadges from '~/components/dogs/DogCompatibilityBadges.vue'

const props = withDefaults(defineProps<{ dogs?: DogProfile[] | null; compact?: boolean }>(), {
  dogs: () => [],
  compact: false,
})

const list = computed(() => props.dogs ?? [])
const photoSize = computed(() => (props.compact ? 'h-9 w-9 text-base' : 'h-12 w-12 text-xl'))
</script>
