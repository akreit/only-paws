<template>
  <div class="mx-auto max-w-2xl px-4 py-6 sm:py-10">
    <div v-if="!post" class="py-16 text-center" data-testid="lost-not-found">
      <h1 class="text-2xl font-bold text-gray-900">Alert not found</h1>
      <p class="mt-2 text-gray-600">This lost dog alert does not exist or was removed.</p>
      <NuxtLink to="/map" class="mt-6 inline-block text-blue-600 hover:underline">
        Go to the map
      </NuxtLink>
    </div>

    <article v-else class="overflow-hidden rounded-2xl bg-white shadow-md" data-testid="lost-page">
      <!-- Status banner -->
      <div
        v-if="post.state === 'FOUND'"
        class="bg-green-600 px-5 py-3 text-center text-lg font-bold text-white"
        data-testid="lost-status"
      >
        FOUND — back home
      </div>
      <div
        v-else-if="post.state === 'EXPIRED'"
        class="bg-gray-700 px-5 py-3 text-center text-lg font-bold text-white"
        data-testid="lost-status"
      >
        This alert has expired
      </div>
      <div
        v-else
        class="bg-red-600 px-5 py-3 text-center text-xl font-extrabold tracking-widest text-white"
        data-testid="lost-status"
      >
        LOST
      </div>

      <!-- Photos -->
      <div class="bg-gray-100">
        <img
          v-if="mainPhoto"
          :src="mainPhoto"
          :alt="`${post.dogName}, lost dog`"
          class="aspect-[4/3] w-full object-cover"
          fetchpriority="high"
          data-testid="lost-main-photo"
        />
        <div v-if="post.photoUrls.length > 1" class="flex gap-2 p-2" data-testid="lost-thumbs">
          <button
            v-for="(url, index) in post.photoUrls"
            :key="url"
            type="button"
            :aria-label="`Show photo ${index + 1}`"
            :aria-pressed="index === photoIndex"
            :class="[
              'h-16 w-16 overflow-hidden rounded-lg border-2',
              index === photoIndex ? 'border-red-600' : 'border-transparent',
            ]"
            @click="photoIndex = index"
          >
            <img
              :src="cloudinaryTransformUrl(url, 'c_fill,w_128,h_128')"
              alt=""
              class="h-full w-full object-cover"
              loading="lazy"
            />
          </button>
        </div>
      </div>

      <div class="space-y-5 p-5">
        <div>
          <h1 class="text-3xl font-bold text-gray-900">{{ post.dogName }}</h1>
          <p class="mt-1 text-gray-700" data-testid="lost-last-seen">
            Last seen near {{ post.areaLabel }} · {{ relativeTime
            }}<span v-if="localTime"> ({{ localTime }})</span>
          </p>
        </div>

        <!-- Contact: only rendered when the server sent a phone (active + shown) -->
        <div v-if="post.contactPhone" class="grid gap-3 sm:grid-cols-2" data-testid="lost-contact">
          <a
            :href="telUrl(post.contactPhone)"
            class="flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-4 text-lg font-bold text-white hover:bg-red-700"
            data-testid="lost-call"
          >
            📞 Call owner
          </a>
          <a
            v-if="post.offerWhatsApp"
            :href="whatsAppUrl(post.contactPhone)"
            target="_blank"
            rel="noopener noreferrer"
            class="flex items-center justify-center gap-2 rounded-xl bg-green-600 px-4 py-4 text-lg font-bold text-white hover:bg-green-700"
            data-testid="lost-whatsapp"
          >
            💬 WhatsApp
          </a>
        </div>

        <p v-if="post.description" class="whitespace-pre-line text-gray-800">
          {{ post.description }}
        </p>

        <!-- Share -->
        <div
          v-if="post.state === 'ACTIVE'"
          :class="[
            'rounded-xl border p-4',
            justCreated ? 'border-red-300 bg-red-50' : 'border-gray-200',
          ]"
          data-testid="lost-share"
        >
          <p v-if="justCreated" class="mb-2 font-semibold text-red-900">
            Your alert is live. Share the link with neighbors and local groups now.
          </p>
          <p v-else class="mb-2 text-sm text-gray-700">
            Help {{ post.dogName }} get home: share this page.
          </p>
          <div class="flex flex-wrap gap-2">
            <Button variant="primary" data-testid="lost-copy-link" @click="copyLink">
              {{ copied ? 'Link copied!' : 'Copy link' }}
            </Button>
            <Button variant="outline" data-testid="lost-share-btn" @click="shareLink">
              Share
            </Button>
          </div>
        </div>

        <!-- Map -->
        <div>
          <a :href="mapsLink" target="_blank" rel="noopener noreferrer" class="block">
            <img
              v-if="staticMapUrl"
              :src="staticMapUrl"
              :alt="`Map of the area near ${post.areaLabel}`"
              width="600"
              height="300"
              loading="lazy"
              class="w-full rounded-xl border border-gray-200"
              data-testid="lost-static-map"
            />
          </a>
          <a
            :href="mapsLink"
            target="_blank"
            rel="noopener noreferrer"
            class="mt-1 inline-block text-sm text-blue-600 hover:underline"
          >
            Open last-seen spot in Maps
          </a>
        </div>

        <!-- Owner controls -->
        <div
          v-if="post.isOwner"
          class="space-y-2 rounded-xl bg-gray-50 p-4"
          data-testid="lost-owner-controls"
        >
          <p class="text-sm font-medium text-gray-700">Your alert</p>
          <div class="flex flex-wrap gap-2">
            <Button
              v-if="post.state === 'ACTIVE'"
              variant="primary"
              :loading="saving"
              data-testid="lost-mark-found"
              @click="handleFound"
            >
              Mark as found
            </Button>
            <Button
              v-if="post.state === 'EXPIRED'"
              variant="danger"
              :loading="saving"
              data-testid="lost-renew"
              @click="handleRenew"
            >
              Renew for 30 days
            </Button>
            <Button
              v-if="post.state === 'FOUND'"
              variant="outline"
              :loading="saving"
              data-testid="lost-reopen"
              @click="handleRenew"
            >
              Still missing? Reopen alert
            </Button>
            <Button variant="outline" data-testid="lost-edit" @click="openEdit">Edit</Button>
          </div>
          <p v-if="post.state === 'ACTIVE'" class="text-xs text-gray-500">
            Expires {{ formatLostDogLocalTime(post.expiresAt) }} unless renewed.
          </p>
        </div>

        <p class="border-t border-gray-100 pt-4 text-center text-xs text-gray-500">
          Something wrong with this alert?
          <NuxtLink to="/contact" class="text-gray-700 underline" data-testid="lost-report">
            Report it
          </NuxtLink>
        </p>
      </div>
    </article>

    <LostDogFormModal
      v-if="post?.isOwner && editingPost"
      v-model="showEdit"
      :post="editingPost"
      @saved="handleEdited"
    />
  </div>
</template>

<script setup lang="ts">
import type { LostDogPageData, OwnerLostDogPost } from '~/types'
import {
  buildLostDogMeta,
  cloudinaryTransformUrl,
  formatLostDogLocalTime,
  formatLostDogRelativeTime,
  lostDogMapsLink,
  lostDogStaticMapUrl,
  telUrl,
  whatsAppUrl,
} from '#shared/utils/lost-dogs'
import Button from '~/components/ui/Button.vue'
import LostDogFormModal from '~/components/lost/LostDogFormModal.vue'

const route = useRoute()
const config = useRuntimeConfig()
const requestUrl = useRequestURL()
const { isSignedIn } = useAuth()
const { saving, fetchMine, markFound, renew } = useLostDogs()

const id = computed(() => route.params.id as string)

// Server-rendered and public: no auth middleware. The API already nulls hidden phone numbers.
const { data: post, refresh } = await useFetch<LostDogPageData>(
  () => `/api/lost-dogs/${id.value}`,
  { key: `lost-dog-${id.value}` }
)

if (import.meta.server && !post.value) {
  const event = useRequestEvent()
  if (event) setResponseStatus(event, 404)
}

const photoIndex = ref(0)
const copied = ref(false)
const showEdit = ref(false)
const editingPost = ref<OwnerLostDogPost | null>(null)
// Local time depends on the viewer's time zone, so it is only rendered in the browser
const localTime = ref('')
const now = ref(new Date())

const justCreated = computed(() => route.query.shared === 'new')
const pageUrl = computed(() => `${requestUrl.origin}/lost/${id.value}`)

const mainPhoto = computed(() => {
  const url = post.value?.photoUrls[photoIndex.value] ?? post.value?.photoUrls[0]
  return url ? cloudinaryTransformUrl(url, 'c_limit,w_900,q_auto,f_auto') : null
})
const relativeTime = computed(() =>
  post.value ? formatLostDogRelativeTime(post.value.lastSeenAt, now.value) : ''
)
const staticMapUrl = computed(() =>
  post.value
    ? lostDogStaticMapUrl(
        post.value.latitude,
        post.value.longitude,
        config.public.googleMapsApiKey as string | undefined
      )
    : null
)
const mapsLink = computed(() =>
  post.value ? lostDogMapsLink(post.value.latitude, post.value.longitude) : '#'
)

const meta = computed(() =>
  post.value ? buildLostDogMeta(post.value, { pageUrl: pageUrl.value }) : null
)

useSeoMeta({
  title: () => (meta.value ? `${meta.value.title} - Only Paws` : 'Lost dog - Only Paws'),
  description: () => meta.value?.description,
  ogTitle: () => meta.value?.ogTitle,
  ogDescription: () => meta.value?.ogDescription,
  ogImage: () => meta.value?.ogImage,
  ogUrl: () => meta.value?.ogUrl,
  ogType: 'article',
  twitterCard: 'summary_large_image',
  twitterTitle: () => meta.value?.twitterTitle,
  twitterDescription: () => meta.value?.twitterDescription,
  twitterImage: () => meta.value?.twitterImage,
})

onMounted(() => {
  now.value = new Date()
  if (post.value) localTime.value = formatLostDogLocalTime(post.value.lastSeenAt)
})

watch(
  () => post.value?.lastSeenAt,
  (lastSeenAt) => {
    if (lastSeenAt && import.meta.client) localTime.value = formatLostDogLocalTime(lastSeenAt)
  }
)

// SSR may not know the viewer yet; re-check ownership once Clerk signs them in
watch(
  () => isSignedIn.value,
  (signedIn, previous) => {
    if (signedIn !== previous && import.meta.client) void refresh()
  }
)

async function copyLink() {
  try {
    await navigator.clipboard.writeText(pageUrl.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 2500)
  } catch {
    window.prompt('Copy this link', pageUrl.value)
  }
}

async function shareLink() {
  if (!post.value) return
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: `LOST: ${post.value.dogName}`,
        text: meta.value?.description,
        url: pageUrl.value,
      })
      return
    } catch (error) {
      // User closed the share sheet: nothing to do
      if ((error as Error)?.name === 'AbortError') return
    }
  }
  await copyLink()
}

async function runOwnerAction(action: (postId: string) => Promise<unknown>) {
  if (!post.value) return
  try {
    await action(post.value.id)
    await refresh()
  } catch {
    // useLostDogs already notified the user
  }
}

const handleFound = () => runOwnerAction(markFound)
const handleRenew = () => runOwnerAction(renew)

async function openEdit() {
  try {
    // The public payload may have the phone redacted; edit from the owner-only copy
    const mine = await fetchMine()
    editingPost.value = mine.find((item) => item.id === post.value?.id) ?? null
    showEdit.value = editingPost.value !== null
  } catch {
    useNotificationsStore().error('Could not load your alert for editing')
  }
}

async function handleEdited() {
  showEdit.value = false
  await refresh()
}
</script>
