<template>
  <div v-if="hasContent" class="space-y-2.5" data-testid="place-freshness-bar">
    <!-- Plain freshness signal -->
    <div
      v-if="hasFreshnessSignal"
      class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs"
      data-testid="freshness-strip"
    >
      <span v-if="freshness.lastConfirmedAt" class="font-medium text-emerald-700">
        ✓ Last confirmed {{ formatRelative(freshness.lastConfirmedAt) }}
      </span>
      <span
        v-if="freshness.lastConfirmedAt && freshness.recentTurnedAwayCount > 0"
        aria-hidden="true"
        class="text-gray-300"
      >
        ·
      </span>
      <span v-if="freshness.recentTurnedAwayCount > 0" class="font-medium text-amber-800">
        ⚠ {{ freshness.recentTurnedAwayCount }} turned away
        <template v-if="freshness.latestTurnedAwayAt">
          {{ formatRelative(freshness.latestTurnedAwayAt) }}
        </template>
        <template v-if="freshness.latestTurnedAwayReason">
          · {{ reasonLabels[freshness.latestTurnedAwayReason] }}
        </template>
      </span>
    </div>

    <!-- Three universal dealbreaker chips (only shown when set) -->
    <ul
      v-if="dealbreakerChips.length > 0"
      aria-label="Dog-access details"
      class="flex flex-wrap gap-1.5"
      data-testid="dealbreaker-chips"
    >
      <li
        v-for="chip in dealbreakerChips"
        :key="chip.key"
        class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium"
        :class="
          chip.tone === 'positive'
            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
            : 'border-amber-200 bg-amber-50 text-amber-900'
        "
      >
        {{ chip.label }}
      </li>
    </ul>

    <!-- Two-second freshness check-in controls (signed-in users only) -->
    <div v-if="isSignedIn" class="space-y-2" data-testid="freshness-actions">
      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          :disabled="submitting"
          :aria-pressed="freshness.userCheckIn?.status === 'CONFIRMED'"
          data-testid="checkin-confirmed"
          class="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50"
          :class="
            freshness.userCheckIn?.status === 'CONFIRMED'
              ? 'border-emerald-600 bg-emerald-600 text-white'
              : 'border-gray-300 bg-white text-gray-700 hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-800'
          "
          @click="submitConfirmed"
        >
          ✓ Still dog-friendly
        </button>

        <button
          type="button"
          :disabled="submitting"
          :aria-expanded="showReasons"
          :aria-pressed="freshness.userCheckIn?.status === 'TURNED_AWAY'"
          data-testid="checkin-turned-away"
          class="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50"
          :class="
            freshness.userCheckIn?.status === 'TURNED_AWAY' || showReasons
              ? 'border-amber-600 bg-amber-600 text-white'
              : 'border-gray-300 bg-white text-gray-700 hover:border-amber-400 hover:bg-amber-50 hover:text-amber-900'
          "
          @click="toggleReasons"
        >
          ✕ Turned away
        </button>

        <button
          v-if="freshness.userCheckIn"
          type="button"
          :disabled="submitting"
          data-testid="checkin-undo"
          class="rounded-lg px-2 py-1 text-xs font-medium text-gray-500 underline-offset-2 transition-colors hover:text-gray-800 hover:underline disabled:opacity-50"
          @click="undoCheckIn"
        >
          Undo
        </button>
      </div>

      <!-- Inline reason picker before saving a turned-away report -->
      <div
        v-if="showReasons"
        class="rounded-lg border border-amber-200 bg-amber-50/70 p-2.5"
        data-testid="turned-away-reasons"
      >
        <p class="mb-2 text-xs font-medium text-amber-900">Why were you turned away?</p>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="reason in reasons"
            :key="reason"
            type="button"
            :disabled="submitting"
            :data-testid="`reason-${reason}`"
            class="rounded-full border border-amber-300 bg-white px-2.5 py-1 text-xs font-medium text-amber-900 transition-colors hover:bg-amber-100 disabled:opacity-50"
            @click="submitTurnedAway(reason)"
          >
            {{ reasonLabels[reason] }}
          </button>
        </div>
      </div>

      <p v-if="errorMessage" role="alert" class="text-xs text-red-600">
        {{ errorMessage }}
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { FreshnessSummary, Location, TurnedAwayReasonValue } from '~/types'

interface Props {
  location: Location
  isSignedIn?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  isSignedIn: false,
})

const emit = defineEmits<{
  updated: [freshness: FreshnessSummary]
}>()

const reasons = TURNED_AWAY_REASONS
const reasonLabels = TURNED_AWAY_REASON_LABELS
const formatRelative = formatFreshnessRelativeTime

const EMPTY_FRESHNESS: FreshnessSummary = {
  lastConfirmedAt: null,
  confirmedCount: 0,
  recentTurnedAwayCount: 0,
  latestTurnedAwayAt: null,
  latestTurnedAwayReason: null,
  userCheckIn: null,
}

const localFreshness = ref<FreshnessSummary>(props.location.freshness ?? EMPTY_FRESHNESS)
const showReasons = ref(false)
const submitting = ref(false)
const errorMessage = ref<string | null>(null)

watch(
  () => [props.location.id, props.location.freshness] as const,
  ([, nextFreshness], [prevId]) => {
    localFreshness.value = nextFreshness ?? EMPTY_FRESHNESS
    if (props.location.id !== prevId) {
      showReasons.value = false
      errorMessage.value = null
    }
  }
)

const freshness = computed(() => localFreshness.value)
const dealbreakerChips = computed(() => locationDealbreakerChips(props.location))
const hasFreshnessSignal = computed(
  () => Boolean(freshness.value.lastConfirmedAt) || freshness.value.recentTurnedAwayCount > 0
)
const hasContent = computed(
  () => hasFreshnessSignal.value || dealbreakerChips.value.length > 0 || props.isSignedIn
)

function toggleReasons() {
  showReasons.value = !showReasons.value
  errorMessage.value = null
}

async function submitConfirmed() {
  submitting.value = true
  errorMessage.value = null
  showReasons.value = false
  try {
    const response = await $fetch<{ freshness: FreshnessSummary }>(
      `/api/locations/${props.location.id}/check-in`,
      {
        method: 'POST',
        body: { status: 'CONFIRMED' },
      }
    )
    localFreshness.value = response.freshness
    emit('updated', response.freshness)
  } catch {
    errorMessage.value = 'Could not save check-in. Please try again.'
  } finally {
    submitting.value = false
  }
}

async function submitTurnedAway(reason: TurnedAwayReasonValue) {
  submitting.value = true
  errorMessage.value = null
  try {
    const response = await $fetch<{ freshness: FreshnessSummary }>(
      `/api/locations/${props.location.id}/check-in`,
      {
        method: 'POST',
        body: { status: 'TURNED_AWAY', reason },
      }
    )
    localFreshness.value = response.freshness
    showReasons.value = false
    emit('updated', response.freshness)
  } catch {
    errorMessage.value = 'Could not save report. Please try again.'
  } finally {
    submitting.value = false
  }
}

async function undoCheckIn() {
  submitting.value = true
  errorMessage.value = null
  showReasons.value = false
  try {
    const response = await $fetch<{ freshness: FreshnessSummary }>(
      `/api/locations/${props.location.id}/check-in`,
      {
        method: 'DELETE',
      }
    )
    localFreshness.value = response.freshness
    emit('updated', response.freshness)
  } catch {
    errorMessage.value = 'Could not undo check-in. Please try again.'
  } finally {
    submitting.value = false
  }
}
</script>
