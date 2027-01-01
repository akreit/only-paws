<template>
  <section class="rounded-lg bg-white p-6 shadow-md" data-testid="profile-dogs">
    <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-xl font-semibold text-gray-900">Your dogs</h2>
      <Button
        variant="primary"
        size="sm"
        :disabled="atLimit"
        data-testid="add-dog"
        @click="openCreate"
      >
        + Add dog
      </Button>
    </div>
    <p v-if="atLimit" class="mb-3 text-sm text-gray-500" data-testid="dog-limit">
      You've added the maximum of {{ MAX_DOGS_PER_OWNER }} dogs. Remove one to add another.
    </p>
    <p v-else class="mb-3 text-sm text-gray-600">
      Other owners see your dogs on your profile and people card, only while you're open to meeting
      people.
    </p>

    <ul v-if="dogs.length" class="divide-y divide-gray-100">
      <li
        v-for="dog in dogs"
        :key="dog.id"
        class="flex flex-wrap items-start gap-3 py-3"
        data-testid="profile-dog-item"
      >
        <DogCardList :dogs="[dog]" class="min-w-0 flex-1" />
        <div class="flex gap-2">
          <Button size="sm" variant="outline" data-testid="edit-dog" @click="openEdit(dog)">
            Edit
          </Button>
          <Button
            size="sm"
            variant="ghost"
            :disabled="saving"
            data-testid="remove-dog"
            @click="confirmRemove(dog)"
          >
            Remove
          </Button>
        </div>
      </li>
    </ul>
    <p v-else class="text-sm text-gray-500">
      No dogs yet. Add yours so other owners know who they'd be meeting.
    </p>

    <DogFormModal v-model="showForm" :dog="editing" />
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { DogProfile } from '~/types'
import { MAX_DOGS_PER_OWNER } from '#shared/utils/dogs'
import Button from '~/components/ui/Button.vue'
import DogCardList from '~/components/dogs/DogCardList.vue'
import DogFormModal from '~/components/profile/DogFormModal.vue'

const { dogs, saving, removeDog } = useDogs()

const showForm = ref(false)
const editing = ref<DogProfile | null>(null)
const atLimit = computed(() => dogs.value.length >= MAX_DOGS_PER_OWNER)

function openCreate() {
  if (atLimit.value) return
  editing.value = null
  showForm.value = true
}

function openEdit(dog: DogProfile) {
  editing.value = dog
  showForm.value = true
}

async function confirmRemove(dog: DogProfile) {
  if (!confirm(`Remove ${dog.name} from your profile?`)) return
  try {
    await removeDog(dog.id)
  } catch {
    // useDogs already notified the user
  }
}
</script>
