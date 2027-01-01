<template>
  <LostDogMapPreviewCard v-if="selected" :post="selected" @dismiss="dismiss" />

  <LostDogFormModal
    v-if="isSignedIn"
    v-model="showForm"
    :initial-center="formCenter"
    @saved="handleSaved"
  />
</template>

<script setup lang="ts">
import { ref, toRef } from 'vue'
import type { OwnerLostDogPost } from '~/types'
import LostDogMapPreviewCard from '~/components/lost/LostDogMapPreviewCard.vue'
import LostDogFormModal from '~/components/lost/LostDogFormModal.vue'

/**
 * Lost-dog layer for /map: markers, tap preview and the "Report lost dog" form.
 * Reads the Google map from the map store so the map page only mounts this component.
 */
defineProps<{ isSignedIn: boolean }>()

const mapStore = useMapStore()
const { selected, dismiss } = useLostDogMapLayer(toRef(mapStore, 'mapInstance'))

const showForm = ref(false)
const formCenter = ref<{ lat: number; lng: number } | null>(null)

function openCreate() {
  dismiss()
  const center = mapStore.mapInstance?.getCenter()
  formCenter.value = center ? { lat: center.lat(), lng: center.lng() } : null
  showForm.value = true
}

async function handleSaved(post: OwnerLostDogPost) {
  await navigateTo(`/lost/${post.id}?shared=new`)
}

defineExpose({ openCreate })
</script>
