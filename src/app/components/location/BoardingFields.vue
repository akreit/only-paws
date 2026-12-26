<template>
  <div class="space-y-4" data-testid="boarding-fields">
    <div>
      <label for="boardingSetupType" class="mb-1 block text-sm font-medium text-gray-700">
        Setup type
      </label>
      <select
        id="boardingSetupType"
        :value="setupType ?? ''"
        class="block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
        @change="onSetupChange"
      >
        <option value="">Unknown / not specified</option>
        <option value="FACILITY">Facility</option>
        <option value="HOME_BOARDING">Home boarding</option>
      </select>
    </div>

    <div
      v-if="setupType === 'HOME_BOARDING'"
      role="note"
      data-testid="home-boarding-privacy-reminder"
      class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
    >
      Home boarding listings display an approximate neighborhood area only. Share only publicly
      advertised contact info (public website, Instagram, or business phone) — never post private
      personal phone numbers or home street addresses.
    </div>

    <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <div>
        <label for="boardingServiceType" class="mb-1 block text-sm font-medium text-gray-700">
          Service offered
        </label>
        <select
          id="boardingServiceType"
          :value="serviceType ?? ''"
          class="block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          @change="onServiceChange"
        >
          <option value="">Unknown</option>
          <option value="DAYCARE_ONLY">Daycare only</option>
          <option value="OVERNIGHT_BOARDING">Overnight boarding</option>
          <option value="BOTH">Both</option>
        </select>
      </div>

      <div>
        <label for="boardingCageFree" class="mb-1 block text-sm font-medium text-gray-700">
          Cage-free / free-roam
        </label>
        <select
          id="boardingCageFree"
          :value="boolToSelect(cageFree)"
          class="block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          @change="onBoolChange('update:cageFree', $event)"
        >
          <option value="">Unknown</option>
          <option value="true">Yes</option>
          <option value="false">No</option>
        </select>
      </div>

      <div>
        <label for="boardingOvernightStaff" class="mb-1 block text-sm font-medium text-gray-700">
          Overnight staff on site
        </label>
        <select
          id="boardingOvernightStaff"
          :value="boolToSelect(overnightStaff)"
          class="block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          @change="onBoolChange('update:overnightStaff', $event)"
        >
          <option value="">Unknown</option>
          <option value="true">Yes</option>
          <option value="false">No</option>
        </select>
      </div>
    </div>

    <div>
      <label for="boardingInstagramHandle" class="mb-1 block text-sm font-medium text-gray-700">
        Public Instagram (Optional)
      </label>
      <input
        id="boardingInstagramHandle"
        type="text"
        :value="instagramHandle"
        placeholder="@pawsboarding or https://instagram.com/pawsboarding"
        class="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm placeholder-gray-400 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
        @input="emit('update:instagramHandle', ($event.target as HTMLInputElement).value)"
      />
      <p v-if="instagramError" class="mt-1 text-xs text-red-600">{{ instagramError }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { BoardingServiceType, BoardingSetupType } from '~/types'

interface Props {
  setupType: BoardingSetupType | null
  serviceType: BoardingServiceType | null
  cageFree: boolean | null
  overnightStaff: boolean | null
  instagramHandle: string
  instagramError?: string
}

defineProps<Props>()

const emit = defineEmits<{
  'update:setupType': [value: BoardingSetupType | null]
  'update:serviceType': [value: BoardingServiceType | null]
  'update:cageFree': [value: boolean | null]
  'update:overnightStaff': [value: boolean | null]
  'update:instagramHandle': [value: string]
}>()

function boolToSelect(value: boolean | null): string {
  if (value === true) return 'true'
  if (value === false) return 'false'
  return ''
}

function onSetupChange(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  emit('update:setupType', value ? (value as BoardingSetupType) : null)
}

function onServiceChange(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  emit('update:serviceType', value ? (value as BoardingServiceType) : null)
}

function onBoolChange(eventName: 'update:cageFree' | 'update:overnightStaff', event: Event) {
  const value = (event.target as HTMLSelectElement).value
  const parsed = value === 'true' ? true : value === 'false' ? false : null
  if (eventName === 'update:cageFree') {
    emit('update:cageFree', parsed)
  } else {
    emit('update:overnightStaff', parsed)
  }
}
</script>
