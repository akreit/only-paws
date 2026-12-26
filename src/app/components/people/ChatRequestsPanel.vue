<template>
  <section
    id="chat-requests"
    class="rounded-lg bg-white p-6 shadow-md"
    data-testid="chat-requests-section"
  >
    <div class="mb-4 flex items-center justify-between">
      <h2 class="text-xl font-semibold text-gray-900">Chat requests</h2>
      <Button variant="ghost" size="sm" :disabled="loading" @click="load">Refresh</Button>
    </div>

    <div v-if="loading" class="flex justify-center py-6">
      <LoadingSpinner size="sm" text="Loading requests..." />
    </div>

    <p v-else-if="loadError" class="text-sm text-red-600" data-testid="chat-requests-error">
      {{ loadError }}
    </p>

    <div v-else class="space-y-6">
      <div>
        <h3 class="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500">
          Incoming ({{ incoming.length }})
        </h3>
        <p v-if="incoming.length === 0" class="text-sm text-gray-500">
          No incoming chat requests yet.
        </p>
        <ul v-else class="space-y-3">
          <li
            v-for="req in incoming"
            :key="req.id"
            class="rounded-lg border border-gray-200 p-4"
            data-testid="incoming-chat-request"
          >
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <NuxtLink
                  :to="`/people/${req.otherUser.id}`"
                  class="font-semibold text-gray-900 hover:text-blue-600"
                >
                  {{ req.otherUser.username || 'Anonymous' }}
                </NuxtLink>
                <p v-if="req.otherUser.hasDog" class="text-sm text-gray-600">
                  🐶 {{ req.otherUser.dogName || 'Dog'
                  }}<span v-if="req.otherUser.dogBreed"> · {{ req.otherUser.dogBreed }}</span>
                </p>
                <p v-if="areaLabel(req.otherUser)" class="text-xs text-gray-500">
                  📍 {{ areaLabel(req.otherUser) }}
                </p>
              </div>
              <span :class="statusBadgeClass(req.status)" data-testid="chat-request-status">
                {{ statusLabel(req.status) }}
              </span>
            </div>

            <p v-if="req.message" class="mt-2 text-sm text-gray-700">"{{ req.message }}"</p>
            <p
              v-if="req.status === 'DECLINED'"
              class="mt-2 text-sm text-gray-500"
              data-testid="chat-request-declined-note"
            >
              This chat request was declined and cannot be sent again.
            </p>

            <div v-if="req.status === 'PENDING'" class="mt-3 flex gap-2">
              <Button
                variant="primary"
                size="sm"
                :loading="respondingId === req.id"
                data-testid="accept-chat-request"
                @click="respond(req.id, 'ACCEPTED')"
              >
                Accept
              </Button>
              <Button
                variant="outline"
                size="sm"
                :disabled="respondingId === req.id"
                data-testid="decline-chat-request"
                @click="respond(req.id, 'DECLINED')"
              >
                Decline
              </Button>
            </div>
          </li>
        </ul>
      </div>

      <div>
        <h3 class="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500">
          Sent ({{ outgoing.length }})
        </h3>
        <p v-if="outgoing.length === 0" class="text-sm text-gray-500">No sent chat requests yet.</p>
        <ul v-else class="space-y-3">
          <li
            v-for="req in outgoing"
            :key="req.id"
            class="rounded-lg border border-gray-200 p-4"
            data-testid="outgoing-chat-request"
          >
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <NuxtLink
                  :to="`/people/${req.otherUser.id}`"
                  class="font-semibold text-gray-900 hover:text-blue-600"
                >
                  {{ req.otherUser.username || 'Anonymous' }}
                </NuxtLink>
                <p v-if="req.otherUser.hasDog" class="text-sm text-gray-600">
                  🐶 {{ req.otherUser.dogName || 'Dog'
                  }}<span v-if="req.otherUser.dogBreed"> · {{ req.otherUser.dogBreed }}</span>
                </p>
              </div>
              <span :class="statusBadgeClass(req.status)" data-testid="chat-request-status">
                {{ statusLabel(req.status) }}
              </span>
            </div>
            <p v-if="req.message" class="mt-2 text-sm text-gray-700">"{{ req.message }}"</p>
            <p
              v-if="req.status === 'DECLINED'"
              class="mt-2 text-sm text-gray-500"
              data-testid="chat-request-declined-note"
            >
              This chat request was declined and cannot be sent again.
            </p>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { ChatRequestAction, ChatRequestItem, ChatRequestStatus, PeopleCardUser } from '~/types'
import Button from '~/components/ui/Button.vue'
import LoadingSpinner from '~/components/ui/LoadingSpinner.vue'

const { fetchChatRequests, respondToChatRequest } = usePeople()

const loading = ref(false)
const loadError = ref('')
const respondingId = ref<string | null>(null)
const incoming = ref<ChatRequestItem[]>([])
const outgoing = ref<ChatRequestItem[]>([])

function areaLabel(person: PeopleCardUser) {
  return [person.neighborhood, person.homeCity].filter(Boolean).join(', ')
}

function statusLabel(status: ChatRequestStatus) {
  if (status === 'ACCEPTED') return 'Accepted'
  if (status === 'DECLINED') return 'Declined'
  return 'Pending'
}

function statusBadgeClass(status: ChatRequestStatus) {
  const base = 'shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium'
  if (status === 'ACCEPTED') return `${base} bg-green-100 text-green-800`
  if (status === 'DECLINED') return `${base} bg-gray-100 text-gray-600`
  return `${base} bg-amber-100 text-amber-800`
}

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const data = await fetchChatRequests()
    incoming.value = data.incoming
    outgoing.value = data.outgoing
  } catch {
    loadError.value = 'Could not load chat requests.'
  } finally {
    loading.value = false
  }
}

async function respond(id: string, status: ChatRequestAction) {
  respondingId.value = id
  try {
    const updated = await respondToChatRequest(id, status)
    incoming.value = incoming.value.map((item) => (item.id === id ? updated : item))
  } catch {
    // usePeople already toasted the error
  } finally {
    respondingId.value = null
  }
}

onMounted(() => {
  load()
})
</script>
