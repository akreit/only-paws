<template>
  <Modal
    :model-value="modelValue"
    :title="dog ? `Edit ${dog.name}` : 'Add dog'"
    size="md"
    dense
    @update:model-value="close"
  >
    <form
      id="dog-form"
      class="space-y-3"
      data-testid="dog-form"
      novalidate
      @submit.prevent="handleSubmit"
    >
      <div class="flex items-start gap-3">
        <label
          class="relative flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-gray-300 bg-gray-50 text-xl hover:border-gray-400"
          :title="photoPreview ? 'Change photo' : 'Add photo'"
        >
          <LoadingSpinner v-if="uploading" size="sm" />
          <img
            v-else-if="photoPreview"
            :src="photoPreview"
            alt="Dog photo"
            class="h-full w-full object-cover"
          />
          <span v-else aria-hidden="true">📷</span>
          <span class="sr-only">{{ photoPreview ? 'Change photo' : 'Add photo' }}</span>
          <input
            type="file"
            :accept="PROFILE_PHOTO_ACCEPT"
            class="hidden"
            data-testid="dog-photo-input"
            :disabled="uploading"
            @change="handlePhoto"
          />
        </label>
        <div class="min-w-0 flex-1">
          <Input
            id="dog-name"
            v-model="name"
            label="Name"
            placeholder="e.g. Bruno"
            :error="errors.name"
            required
          />
          <button
            v-if="photoPreview && !uploading"
            type="button"
            class="mt-1 text-xs text-gray-500 hover:underline"
            data-testid="dog-photo-remove"
            @click="removePhoto"
          >
            Remove photo
          </button>
        </div>
      </div>

      <div class="flex gap-3">
        <div class="min-w-0 flex-1">
          <Input
            id="dog-breed"
            v-model="breed"
            label="Breed"
            placeholder="e.g. Mixed / indie, Beagle"
            :error="errors.breed"
          />
        </div>
        <div class="w-24">
          <Input
            id="dog-birth-year"
            v-model="birthYear"
            type="number"
            label="Born"
            :placeholder="String(currentYear - 3)"
            :error="errors.birthYear"
          />
        </div>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <DogChipGroup v-model="sex" label="Sex" name="sex" :options="SEX_OPTIONS" toggleable />
        <DogChipGroup v-model="size" label="Size" name="size" :options="SIZE_OPTIONS" toggleable />
      </div>

      <DogChipGroup
        v-for="fact in DOG_FACTS"
        :key="fact.field"
        :model-value="facts[fact.field]"
        :label="fact.label"
        :name="fact.field"
        :options="fact.options"
        @update:model-value="(value) => setFact(fact.field, value)"
      />

      <p v-if="submitError" class="text-sm text-red-600" role="alert">{{ submitError }}</p>
    </form>

    <template #footer>
      <Button type="button" variant="outline" @click="close">Cancel</Button>
      <Button
        type="submit"
        form="dog-form"
        variant="primary"
        :loading="saving"
        :disabled="uploading"
        data-testid="dog-submit"
      >
        {{ dog ? 'Save' : 'Add dog' }}
      </Button>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import type {
  CloudinaryUploadResult,
  DogCompatibilityFacts,
  DogFactField,
  DogInput,
  DogProfile,
  DogSex,
  DogSize,
} from '~/types'
import {
  DEFAULT_DOG_FACTS,
  DOG_FACTS,
  DOG_SEXES,
  DOG_SEX_LABELS,
  DOG_SIZES,
  DOG_SIZE_LABELS,
  validateDogInput,
} from '#shared/utils/dogs'
import { PROFILE_PHOTO_ACCEPT, squareCropUrl } from '#shared/utils/profile-photo'
import Modal from '~/components/ui/Modal.vue'
import Input from '~/components/ui/Input.vue'
import Button from '~/components/ui/Button.vue'
import LoadingSpinner from '~/components/ui/LoadingSpinner.vue'
import DogChipGroup from '~/components/dogs/DogChipGroup.vue'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** Edit mode when set */
    dog?: DogProfile | null
  }>(),
  { dog: null }
)
const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  saved: [dog: DogProfile]
}>()

const SEX_OPTIONS = DOG_SEXES.map((value) => ({ value, label: DOG_SEX_LABELS[value] }))
const SIZE_OPTIONS = DOG_SIZES.map((value) => ({ value, label: DOG_SIZE_LABELS[value] }))
const currentYear = new Date().getFullYear()

const { saving, createDog, updateDog, uploadDogPhoto } = useDogs()

const name = ref('')
const breed = ref('')
const birthYear = ref('')
const sex = ref<DogSex | null>(null)
const size = ref<DogSize | null>(null)
const facts = reactive<DogCompatibilityFacts>({ ...DEFAULT_DOG_FACTS })
const photoPreview = ref<string | null>(null)
const newPhoto = ref<CloudinaryUploadResult | null>(null)
const photoRemoved = ref(false)
const uploading = ref(false)
const errors = ref<Record<string, string>>({})
const submitError = ref<string | null>(null)

function resetForm() {
  const dog = props.dog
  name.value = dog?.name ?? ''
  breed.value = dog?.breed ?? ''
  birthYear.value = dog?.birthYear ? String(dog.birthYear) : ''
  sex.value = dog?.sex ?? null
  size.value = dog?.size ?? null
  Object.assign(facts, DEFAULT_DOG_FACTS, dog ? pickFacts(dog) : {})
  photoPreview.value = dog?.photoUrl ? squareCropUrl(dog.photoUrl, 112) : null
  newPhoto.value = null
  photoRemoved.value = false
  errors.value = {}
  submitError.value = null
}

function pickFacts(dog: DogCompatibilityFacts): DogCompatibilityFacts {
  return {
    getsAlongWith: dog.getsAlongWith,
    fineWithSizes: dog.fineWithSizes,
    playStyle: dog.playStyle,
    meetingNewDogs: dog.meetingNewDogs,
  }
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) resetForm()
  },
  { immediate: true }
)

function setFact(field: DogFactField, value: string | null) {
  // Fact chips aren't toggleable, so a value is always set
  if (value) (facts as Record<DogFactField, string>)[field] = value
}

async function handlePhoto(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return

  uploading.value = true
  try {
    const uploaded = await uploadDogPhoto(file)
    newPhoto.value = uploaded
    photoPreview.value = uploaded.url
    photoRemoved.value = false
  } catch {
    // useDogs already notified the user
  } finally {
    uploading.value = false
  }
}

function removePhoto() {
  newPhoto.value = null
  photoPreview.value = null
  photoRemoved.value = true
}

function close() {
  emit('update:modelValue', false)
}

/** `type="number"` inputs may hand back a number or a string */
function parseBirthYear(value: unknown): unknown {
  const text = String(value ?? '').trim()
  if (!text) return null
  return /^\d+$/.test(text) ? Number(text) : text
}

function buildInput(): DogInput | null {
  const result = validateDogInput({
    name: name.value,
    breed: breed.value,
    sex: sex.value,
    size: size.value,
    birthYear: parseBirthYear(birthYear.value),
    ...facts,
  })
  if (!result.ok) {
    errors.value = Object.fromEntries(result.errors.map((e) => [e.field, e.message]))
    return null
  }
  errors.value = {}

  const input: DogInput = { ...result.value }
  if (newPhoto.value) {
    input.photoPublicId = newPhoto.value.publicId
    input.photoFormat = newPhoto.value.format
  } else if (photoRemoved.value && props.dog?.photoUrl) {
    input.clearPhoto = true
  }
  return input
}

async function handleSubmit() {
  submitError.value = null
  const input = buildInput()
  if (!input) return

  try {
    const saved = props.dog ? await updateDog(props.dog.id, input) : await createDog(input)
    emit('saved', saved)
    close()
  } catch (error) {
    submitError.value =
      (error as { data?: { message?: string } })?.data?.message ??
      'Could not save your dog. Please try again.'
  }
}
</script>
