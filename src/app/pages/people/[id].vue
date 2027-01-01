<template>
  <div class="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
    <div class="mb-6">
      <NuxtLink to="/people" class="text-sm font-medium text-blue-600 hover:underline">
        ← Back to people directory
      </NuxtLink>
    </div>

    <div v-if="!isLoaded || loading" class="flex justify-center py-12">
      <LoadingSpinner size="lg" text="Loading profile..." />
    </div>

    <div v-else-if="!isSignedIn" class="py-12 text-center">
      <p class="mb-4 text-gray-600">Sign in to view dog owner profiles.</p>
      <NuxtLink to="/sign-in">
        <Button variant="primary">Sign In</Button>
      </NuxtLink>
    </div>

    <div
      v-else-if="error || !person"
      class="rounded-lg bg-white p-8 text-center shadow-md"
      data-testid="person-not-found"
    >
      <p class="mb-4 text-gray-700">{{ error || 'Person not found' }}</p>
      <NuxtLink to="/people">
        <Button variant="outline">Back to directory</Button>
      </NuxtLink>
    </div>

    <div v-else class="space-y-6 rounded-lg bg-white p-6 shadow-md" data-testid="person-profile">
      <div class="flex items-start gap-5">
        <img
          v-if="avatarSrc"
          :src="avatarSrc"
          :alt="person.username || 'User'"
          class="h-20 w-20 rounded-full border border-gray-200 object-cover"
        />
        <div
          v-else
          class="flex h-20 w-20 items-center justify-center rounded-full bg-gray-200 text-3xl"
        >
          🐾
        </div>

        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            <h1 class="text-2xl font-bold text-gray-900">
              {{ person.username || 'Anonymous' }}
            </h1>
            <span
              v-if="person.discoverable"
              class="rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-medium text-green-700"
              data-testid="open-to-meeting-badge"
            >
              Open to meeting
            </span>
          </div>

          <p v-if="areaText" class="mt-2 text-gray-600">📍 {{ areaText }}</p>
        </div>
      </div>

      <div v-if="person.dogs?.length" data-testid="person-dogs">
        <h2 class="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500">
          {{ person.dogs.length === 1 ? 'Dog' : 'Dogs' }}
        </h2>
        <DogCardList :dogs="person.dogs" />
      </div>

      <p v-if="person.bio" class="whitespace-pre-line text-gray-700">{{ person.bio }}</p>

      <div v-if="person.lookingFor?.length" class="flex flex-wrap gap-2">
        <span
          v-for="tag in person.lookingFor"
          :key="tag"
          class="rounded-full bg-blue-50 px-3 py-1 text-xs text-blue-700"
        >
          {{ LOOKING_FOR_LABELS[tag] }}
        </span>
      </div>

      <!-- Gated Request-to-Chat section -->
      <div class="border-t border-gray-200 pt-4">
        <template v-if="chatRequest">
          <div
            v-if="chatRequest.status === 'PENDING' && isIncomingRequest"
            class="space-y-3"
            data-testid="incoming-request-banner"
          >
            <p class="text-sm font-medium text-gray-800">
              {{ person.username || 'This owner' }} sent you a chat request.
            </p>
            <p v-if="chatRequest.message" class="text-sm text-gray-600">
              "{{ chatRequest.message }}"
            </p>
            <div class="flex gap-2">
              <Button
                variant="primary"
                size="sm"
                :loading="saving"
                data-testid="accept-chat-request"
                @click="handleRespond('ACCEPTED')"
              >
                Accept
              </Button>
              <Button
                variant="outline"
                size="sm"
                :disabled="saving"
                data-testid="decline-chat-request"
                @click="handleRespond('DECLINED')"
              >
                Decline
              </Button>
            </div>
          </div>

          <p
            v-else-if="chatRequest.status === 'PENDING'"
            class="text-sm font-medium text-amber-700"
            data-testid="chat-request-pending"
          >
            Chat request sent (pending)
          </p>

          <p
            v-else-if="chatRequest.status === 'ACCEPTED'"
            class="text-sm font-medium text-green-700"
            data-testid="chat-request-accepted"
          >
            <template v-if="person.instagramHandle">
              Chat request accepted — reach out on Instagram
              <a
                :href="instagramHref(person.instagramHandle)"
                target="_blank"
                rel="noopener noreferrer"
                class="underline"
                data-testid="accepted-instagram-link"
                >@{{ person.instagramHandle }}</a
              >
            </template>
            <template v-else>Chat request accepted.</template>
          </p>

          <p v-else class="text-sm text-gray-500" data-testid="chat-request-declined">
            This chat request was declined and cannot be sent again.
          </p>
        </template>

        <template v-else-if="canRequestChat">
          <Button
            v-if="!composing"
            variant="primary"
            data-testid="request-to-chat-btn"
            @click="composing = true"
          >
            Request to chat
          </Button>

          <form
            v-else
            class="space-y-3"
            data-testid="chat-request-form"
            @submit.prevent="handleSendRequest"
          >
            <div>
              <label for="chat-request-note" class="mb-1 block text-sm font-medium text-gray-700">
                Optional intro note
              </label>
              <textarea
                id="chat-request-note"
                v-model="note"
                rows="3"
                :maxlength="MAX_CHAT_REQUEST_MESSAGE_LENGTH"
                placeholder="Say hi and mention your dog or usual walk time..."
                class="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p class="mt-1 text-xs text-gray-500">
                {{ note.trim().length }}/{{ MAX_CHAT_REQUEST_MESSAGE_LENGTH }}
              </p>
            </div>
            <div class="flex gap-2">
              <Button type="submit" variant="primary" size="sm" :loading="saving">
                Send request
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                :disabled="saving"
                @click="composing = false"
              >
                Cancel
              </Button>
            </div>
          </form>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ChatRequestAction, ChatRequestItem, PeopleCardUser } from '~/types'
import { LOOKING_FOR_LABELS } from '~/types'
import Button from '~/components/ui/Button.vue'
import LoadingSpinner from '~/components/ui/LoadingSpinner.vue'
import DogCardList from '~/components/dogs/DogCardList.vue'
import { useDiscoverablePrompt } from '~/composables/useDiscoverablePrompt'

function instagramHref(handle: string) {
  return `https://instagram.com/${encodeURIComponent(handle)}`
}

const route = useRoute()
const userStore = useUserStore()
const { isSignedIn, isLoaded } = useAuth()
const { loading, saving, error, fetchPersonProfile, sendChatRequest, respondToChatRequest } =
  usePeople()
const { triggerAfterMeaningfulAction } = useDiscoverablePrompt()

const person = ref<PeopleCardUser | null>(null)
const canRequestChat = ref(false)
const chatRequest = ref<ChatRequestItem | null>(null)
const composing = ref(false)
const note = ref('')

const personId = computed(() => String(route.params.id ?? ''))
const avatarSrc = computed(() => (person.value ? getAvatarUrl(person.value, 160) : null))
const areaText = computed(() =>
  person.value ? [person.value.neighborhood, person.value.homeCity].filter(Boolean).join(', ') : ''
)
const isIncomingRequest = computed(
  () => !!chatRequest.value && chatRequest.value.recipientId === userStore.user?.id
)

async function loadProfile() {
  if (!personId.value) return
  const result = await fetchPersonProfile(personId.value)
  if (!result) {
    person.value = null
    canRequestChat.value = false
    chatRequest.value = null
    return
  }
  person.value = result.person
  canRequestChat.value = result.canRequestChat
  chatRequest.value = result.chatRequest

  // Viewing another owner's profile is a meaningful action that can trigger the one-time opt-in prompt
  if (result.person.id !== userStore.user?.id) {
    triggerAfterMeaningfulAction()
  }
}

async function handleSendRequest() {
  if (!person.value) return
  try {
    const created = await sendChatRequest(person.value.id, note.value)
    chatRequest.value = created
    canRequestChat.value = false
    composing.value = false
    note.value = ''
  } catch {
    // usePeople already toasted the error
  }
}

async function handleRespond(status: ChatRequestAction) {
  if (!chatRequest.value) return
  try {
    const updated = await respondToChatRequest(chatRequest.value.id, status)
    chatRequest.value = updated
    // The server only returns the other owner's Instagram handle once the request is accepted
    if (updated.status === 'ACCEPTED' && person.value && updated.otherUser?.instagramHandle) {
      person.value = { ...person.value, instagramHandle: updated.otherUser.instagramHandle }
    }
  } catch {
    // usePeople already toasted the error
  }
}

watch(
  [isLoaded, isSignedIn, personId],
  ([loaded, signedIn]) => {
    if (loaded && signedIn) loadProfile()
  },
  { immediate: true }
)

useHead({
  title: computed(() =>
    person.value?.username ? `${person.value.username} - Only Paws` : 'Owner Profile - Only Paws'
  ),
})
</script>
