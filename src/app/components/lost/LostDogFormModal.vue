<template>
  <Modal
    :model-value="modelValue"
    :title="post ? `Edit alert for ${post.dogName}` : 'Report lost dog'"
    size="lg"
    @update:model-value="close"
  >
    <form
      id="lost-dog-form"
      class="space-y-5"
      data-testid="lost-dog-form"
      novalidate
      @submit.prevent="handleSubmit"
    >
      <Input
        id="lost-dog-name"
        v-model="dogName"
        label="Dog's name"
        placeholder="e.g. Biscuit"
        :error="errors.dogName"
        required
      />

      <!-- Photos -->
      <div>
        <p class="mb-1 block text-sm font-medium text-gray-700">
          Photos <span class="font-normal text-gray-500">(1–{{ MAX_LOST_DOG_PHOTOS }})</span>
        </p>
        <div class="flex flex-wrap gap-3">
          <div
            v-for="(url, index) in photoUrls"
            :key="url"
            class="relative h-24 w-24 overflow-hidden rounded-lg bg-gray-100"
          >
            <img :src="url" :alt="`Photo ${index + 1}`" class="h-full w-full object-cover" />
            <button
              type="button"
              class="absolute right-1 top-1 rounded-full bg-black/60 px-1.5 text-xs text-white"
              :aria-label="`Remove photo ${index + 1}`"
              @click="removePhoto(index)"
            >
              ✕
            </button>
          </div>
          <label
            v-if="photoUrls.length < MAX_LOST_DOG_PHOTOS"
            class="flex h-24 w-24 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 text-xs text-gray-500 hover:border-gray-400"
          >
            <LoadingSpinner v-if="uploading" size="sm" />
            <template v-else>
              <span class="text-2xl">+</span>
              <span>Add photo</span>
            </template>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              class="hidden"
              data-testid="lost-dog-photo-input"
              :disabled="uploading"
              @change="handlePhotos"
            />
          </label>
        </div>
        <p v-if="errors.photoUrls" class="mt-1 text-sm text-red-600">{{ errors.photoUrls }}</p>
      </div>

      <!-- Last-seen pin -->
      <div>
        <p class="mb-1 block text-sm font-medium text-gray-700">Last-seen spot</p>
        <p class="mb-2 text-xs text-gray-600" data-testid="lost-dog-pin-help">
          Drop the pin where your dog was last seen, not at your home address. Only the pin and its
          neighborhood name are shared; drag the pin or tap the map to move it.
        </p>
        <div ref="pinMapEl" class="h-56 w-full rounded-lg bg-gray-100" />
        <p class="mt-1 text-xs text-gray-500" data-testid="lost-dog-area">
          <template v-if="resolvingArea">Looking up the area…</template>
          <template v-else-if="position">
            Near {{ areaLabel || 'the pinned area' }} ({{ position.lat.toFixed(4) }},
            {{ position.lng.toFixed(4) }})
          </template>
          <template v-else>Finding your location…</template>
        </p>
        <p v-if="errors.position" class="mt-1 text-sm text-red-600">{{ errors.position }}</p>
      </div>

      <div>
        <label for="lost-dog-last-seen" class="mb-1 block text-sm font-medium text-gray-700">
          Last seen at
        </label>
        <input
          id="lost-dog-last-seen"
          v-model="lastSeenLocal"
          type="datetime-local"
          class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <p v-if="errors.lastSeenAt" class="mt-1 text-sm text-red-600">{{ errors.lastSeenAt }}</p>
      </div>

      <div>
        <label for="lost-dog-description" class="mb-1 block text-sm font-medium text-gray-700">
          Short description <span class="font-normal text-gray-500">(optional)</span>
        </label>
        <textarea
          id="lost-dog-description"
          v-model="description"
          rows="3"
          :maxlength="MAX_LOST_DOG_DESCRIPTION_LENGTH"
          placeholder="Red collar, friendly but scared. Please don't chase."
          class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <p class="mt-1 text-xs text-gray-500">
          {{ descriptionCount }}/{{ MAX_LOST_DOG_DESCRIPTION_LENGTH }}
        </p>
        <p v-if="errors.description" class="mt-1 text-sm text-red-600">{{ errors.description }}</p>
      </div>

      <div class="space-y-2">
        <Input
          id="lost-dog-phone"
          v-model="contactPhone"
          type="tel"
          label="Contact phone (with country code)"
          placeholder="+1 555 123 4567"
          hint="Start with + and your country code, e.g. +1, +44, +91."
          :error="errors.contactPhone"
          required
        />
        <label class="flex items-center gap-2 text-sm text-gray-700">
          <input
            v-model="showPhone"
            type="checkbox"
            class="h-4 w-4 rounded border-gray-300"
            data-testid="lost-dog-show-phone"
          />
          Show my number on the public page
        </label>
        <label class="flex items-center gap-2 text-sm text-gray-700">
          <input
            v-model="offerWhatsApp"
            type="checkbox"
            class="h-4 w-4 rounded border-gray-300"
            :disabled="!showPhone"
            data-testid="lost-dog-whatsapp"
          />
          Also offer WhatsApp
        </label>
      </div>

      <p v-if="submitError" class="text-sm text-red-600" role="alert">{{ submitError }}</p>
    </form>

    <template #footer>
      <Button type="button" variant="outline" @click="close">Cancel</Button>
      <Button
        type="submit"
        form="lost-dog-form"
        variant="danger"
        :loading="saving"
        :disabled="uploading"
        data-testid="lost-dog-submit"
      >
        {{ post ? 'Save changes' : 'Publish alert' }}
      </Button>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import type { LostDogPostInput, OwnerLostDogPost } from '~/types'
import {
  MAX_LOST_DOG_DESCRIPTION_LENGTH,
  MAX_LOST_DOG_PHOTOS,
  normalizePhoneNumber,
  validateLostDogArea,
  validateLostDogDescription,
  validateLostDogLastSeenAt,
  validateLostDogName,
  validateLostDogPhotos,
} from '#shared/utils/lost-dogs'
import { DEFAULT_MAP_CENTER } from '~/utils/constants'
import { getLostDogMarkerIcon, toGoogleIcon } from '~/utils/map-markers'
import Modal from '~/components/ui/Modal.vue'
import Input from '~/components/ui/Input.vue'
import Button from '~/components/ui/Button.vue'
import LoadingSpinner from '~/components/ui/LoadingSpinner.vue'

interface Props {
  modelValue: boolean
  /** Edit mode when set (owner DTO, includes the phone number) */
  post?: OwnerLostDogPost | null
  /** Fallback pin when the device location is unavailable (e.g. the map center) */
  initialCenter?: { lat: number; lng: number } | null
}

const props = withDefaults(defineProps<Props>(), { post: null, initialCenter: null })
const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  saved: [post: OwnerLostDogPost]
}>()

const { saving, createPost, updatePost, uploadLostDogPhoto, reverseGeocodeArea } = useLostDogs()
const { loadGoogleMaps, createMarker } = useMap()
const mapStore = useMapStore()

const dogName = ref('')
const photoUrls = ref<string[]>([])
const uploading = ref(false)
const position = ref<{ lat: number; lng: number } | null>(null)
const areaLabel = ref('')
const resolvingArea = ref(false)
const lastSeenLocal = ref('')
const description = ref('')
const contactPhone = ref('')
const showPhone = ref(true)
const offerWhatsApp = ref(true)
const errors = ref<Record<string, string>>({})
const submitError = ref<string | null>(null)
const pinMapEl = ref<HTMLElement>()

let pinMap: google.maps.Map | null = null
let pinMarker: google.maps.Marker | null = null
let mapClickListener: google.maps.MapsEventListener | null = null
let areaRequestId = 0

const descriptionCount = computed(() => Array.from(description.value.trim()).length)

/** `datetime-local` value in the device's time zone */
function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** The derived label isn't editable, so replace one the server would reject. */
function safeAreaLabel(label: string | null | undefined, lat: number, lng: number): string {
  const value = label ?? ''
  if (validateLostDogArea(value, lat, lng).ok) return value
  const fallback = validateLostDogArea('', lat, lng)
  return fallback.ok ? fallback.value : ''
}

function resetForm() {
  const post = props.post
  dogName.value = post?.dogName ?? ''
  photoUrls.value = post ? [...post.photoUrls] : []
  position.value = post ? { lat: post.latitude, lng: post.longitude } : null
  areaLabel.value = post ? safeAreaLabel(post.areaLabel, post.latitude, post.longitude) : ''
  lastSeenLocal.value = toLocalInputValue(post ? new Date(post.lastSeenAt) : new Date())
  description.value = post?.description ?? ''
  contactPhone.value = post?.contactPhone ?? ''
  showPhone.value = post?.showPhone ?? true
  offerWhatsApp.value = post?.offerWhatsApp ?? true
  errors.value = {}
  submitError.value = null
}

function fallbackCenter() {
  return props.initialCenter ?? mapStore.center ?? DEFAULT_MAP_CENTER
}

function currentPosition(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return resolve(null)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 }
    )
  })
}

async function setPosition(next: { lat: number; lng: number }) {
  position.value = next
  pinMarker?.setPosition(next)
  const requestId = ++areaRequestId
  resolvingArea.value = true
  const label = await reverseGeocodeArea(next.lat, next.lng)
  if (requestId !== areaRequestId) return
  areaLabel.value = safeAreaLabel(label, next.lat, next.lng)
  resolvingArea.value = false
}

async function initPinMap() {
  await nextTick()
  if (!pinMapEl.value) return

  const start = position.value ?? fallbackCenter()
  try {
    await loadGoogleMaps()
    pinMap = new google.maps.Map(pinMapEl.value, {
      center: start,
      zoom: 16,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
      clickableIcons: false,
    })
    pinMarker = createMarker({
      map: pinMap,
      position: start,
      title: 'Last seen here',
      icon: toGoogleIcon(getLostDogMarkerIcon()),
      draggable: true,
      onDragEnd: (pos) => void setPosition(pos),
    })
    mapClickListener = pinMap.addListener('click', (event: google.maps.MapMouseEvent) => {
      if (event.latLng) void setPosition({ lat: event.latLng.lat(), lng: event.latLng.lng() })
    })
  } catch (error) {
    console.error('Failed to load the pin map:', error)
  }

  // New reports default to where the reporter is standing
  if (!props.post) {
    const here = await currentPosition()
    if (!props.modelValue) return
    const next = here ?? start
    pinMap?.setCenter(next)
    void setPosition(next)
  }
}

function teardownPinMap() {
  mapClickListener?.remove()
  mapClickListener = null
  pinMarker?.setMap(null)
  pinMarker = null
  pinMap = null
  areaRequestId++
  resolvingArea.value = false
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      resetForm()
      void initPinMap()
    } else {
      teardownPinMap()
    }
  },
  { immediate: true }
)

onBeforeUnmount(teardownPinMap)

async function handlePhotos(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? []).slice(0, MAX_LOST_DOG_PHOTOS - photoUrls.value.length)
  input.value = ''
  if (!files.length) return

  uploading.value = true
  try {
    for (const file of files) {
      photoUrls.value = [...photoUrls.value, await uploadLostDogPhoto(file)]
    }
    delete errors.value.photoUrls
  } catch {
    // useLostDogs already notified the user
  } finally {
    uploading.value = false
  }
}

function removePhoto(index: number) {
  photoUrls.value = photoUrls.value.filter((_, i) => i !== index)
}

function close() {
  emit('update:modelValue', false)
}

function validate(): LostDogPostInput | null {
  const next: Record<string, string> = {}
  const name = validateLostDogName(dogName.value)
  const photos = validateLostDogPhotos(photoUrls.value)
  const lastSeen = validateLostDogLastSeenAt(
    lastSeenLocal.value ? new Date(lastSeenLocal.value) : ''
  )
  const desc = validateLostDogDescription(description.value)
  const phone = normalizePhoneNumber(contactPhone.value)

  if (!name.ok) next.dogName = name.error
  if (!photos.ok) next.photoUrls = photos.error
  if (!lastSeen.ok) next.lastSeenAt = lastSeen.error
  if (!desc.ok) next.description = desc.error
  if (!phone.ok) next.contactPhone = phone.error
  if (!position.value) next.position = 'Drop a pin where your dog was last seen'

  errors.value = next
  if (!name.ok || !photos.ok || !lastSeen.ok || !desc.ok || !phone.ok || !position.value) {
    return null
  }

  return {
    dogName: name.value,
    photoUrls: photos.value,
    latitude: position.value.lat,
    longitude: position.value.lng,
    areaLabel: areaLabel.value,
    lastSeenAt: lastSeen.value.toISOString(),
    description: desc.value,
    contactPhone: phone.value,
    showPhone: showPhone.value,
    offerWhatsApp: offerWhatsApp.value,
  }
}

async function handleSubmit() {
  submitError.value = null
  const input = validate()
  if (!input) return

  try {
    const saved = props.post ? await updatePost(props.post.id, input) : await createPost(input)
    emit('saved', saved)
    close()
  } catch (error) {
    submitError.value =
      (error as { data?: { message?: string } })?.data?.message ??
      'Could not save the alert. Please try again.'
  }
}
</script>
