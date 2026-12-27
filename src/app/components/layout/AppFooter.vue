<template>
  <footer class="mt-auto bg-gray-900 text-white">
    <div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div class="grid grid-cols-1 gap-8 md:grid-cols-4">
        <!-- Brand -->
        <div class="col-span-1 md:col-span-2">
          <div class="mb-4 flex items-center gap-2">
            <span class="text-3xl">🐾</span>
            <span class="text-xl font-bold">Only Paws</span>
          </div>
          <p class="max-w-md text-sm text-gray-400">
            Discover and share the best dog-friendly locations around you. From parks to
            restaurants, find the perfect spots for you and your furry friend.
          </p>
        </div>

        <!-- Quick Links -->
        <div>
          <h3 class="mb-4 font-semibold">Quick Links</h3>
          <ul class="space-y-2 text-sm">
            <li>
              <NuxtLink to="/map" class="text-gray-400 transition-colors hover:text-white">
                Explore Map
              </NuxtLink>
            </li>
            <li>
              <NuxtLink to="/profile" class="text-gray-400 transition-colors hover:text-white">
                My Profile
              </NuxtLink>
            </li>
            <li>
              <NuxtLink to="/about" class="text-gray-400 transition-colors hover:text-white">
                About Us
              </NuxtLink>
            </li>
          </ul>
        </div>

        <!-- Legal -->
        <div>
          <h3 class="mb-4 font-semibold">Legal</h3>
          <ul class="space-y-2 text-sm">
            <li>
              <NuxtLink to="/privacy" class="text-gray-400 transition-colors hover:text-white">
                Privacy Policy
              </NuxtLink>
            </li>
            <li>
              <NuxtLink to="/terms" class="text-gray-400 transition-colors hover:text-white">
                Terms of Service
              </NuxtLink>
            </li>
            <li>
              <NuxtLink to="/contact" class="text-gray-400 transition-colors hover:text-white">
                Contact
              </NuxtLink>
            </li>
          </ul>
        </div>
      </div>

      <!-- Bottom -->
      <div class="mt-8 border-t border-gray-800 pt-8">
        <p class="text-sm text-gray-400">
          &copy; {{ new Date().getFullYear() }} Only Paws. All rights reserved.
        </p>
      </div>
    </div>
  </footer>
</template>
