<template>
  <Modal
    :model-value="modelValue"
    title="Add a walking stretch"
    size="md"
    @update:model-value="close"
  >
    <form
      id="walking-stretch-form"
      class="space-y-4"
      data-testid="walking-stretch-form"
      @submit.prevent="handleSubmit"
    >
      <p class="text-xs text-gray-500">
        Starting pin: {{ position.lat.toFixed(5) }}, {{ position.lng.toFixed(5) }}
      </p>

      <Input
        v-model="name"
        label="Name"
        placeholder="e.g. Quiet shaded loop"
        :maxlength="MAX_LOCATION_NAME_LENGTH"
        :error="errors.name"
        required
      />

      <div>
        <Input
          v-model="address"
          label="Approximate street or area"
          placeholder="e.g. Elm Street & River Path"
          :maxlength="MAX_LOCATION_ADDRESS_LENGTH"
          :error="errors.address"
          required
          @update:model-value="addressEdited = true"
        />
        <p v-if="resolvingAddress" class="mt-1 text-xs text-gray-500">
          Looking up nearby street or area...
        </p>
      </div>

      <WalkingStretchFields
        v-model:sidewalk-low-traffic="sidewalkLowTraffic"
        v-model:shaded-well-lit="shadedWellLit"
        v-model:best-time-of-day="bestTimeOfDay"
      />

      <div>
        <label for="walking-stretch-note" class="mb-1 block text-sm font-medium text-gray-700">
          What to expect
        </label>
        <textarea
          id="walking-stretch-note"
          v-model="description"
          rows="3"
          :maxlength="MAX_LOCATION_DESCRIPTION_LENGTH"
          placeholder="Calm residential stretch, shade in the morning, benches halfway..."
          class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <p v-if="submitError" class="text-sm text-red-600" role="alert">
        {{ submitError }}
      </p>
    </form>

    <template #footer>
      <Button type="button" variant="outline" @click="close">Cancel</Button>
      <Button
        type="submit"
        form="walking-stretch-form"
        variant="primary"
        :loading="saving"
        :disabled="!canSubmit"
      >
        Save walking stretch
      </Button>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { LocationType, type BestTimeOfDay, type Location } from '~/types'
import Modal from '~/components/ui/Modal.vue'
import Input from '~/components/ui/Input.vue'
import Button from '~/components/ui/Button.vue'
import WalkingStretchFields from '~/components/location/WalkingStretchFields.vue'

interface Props {
  modelValue: boolean
  position: { lat: number; lng: number }
}

const props = defineProps<Props>()
const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  submitted: [location: Location]
}>()

const { createLocation } = useLocations()
const { reverseGeocode } = useMap()

const name = ref('')
const address = ref('')
const addressEdited = ref(false)
const resolvingAddress = ref(false)
const description = ref('')
const sidewalkLowTraffic = ref<boolean | null>(null)
const shadedWellLit = ref<boolean | null>(null)
const bestTimeOfDay = ref<BestTimeOfDay | null>(null)
const errors = ref<Record<string, string>>({})
const submitError = ref<string | null>(null)
const saving = ref(false)

let geocodeRequestId = 0

const canSubmit = computed(() => name.value.trim().length > 0 && address.value.trim().length > 0)

watch(
  () => [props.modelValue, props.position.lat, props.position.lng] as const,
  ([open]) => {
    if (open) {
      resetForm()
      void fillApproximateAddress(props.position.lat, props.position.lng)
    }
  },
  { immediate: true }
)

function resetForm() {
  name.value = ''
  address.value = ''
  addressEdited.value = false
  description.value = ''
  sidewalkLowTraffic.value = null
  shadedWellLit.value = null
  bestTimeOfDay.value = null
  errors.value = {}
  submitError.value = null
}

async function fillApproximateAddress(lat: number, lng: number) {
  const requestId = ++geocodeRequestId
  resolvingAddress.value = true
  try {
    const resolved = await reverseGeocode(lat, lng)
    if (requestId !== geocodeRequestId || addressEdited.value) return
    address.value = resolved?.trim() || formatCoordinatesLabel(lat, lng)
  } catch {
    if (requestId !== geocodeRequestId || addressEdited.value) return
    address.value = formatCoordinatesLabel(lat, lng)
  } finally {
    if (requestId === geocodeRequestId) {
      resolvingAddress.value = false
    }
  }
}

function close() {
  emit('update:modelValue', false)
}

async function handleSubmit() {
  errors.value = {}
  submitError.value = null

  const trimmedName = name.value.trim()
  const trimmedAddress = address.value.trim()
  const trimmedDescription = description.value.trim()

  if (!trimmedName) {
    errors.value.name = 'Name is required'
  }
  if (!trimmedAddress) {
    errors.value.address = 'Approximate street or area is required'
  }
  if (Object.keys(errors.value).length > 0) return

  saving.value = true
  try {
    const created = await createLocation({
      name: trimmedName,
      type: LocationType.WALKING_STRETCH,
      address: trimmedAddress,
      latitude: props.position.lat,
      longitude: props.position.lng,
      description: trimmedDescription || undefined,
      sidewalkLowTraffic: sidewalkLowTraffic.value,
      shadedWellLit: shadedWellLit.value,
      bestTimeOfDay: bestTimeOfDay.value,
    })
    emit('submitted', created)
    close()
  } catch (err) {
    submitError.value =
      err instanceof Error ? err.message : 'Failed to save walking stretch. Please try again.'
  } finally {
    saving.value = false
  }
}
</script>
