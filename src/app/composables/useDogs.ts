import type { DogInput, DogProfile, DogUpdateInput } from '~/types'

interface FetchError {
  data?: { message?: string }
}

function errorMessage(error: unknown, fallback: string): string {
  return ((error ?? {}) as FetchError).data?.message || fallback
}

/**
 * The signed-in user's dogs. They live on `useUserStore().user.dogs`, which every change
 * here keeps in sync (and `hasDog` with it); notifications are dispatched here.
 */
export function useDogs() {
  const userStore = useUserStore()
  const notifications = useNotificationsStore()
  const { uploadToCloudinary } = useProfile()
  const saving = ref(false)

  const dogs = computed<DogProfile[]>(() => userStore.user?.dogs ?? [])

  function setDogs(next: DogProfile[]) {
    if (!userStore.user) return
    userStore.setUser({ ...userStore.user, dogs: next, hasDog: next.length > 0 })
  }

  async function run<T>(request: () => Promise<T>, success: string, failure: string): Promise<T> {
    saving.value = true
    try {
      const result = await request()
      notifications.success(success)
      return result
    } catch (error) {
      notifications.error(errorMessage(error, failure))
      throw error
    } finally {
      saving.value = false
    }
  }

  async function createDog(input: DogInput) {
    const dog = await run(
      () => $fetch<DogProfile>('/api/dogs', { method: 'POST', body: input }),
      `${input.name} added`,
      'Could not add your dog'
    )
    setDogs([...dogs.value, dog])
    return dog
  }

  async function updateDog(id: string, input: DogUpdateInput) {
    const dog = await run(
      () => $fetch<DogProfile>(`/api/dogs/${id}`, { method: 'PATCH', body: input }),
      'Dog updated',
      'Could not update your dog'
    )
    setDogs(dogs.value.map((d) => (d.id === id ? dog : d)))
    return dog
  }

  async function removeDog(id: string) {
    await run(
      () => $fetch<{ ok: true; id: string }>(`/api/dogs/${id}`, { method: 'DELETE' }),
      'Dog removed',
      'Could not remove your dog'
    )
    setDogs(dogs.value.filter((d) => d.id !== id))
  }

  /** Uploads to the user's own Cloudinary folder; the server builds the URL from the id. */
  async function uploadDogPhoto(file: File) {
    const problem = validateProfilePhotoFile(file)
    if (problem) {
      notifications.error(problem)
      throw new Error(problem)
    }
    try {
      const userId = userStore.user?.id
      if (!userId) throw new Error('Profile not loaded')
      return await uploadToCloudinary(file, `only-paws/users/${userId}/dogs`)
    } catch (error) {
      notifications.error('Photo upload failed')
      throw error
    }
  }

  return { dogs, saving, createDog, updateDog, removeDog, uploadDogPhoto }
}
