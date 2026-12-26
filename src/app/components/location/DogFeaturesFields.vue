<template>
  <div class="space-y-4">
    <!-- Three universal dog-access dealbreakers -->
    <div
      class="grid grid-cols-1 gap-4 rounded-lg border border-gray-200 bg-gray-50 p-4 sm:grid-cols-3"
    >
      <div>
        <label for="coveredSeating" class="mb-1 block text-sm font-medium text-gray-700">
          Indoor / covered seating for dogs
        </label>
        <select
          id="coveredSeating"
          :value="boolToTriState(coveredSeating)"
          class="block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          @change="coveredSeating = triStateToBool(($event.target as HTMLSelectElement).value)"
        >
          <option value="unknown">Unknown</option>
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </select>
      </div>

      <div>
        <label for="largeDogsWelcome" class="mb-1 block text-sm font-medium text-gray-700">
          Large dogs welcome
        </label>
        <select
          id="largeDogsWelcome"
          :value="boolToTriState(largeDogsWelcome)"
          class="block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          @change="largeDogsWelcome = triStateToBool(($event.target as HTMLSelectElement).value)"
        >
          <option value="unknown">Unknown</option>
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </select>
      </div>

      <div>
        <label for="hasTimeRestrictions" class="mb-1 block text-sm font-medium text-gray-700">
          Time / day restrictions
        </label>
        <select
          id="hasTimeRestrictions"
          :value="boolToTriState(hasTimeRestrictions)"
          class="block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          @change="handleTimeRestrictionsChange(($event.target as HTMLSelectElement).value)"
        >
          <option value="unknown">Unknown</option>
          <option value="no">None</option>
          <option value="yes">Restricted</option>
        </select>
      </div>

      <div v-if="hasTimeRestrictions === true" class="sm:col-span-3">
        <Input
          v-model="timeRestrictionsNote"
          label="Time / day restriction note (optional)"
          placeholder="e.g., Weekdays only, or patio before 6pm"
          :maxlength="maxNoteLength"
        />
      </div>
    </div>

    <!-- Leash Required -->
    <div class="flex items-center gap-2">
      <input
        id="leashRequired"
        v-model="leashRequired"
        type="checkbox"
        class="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
      />
      <label for="leashRequired" class="text-sm font-medium text-gray-700"> Leash Required </label>
    </div>

    <!-- Off-Leash Area -->
    <div class="flex items-center gap-2">
      <input
        id="offLeashArea"
        v-model="offLeashArea"
        type="checkbox"
        class="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
      />
      <label for="offLeashArea" class="text-sm font-medium text-gray-700">
        Has Off-Leash Area
      </label>
    </div>

    <!-- Breed Restrictions -->
    <Input
      v-model="breedRestrictions"
      label="Breed Restrictions (if any)"
      placeholder="e.g., No aggressive breeds"
    />

    <!-- Amenities -->
    <div>
      <label class="mb-2 block text-sm font-medium text-gray-700">
        Amenities (Select all that apply)
      </label>
      <div class="grid grid-cols-2 gap-2">
        <div v-for="amenity in amenityOptions" :key="amenity" class="flex items-center gap-2">
          <input
            :id="`amenity-${amenity}`"
            v-model="amenities"
            :value="amenity"
            type="checkbox"
            class="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
          />
          <label :for="`amenity-${amenity}`" class="text-sm text-gray-700">
            {{ amenity }}
          </label>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import Input from '~/components/ui/Input.vue'

const amenityOptions = AMENITIES_OPTIONS
const maxNoteLength = MAX_TIME_RESTRICTIONS_NOTE_LENGTH

const leashRequired = defineModel<boolean>('leashRequired', { default: false })
const offLeashArea = defineModel<boolean>('offLeashArea', { default: false })
const breedRestrictions = defineModel<string>('breedRestrictions', { default: '' })
const amenities = defineModel<string[]>('amenities', { default: () => [] })
const coveredSeating = defineModel<boolean | null>('coveredSeating', { default: null })
const largeDogsWelcome = defineModel<boolean | null>('largeDogsWelcome', { default: null })
const hasTimeRestrictions = defineModel<boolean | null>('hasTimeRestrictions', { default: null })
const timeRestrictionsNote = defineModel<string>('timeRestrictionsNote', { default: '' })

function boolToTriState(value: boolean | null | undefined): 'yes' | 'no' | 'unknown' {
  if (value === true) return 'yes'
  if (value === false) return 'no'
  return 'unknown'
}

function triStateToBool(value: string): boolean | null {
  if (value === 'yes') return true
  if (value === 'no') return false
  return null
}

function handleTimeRestrictionsChange(value: string) {
  const next = triStateToBool(value)
  hasTimeRestrictions.value = next
  if (next !== true) {
    timeRestrictionsNote.value = ''
  }
}
</script>
