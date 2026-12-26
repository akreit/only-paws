<template>
  <section
    ref="root"
    role="dialog"
    aria-modal="false"
    :aria-labelledby="headingId"
    class="flex max-h-[60vh] flex-col overflow-y-auto bg-white shadow-2xl max-sm:rounded-t-2xl max-sm:pb-[env(safe-area-inset-bottom)] sm:max-h-full sm:rounded-2xl"
    data-testid="map-location-panel"
    @keydown.esc="emit('close')"
  >
    <div
      aria-hidden="true"
      class="mx-auto mt-2 h-1.5 w-10 flex-shrink-0 rounded-full bg-gray-300 sm:hidden"
    />
    <img
      v-if="photo"
      :src="photo.url"
      :alt="photo.caption || location.name"
      loading="lazy"
      decoding="async"
      class="h-40 w-full flex-shrink-0 object-cover"
    />

    <div class="space-y-3 p-5">
      <div class="flex items-start justify-between gap-4">
        <div class="min-w-0">
          <div class="mb-2 flex flex-wrap items-center gap-1.5">
            <div
              class="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold text-white"
              :style="{ backgroundColor: LOCATION_TYPE_COLORS[location.type] }"
            >
              {{ LOCATION_TYPE_ICONS[location.type] }} {{ LOCATION_TYPE_LABELS[location.type] }}
            </div>
            <span
              v-if="boardingSetupBadge"
              data-testid="boarding-setup-badge"
              class="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900"
            >
              {{ boardingSetupBadge }}
            </span>
          </div>
          <h2
            :id="headingId"
            ref="heading"
            tabindex="-1"
            class="text-lg font-semibold text-gray-900 focus:outline-none"
          >
            {{ location.name }}
          </h2>
        </div>

        <button
          type="button"
          class="rounded-full p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-600"
          aria-label="Close place details"
          @click="emit('close')"
        >
          <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      <div class="flex items-center gap-2 text-sm text-gray-600">
        <Rating :model-value="location.averageRating || 0" :readonly="true" size="sm" />
        <span v-if="location.averageRating">{{ formatRating(location.averageRating) }}</span>
        <span>({{ reviewCount }} {{ reviewCount === 1 ? 'review' : 'reviews' }})</span>
        <span v-if="favoriteCount" class="text-gray-500">· ❤️ {{ favoriteCount }}</span>
      </div>

      <ul
        v-if="boardingPills.length > 0"
        aria-label="Boarding details"
        data-testid="boarding-fact-pills"
        class="flex flex-wrap gap-1.5"
      >
        <li
          v-for="pill in boardingPills"
          :key="pill"
          class="rounded-full bg-orange-50 px-2.5 py-1 text-xs font-medium text-orange-900 ring-1 ring-inset ring-orange-200"
        >
          {{ pill }}
        </li>
      </ul>

      <PlaceFreshnessBar
        :location="location"
        :is-signed-in="isSignedIn"
        @updated="emit('freshnessUpdated', $event)"
      />

      <p class="text-sm text-gray-600">
        📍 {{ isHomeBoarding ? `Approximate area: ${location.address}` : location.address }}
      </p>

      <p v-if="location.description" class="line-clamp-4 text-sm text-gray-700">
        {{ location.description }}
      </p>

      <ul
        v-if="walkingChips.length > 0"
        aria-label="Walking stretch attributes"
        class="flex flex-wrap gap-2"
      >
        <li
          v-for="chip in walkingChips"
          :key="chip.key"
          class="rounded-full bg-green-50 px-2.5 py-1 text-xs font-medium text-green-800"
        >
          {{ chip.label }}
        </li>
      </ul>

      <ul
        v-if="features.length > 0"
        aria-label="Dog-friendly features"
        class="flex flex-wrap gap-2"
      >
        <li
          v-for="feature in features"
          :key="feature"
          class="rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-700"
        >
          {{ feature }}
        </li>
      </ul>

      <div v-if="telHref || safeWebsiteHref || safeIgHref" class="space-y-1 text-sm">
        <div v-if="telHref && location.phone">
          📞
          <a :href="telHref" class="text-blue-600 hover:underline">
            {{ formatPhoneNumber(location.phone) }}
          </a>
        </div>
        <div v-if="safeWebsiteHref">
          🌐
          <a
            :href="safeWebsiteHref"
            target="_blank"
            rel="noopener noreferrer"
            class="text-blue-600 hover:underline"
          >
            Website
          </a>
        </div>
        <div v-if="safeIgHref">
          📸
          <a
            :href="safeIgHref"
            target="_blank"
            rel="noopener noreferrer"
            class="text-blue-600 hover:underline"
          >
            @{{ location.instagramHandle }}
          </a>
        </div>
      </div>

      <div class="flex items-center gap-2">
        <a
          v-if="telHref"
          :href="telHref"
          data-testid="map-panel-call"
          class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-blue-600 bg-white px-4 py-2 text-sm font-medium text-blue-700 transition-colors hover:bg-blue-50"
        >
          📞 Call
        </a>
        <a
          v-if="safeIgHref"
          :href="safeIgHref"
          target="_blank"
          rel="noopener noreferrer"
          data-testid="panel-cta-instagram"
          class="inline-flex items-center justify-center rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
        >
          Instagram
        </a>
        <a
          v-else-if="safeWebsiteHref"
          :href="safeWebsiteHref"
          target="_blank"
          rel="noopener noreferrer"
          data-testid="panel-cta-website"
          class="inline-flex items-center justify-center rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
        >
          Website
        </a>
        <NuxtLink
          :to="`/locations/${location.id}`"
          class="inline-flex flex-1 items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
        >
          Details
        </NuxtLink>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { BoardingSetupType, LocationType, type FreshnessSummary, type Location } from '~/types'
import { LOCATION_TYPE_LABELS, LOCATION_TYPE_ICONS, LOCATION_TYPE_COLORS } from '~/utils/constants'
import { formatPhoneNumber, formatRating } from '~/utils/formatters'
import { parseAmenities } from '~/utils/helpers'
import { locationFeatureLabels } from '~/utils/location-features'
import {
  boardingFactPills,
  formatBoardingSetupBadge,
  safeExternalUrl,
  safeInstagramUrl,
} from '#shared/utils/boarding'
import Rating from '~/components/ui/Rating.vue'
import PlaceFreshnessBar from '~/components/location/PlaceFreshnessBar.vue'

interface Props {
  location: Location
  isSignedIn?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  isSignedIn: false,
})
const emit = defineEmits<{
  close: []
  freshnessUpdated: [freshness: FreshnessSummary]
}>()

const root = ref<HTMLElement>()
const heading = ref<HTMLElement>()
const headingId = computed(() => `map-location-panel-title-${props.location.id}`)
const photo = computed(() => props.location.photos?.[0])
const reviewCount = computed(
  () => props.location._count?.reviews ?? props.location.reviews?.length ?? 0
)
const favoriteCount = computed(() => props.location._count?.favorites ?? 0)
const telHref = computed(() => sanitizeTelHref(props.location.phone))

const isBoarding = computed(() => props.location.type === LocationType.DAYCARE_BOARDING)
const isHomeBoarding = computed(
  () => isBoarding.value && props.location.boardingSetupType === BoardingSetupType.HOME_BOARDING
)
const boardingSetupBadge = computed(() =>
  isBoarding.value ? formatBoardingSetupBadge(props.location.boardingSetupType) : null
)
const boardingPills = computed(() => boardingFactPills(props.location))
const safeWebsiteHref = computed(() => safeExternalUrl(props.location.website))
const safeIgHref = computed(() => safeInstagramUrl(props.location.instagramHandle))
const walkingChips = computed(() => walkingStretchChips(props.location))

const features = computed(() => [
  ...locationFeatureLabels(props.location).map(({ key, label, detail }) =>
    key === 'breedRestrictions' ? `${label}: ${detail}` : label
  ),
  ...parseAmenities(props.location.amenities),
])

function focusHeading() {
  void nextTick(() => heading.value?.focus({ preventScroll: true }))
}

// Element that had focus before the panel took it; restored on close
let opener: HTMLElement | null = null

onMounted(() => {
  opener = document.activeElement as HTMLElement | null
  focusHeading()
})
onBeforeUnmount(() => {
  // Only when focus is still inside; closing from outside must not steal it back
  if (opener?.isConnected && root.value?.contains(document.activeElement)) opener.focus()
})
watch(() => props.location.id, focusHeading)
</script>
