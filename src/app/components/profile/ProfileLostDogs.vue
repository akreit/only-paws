<template>
  <section class="rounded-lg bg-white p-6 shadow-md" data-testid="profile-lost-dogs">
    <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-xl font-semibold text-gray-900">Lost dog alerts</h2>
      <Button variant="danger" size="sm" data-testid="profile-report-lost" @click="openCreate">
        🚨 Report lost dog
      </Button>
    </div>
    <p class="mb-4 text-sm text-gray-600">
      Create a public page with your dog's photo, where they were last seen and a tap-to-call
      button, then share the link. Alerts stay on the map for 30 days unless renewed.
    </p>

    <LoadingSpinner v-if="loading" size="sm" />
    <ul v-else-if="posts.length" class="divide-y divide-gray-100">
      <li
        v-for="post in posts"
        :key="post.id"
        class="flex flex-wrap items-center gap-3 py-3"
        data-testid="profile-lost-item"
      >
        <img
          v-if="post.photoUrls[0]"
          :src="cloudinaryTransformUrl(post.photoUrls[0], 'c_fill,w_96,h_96')"
          :alt="post.dogName"
          class="h-12 w-12 rounded-lg object-cover"
        />
        <div class="min-w-0 flex-1">
          <NuxtLink :to="`/lost/${post.id}`" class="font-medium text-gray-900 hover:underline">
            {{ post.dogName }}
          </NuxtLink>
          <p class="text-xs text-gray-500">
            <span :class="['font-semibold', STATE_CLASSES[post.state]]">
              {{ STATE_LABELS[post.state] }}
            </span>
            · last seen near {{ post.areaLabel }}
          </p>
        </div>
        <div class="flex flex-wrap gap-2">
          <Button
            v-if="post.state === 'ACTIVE'"
            size="sm"
            variant="primary"
            :disabled="saving"
            @click="act(markFound, post.id)"
          >
            Mark found
          </Button>
          <Button
            v-if="post.state === 'EXPIRED'"
            size="sm"
            variant="danger"
            :disabled="saving"
            data-testid="profile-lost-renew"
            @click="act(renew, post.id)"
          >
            Renew for 30 days
          </Button>
          <Button size="sm" variant="outline" @click="openEdit(post)">Edit</Button>
        </div>
      </li>
    </ul>
    <p v-else class="text-sm text-gray-500">You have no lost dog alerts.</p>

    <LostDogFormModal v-model="showForm" :post="editing" @saved="handleSaved" />
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { LostDogState, OwnerLostDogPost } from '~/types'
import { cloudinaryTransformUrl } from '#shared/utils/lost-dogs'
import Button from '~/components/ui/Button.vue'
import LoadingSpinner from '~/components/ui/LoadingSpinner.vue'
import LostDogFormModal from '~/components/lost/LostDogFormModal.vue'

const STATE_LABELS: Record<LostDogState, string> = {
  ACTIVE: 'Active',
  FOUND: 'Found',
  EXPIRED: 'Expired',
}
const STATE_CLASSES: Record<LostDogState, string> = {
  ACTIVE: 'text-red-600',
  FOUND: 'text-green-600',
  EXPIRED: 'text-gray-600',
}

const { saving, fetchMine, markFound, renew } = useLostDogs()

const posts = ref<OwnerLostDogPost[]>([])
const loading = ref(true)
const showForm = ref(false)
const editing = ref<OwnerLostDogPost | null>(null)

async function load() {
  try {
    posts.value = await fetchMine()
  } catch (error) {
    console.error('Failed to load lost dog alerts:', error)
  } finally {
    loading.value = false
  }
}

onMounted(load)

function openCreate() {
  editing.value = null
  showForm.value = true
}

function openEdit(post: OwnerLostDogPost) {
  editing.value = post
  showForm.value = true
}

async function act(action: (id: string) => Promise<unknown>, id: string) {
  try {
    await action(id)
    await load()
  } catch {
    // useLostDogs already notified the user
  }
}

async function handleSaved(post: OwnerLostDogPost) {
  if (!editing.value) {
    await navigateTo(`/lost/${post.id}?shared=new`)
    return
  }
  await load()
}
</script>
