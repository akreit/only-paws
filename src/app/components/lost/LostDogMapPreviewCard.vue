<template>
  <div
    class="absolute bottom-4 left-1/2 z-20 w-[min(24rem,calc(100%-2rem))] -translate-x-1/2 overflow-hidden rounded-2xl bg-white shadow-2xl sm:left-auto sm:right-4 sm:translate-x-0"
    data-testid="lost-dog-preview"
    role="region"
    :aria-label="`Lost dog: ${post.dogName}`"
  >
    <div class="flex gap-4 p-4">
      <img
        v-if="photo"
        :src="photo"
        :alt="post.dogName"
        class="h-24 w-24 flex-shrink-0 rounded-xl object-cover"
        loading="lazy"
      />
      <div class="min-w-0 flex-1">
        <div class="flex items-start justify-between gap-2">
          <span
            class="inline-flex items-center rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-bold tracking-wide text-white"
          >
            LOST
          </span>
          <button
            type="button"
            class="-m-1 rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            aria-label="Close lost dog preview"
            @click="$emit('dismiss')"
          >
            ✕
          </button>
        </div>
        <h2 class="mt-1 truncate text-lg font-semibold text-gray-900">{{ post.dogName }}</h2>
        <p class="text-sm text-gray-600">
          Last seen near {{ post.areaLabel }} · {{ formatLostDogRelativeTime(post.lastSeenAt) }}
        </p>
        <p v-if="post.description" class="mt-1 line-clamp-2 text-sm text-gray-700">
          {{ post.description }}
        </p>
      </div>
    </div>
    <NuxtLink
      :to="`/lost/${post.id}`"
      class="block bg-red-600 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-red-700"
      data-testid="lost-dog-preview-link"
    >
      View alert & contact owner
    </NuxtLink>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { PublicLostDogPost } from '~/types'
import { cloudinaryTransformUrl, formatLostDogRelativeTime } from '#shared/utils/lost-dogs'

const props = defineProps<{ post: PublicLostDogPost }>()
defineEmits<{ dismiss: [] }>()

const photo = computed(() => {
  const url = props.post.photoUrls[0]
  return url ? cloudinaryTransformUrl(url, 'c_fill,w_200,h_200') : null
})
</script>
