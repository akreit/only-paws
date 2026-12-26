<template>
  <Modal :model-value="modelValue" title="Edit place" size="lg" @update:model-value="close">
    <form id="edit-location-form" class="space-y-6" @submit.prevent="handleSubmit">
      <Select v-model="form.type" label="Type" :options="typeOptions" required />

      <div v-if="isBoarding" class="border-t pt-6">
        <h3 class="mb-4 text-lg font-semibold text-gray-900">🏡 Daycare &amp; Boarding Details</h3>
        <BoardingFields
          v-model:setup-type="form.boardingSetupType"
          v-model:service-type="form.boardingServiceType"
          v-model:cage-free="form.boardingCageFree"
          v-model:overnight-staff="form.boardingOvernightStaff"
          v-model:instagram-handle="form.instagramHandle"
          :instagram-error="instagramError"
        />
      </div>

      <div v-if="form.type === LocationType.WALKING_STRETCH" class="border-t pt-6">
        <h3 class="mb-4 text-lg font-semibold text-gray-900">🐾 Walking Stretch Details</h3>
        <WalkingStretchFields
          v-model:sidewalk-low-traffic="form.sidewalkLowTraffic"
          v-model:shaded-well-lit="form.shadedWellLit"
          v-model:best-time-of-day="form.bestTimeOfDay"
        />
      </div>

      <div class="border-t pt-6">
        <h3 class="mb-4 text-lg font-semibold text-gray-900">🐕 Dog-Friendly Features</h3>
        <DogFeaturesFields
          v-model:leash-required="form.leashRequired"
          v-model:off-leash-area="form.offLeashArea"
          v-model:breed-restrictions="form.breedRestrictions"
          v-model:amenities="form.amenities"
          v-model:covered-seating="form.coveredSeating"
          v-model:large-dogs-welcome="form.largeDogsWelcome"
          v-model:has-time-restrictions="form.hasTimeRestrictions"
          v-model:time-restrictions-note="form.timeRestrictionsNote"
        />
      </div>
    </form>

    <template #footer>
      <Button type="button" variant="outline" @click="close">Cancel</Button>
      <Button type="submit" form="edit-location-form" variant="primary" :loading="saving">
        Save
      </Button>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import {
  LocationType,
  type BestTimeOfDay,
  type BoardingServiceType,
  type BoardingSetupType,
  type Location,
  type UpdateLocationInput,
} from '~/types'
import BoardingFields from '~/components/location/BoardingFields.vue'
import { parseLocationInstagram } from '#shared/utils/boarding'
import WalkingStretchFields from '~/components/location/WalkingStretchFields.vue'

interface Props {
  modelValue: boolean
  location: Location
}

const props = defineProps<Props>()
const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()

const { updateLocation } = useLocations()

const saving = ref(false)
const instagramError = ref('')
const form = ref(createFormState())

const isBoarding = computed(() => form.value.type === LocationType.DAYCARE_BOARDING)

const typeOptions = computed(() =>
  Object.entries(LOCATION_TYPE_LABELS).map(([value, label]) => ({ value, label }))
)

// Start from the stored values every time the dialog opens, so cancelling discards edits
watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      form.value = createFormState()
      instagramError.value = ''
    }
  }
)

function createFormState() {
  return {
    type: props.location.type as LocationType,
    leashRequired: props.location.leashRequired ?? false,
    offLeashArea: props.location.offLeashArea ?? false,
    breedRestrictions: props.location.breedRestrictions ?? '',
    amenities: parseAmenities(props.location.amenities),
    instagramHandle: props.location.instagramHandle ?? '',
    boardingSetupType: (props.location.boardingSetupType ?? null) as BoardingSetupType | null,
    boardingServiceType: (props.location.boardingServiceType ?? null) as BoardingServiceType | null,
    boardingCageFree: props.location.boardingCageFree ?? null,
    boardingOvernightStaff: props.location.boardingOvernightStaff ?? null,
    sidewalkLowTraffic: props.location.sidewalkLowTraffic ?? null,
    shadedWellLit: props.location.shadedWellLit ?? null,
    bestTimeOfDay: (props.location.bestTimeOfDay ?? null) as BestTimeOfDay | null,
    coveredSeating: props.location.coveredSeating ?? null,
    largeDogsWelcome: props.location.largeDogsWelcome ?? null,
    hasTimeRestrictions: props.location.hasTimeRestrictions ?? null,
    timeRestrictionsNote: props.location.timeRestrictionsNote ?? '',
  }
}

function close() {
  emit('update:modelValue', false)
}

// Only send what changed, so untouched "unknown" (null) features are not overwritten with false
function buildChanges(): UpdateLocationInput | null {
  instagramError.value = ''
  const initial = createFormState()
  const changes: UpdateLocationInput = {}

  if (form.value.type !== initial.type) changes.type = form.value.type
  if (form.value.leashRequired !== initial.leashRequired) {
    changes.leashRequired = form.value.leashRequired
  }
  if (form.value.offLeashArea !== initial.offLeashArea) {
    changes.offLeashArea = form.value.offLeashArea
  }
  if (form.value.breedRestrictions.trim() !== initial.breedRestrictions.trim()) {
    changes.breedRestrictions = form.value.breedRestrictions.trim() || null
  }
  if (
    JSON.stringify([...form.value.amenities].sort()) !==
    JSON.stringify([...initial.amenities].sort())
  ) {
    changes.amenities = form.value.amenities
  }
  if (form.value.coveredSeating !== initial.coveredSeating) {
    changes.coveredSeating = form.value.coveredSeating
  }
  if (form.value.largeDogsWelcome !== initial.largeDogsWelcome) {
    changes.largeDogsWelcome = form.value.largeDogsWelcome
  }
  if (form.value.hasTimeRestrictions !== initial.hasTimeRestrictions) {
    changes.hasTimeRestrictions = form.value.hasTimeRestrictions
  }
  const normalizedNote =
    form.value.hasTimeRestrictions === true ? form.value.timeRestrictionsNote.trim() : ''
  const initialNote =
    initial.hasTimeRestrictions === true ? initial.timeRestrictionsNote.trim() : ''
  if (normalizedNote !== initialNote) {
    changes.timeRestrictionsNote = normalizedNote || null
  }

  if (form.value.type === LocationType.DAYCARE_BOARDING) {
    if (form.value.boardingSetupType !== initial.boardingSetupType) {
      changes.boardingSetupType = form.value.boardingSetupType
    }
    if (form.value.boardingServiceType !== initial.boardingServiceType) {
      changes.boardingServiceType = form.value.boardingServiceType
    }
    if (form.value.boardingCageFree !== initial.boardingCageFree) {
      changes.boardingCageFree = form.value.boardingCageFree
    }
    if (form.value.boardingOvernightStaff !== initial.boardingOvernightStaff) {
      changes.boardingOvernightStaff = form.value.boardingOvernightStaff
    }
    if (form.value.instagramHandle.trim() !== initial.instagramHandle.trim()) {
      const parsed = parseLocationInstagram(form.value.instagramHandle)
      if (!parsed.ok) {
        instagramError.value = 'Enter a valid Instagram handle or instagram.com URL'
        return null
      }
      changes.instagramHandle = parsed.value
    }
  }

  if (form.value.type === LocationType.WALKING_STRETCH) {
    if (form.value.sidewalkLowTraffic !== initial.sidewalkLowTraffic) {
      changes.sidewalkLowTraffic = form.value.sidewalkLowTraffic
    }
    if (form.value.shadedWellLit !== initial.shadedWellLit) {
      changes.shadedWellLit = form.value.shadedWellLit
    }
    if (form.value.bestTimeOfDay !== initial.bestTimeOfDay) {
      changes.bestTimeOfDay = form.value.bestTimeOfDay
    }
  }

  return changes
}

async function handleSubmit() {
  const changes = buildChanges()
  if (!changes) return

  if (Object.keys(changes).length === 0) {
    close()
    return
  }

  saving.value = true
  try {
    await updateLocation(props.location.id, changes)
    close()
  } catch (error) {
    console.error('Failed to update location:', error)
  } finally {
    saving.value = false
  }
}
</script>
