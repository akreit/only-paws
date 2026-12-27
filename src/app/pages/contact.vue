<template>
  <div class="mx-auto max-w-3xl px-4 py-12 sm:px-6">
    <h1 class="text-3xl font-bold tracking-tight text-gray-900">Contact</h1>
    <div class="mt-6 space-y-4 text-base leading-relaxed text-gray-700">
      <p>This page is for reports. There is no form — reach us with the contact below.</p>
      <ul class="list-disc space-y-2 pl-5">
        <li>
          <span class="font-medium text-gray-900">Bad listing:</span>
          tell us the place name and what is wrong, such as a closed cafe or a spot that is not
          dog-friendly.
        </li>
        <li>
          <span class="font-medium text-gray-900">Privacy:</span>
          describe the privacy issue or the data you want corrected or deleted.
        </li>
        <li>
          <span class="font-medium text-gray-900">Bug:</span>
          include what you were doing and what went wrong so we can reproduce it.
        </li>
      </ul>
      <p v-if="mailtoHref">
        Email us at
        <a :href="mailtoHref" class="text-blue-600 underline hover:text-blue-800">{{
          supportContact
        }}</a
        >.
      </p>
      <p v-else-if="externalHref">
        Reach us at
        <a
          :href="externalHref"
          target="_blank"
          rel="noopener"
          class="text-blue-600 underline hover:text-blue-800"
          >our support page</a
        >.
      </p>
      <p v-else>Support contact details are coming soon.</p>
    </div>
  </div>
</template>

<script setup lang="ts">
const supportContact = String(useRuntimeConfig().public.supportContact ?? '').trim()
const mailtoHref =
  supportContact.includes('@') && !supportContact.includes('://') ? `mailto:${supportContact}` : ''
const externalHref =
  supportContact.startsWith('https://') || supportContact.startsWith('http://')
    ? supportContact
    : ''

useHead({
  title: 'Contact - Only Paws',
})
</script>
