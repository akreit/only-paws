<template>
  <div class="mx-auto max-w-3xl px-4 py-12 sm:px-6">
    <h1 class="text-3xl font-bold tracking-tight text-gray-900">Privacy Policy</h1>
    <div class="mt-6 space-y-4 text-base leading-relaxed text-gray-700">
      <p>
        This page explains, in plain English, how Only Paws handles the information you share with
        us.
      </p>
      <h2 class="pt-2 text-xl font-semibold text-gray-900">Accounts</h2>
      <p>
        Sign-in and accounts are handled by Clerk. Clerk stores the credentials used to sign in.
        Only Paws keeps a profile so we can show your name, photo, and the places and notes you
        post.
      </p>
      <h2 class="pt-2 text-xl font-semibold text-gray-900">What you submit</h2>
      <p>
        You can submit places, reviews, and photos. Those are visible to other people using Only
        Paws so they can decide where to go with their dog. Do not include someone else's private
        contact details in a review or photo caption.
      </p>
      <h2 class="pt-2 text-xl font-semibold text-gray-900">Meeting other owners</h2>
      <p>
        Location sharing on the people page is opt-in. It is only approximate, rounded to about 1
        km. Your exact location is never shown to other people.
      </p>
      <p>
        To opt out, turn off "Open to meeting other owners" in your profile. Turning it off also
        deletes the stored approximate location.
      </p>
      <h2 class="pt-2 text-xl font-semibold text-gray-900">Deletion requests</h2>
      <p>
        To request deletion of your data, use the
        <NuxtLink to="/contact" class="text-blue-600 underline hover:text-blue-800">
          contact page
        </NuxtLink>
        and tell us what you want removed.
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
useHead({
  title: 'Privacy Policy - Only Paws',
})
</script>
