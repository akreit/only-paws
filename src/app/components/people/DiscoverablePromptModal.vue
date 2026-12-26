<template>
  <Modal
    :model-value="isOpen"
    title="Want to be findable by other owners?"
    size="sm"
    data-testid="discoverable-prompt-modal"
    @update:model-value="handleModelUpdate"
  >
    <p class="text-sm text-gray-600">
      Turn on <strong>Open to meeting other owners</strong> in your profile so dog owners in your
      area can find you and send a request to chat. You stay invisible while it is off, and you can
      switch it off anytime.
    </p>

    <template #footer>
      <Button variant="ghost" size="sm" data-testid="prompt-dismiss" @click="handleDismiss">
        Not now
      </Button>
      <Button variant="primary" size="sm" data-testid="prompt-opt-in" @click="handleGoToSettings">
        Yes, set up my profile
      </Button>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import Modal from '~/components/ui/Modal.vue'
import Button from '~/components/ui/Button.vue'
import { useDiscoverablePrompt } from '~/composables/useDiscoverablePrompt'

const { isOpen, dismissPrompt } = useDiscoverablePrompt()

async function handleDismiss() {
  await dismissPrompt()
}

async function handleModelUpdate(value: boolean) {
  if (!value) {
    await dismissPrompt()
  }
}

async function handleGoToSettings() {
  await dismissPrompt()
  await navigateTo('/profile#meet-people')
}
</script>
