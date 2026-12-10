import type { CafeSpot, LngLatTuple, SpotFilter } from '~/types/map'

const INITIAL_SPOTS: CafeSpot[] = [
  {
    id: 'spot-1',
    name: 'Riverside Roastery',
    neighborhood: 'Sisowath Quay',
    notes: 'Single-origin pour over & river view seating',
    coordinates: [104.9311, 11.5686],
    saved: true,
  },
  {
    id: 'spot-2',
    name: 'BKK1 Espresso Bar',
    neighborhood: 'Boeung Keng Kang 1',
    notes: 'Quiet workspace, fast Wi-Fi, specialty flat white',
    coordinates: [104.9225, 11.5512],
    saved: false,
  },
  {
    id: 'spot-3',
    name: 'Daun Penh Courtyard',
    neighborhood: 'Daun Penh',
    notes: 'Shaded garden patio & cold brew flights',
    coordinates: [104.9265, 11.5634],
    saved: true,
  },
  {
    id: 'spot-4',
    name: 'Toul Tom Poung Brews',
    neighborhood: 'Russian Market',
    notes: 'Artisan pastries & house-roasted beans',
    coordinates: [104.9144, 11.5406],
    saved: false,
  },
]

export function useMapSpots() {
  const spots = ref<CafeSpot[]>(INITIAL_SPOTS)
  const searchQuery = ref('')
  const activeFilter = ref<SpotFilter>('all')
  const selectedSpotId = ref<string | null>(null)
  const userLocation = ref<LngLatTuple | null>(null)

  const filteredSpots = computed(() => {
    const query = searchQuery.value.trim().toLowerCase()

    return spots.value.filter((spot) => {
      if (activeFilter.value === 'saved' && !spot.saved) {
        return false
      }

      if (activeFilter.value === 'nearby' && userLocation.value) {
        const [uLng, uLat] = userLocation.value
        const [sLng, sLat] = spot.coordinates
        const approxDistDeg = Math.hypot(sLng - uLng, sLat - uLat)
        if (approxDistDeg > 0.05) return false
      }

      if (!query) return true

      return (
        spot.name.toLowerCase().includes(query) ||
        spot.neighborhood.toLowerCase().includes(query) ||
        spot.notes.toLowerCase().includes(query)
      )
    })
  })

  const selectedSpot = computed(
    () => spots.value.find((spot) => spot.id === selectedSpotId.value) ?? null,
  )

  const toggleSaved = (spotId: string) => {
    const target = spots.value.find((s) => s.id === spotId)
    if (target) {
      target.saved = !target.saved
    }
  }

  const addCustomSpot = (payload: {
    name: string
    neighborhood: string
    notes: string
    coordinates: LngLatTuple
  }) => {
    const newSpot: CafeSpot = {
      id: `custom-${Date.now()}`,
      name: payload.name.trim() || 'Pinned Spot',
      neighborhood: payload.neighborhood.trim() || 'Custom Pin',
      notes: payload.notes.trim() || 'Dropped location pin',
      coordinates: payload.coordinates,
      saved: true,
      isCustom: true,
    }
    spots.value.unshift(newSpot)
    selectedSpotId.value = newSpot.id
    return newSpot
  }

  const removeCustomSpot = (spotId: string) => {
    spots.value = spots.value.filter((s) => !(s.id === spotId && s.isCustom))
    if (selectedSpotId.value === spotId) {
      selectedSpotId.value = null
    }
  }

  return {
    spots,
    filteredSpots,
    searchQuery,
    activeFilter,
    selectedSpotId,
    selectedSpot,
    userLocation,
    toggleSaved,
    addCustomSpot,
    removeCustomSpot,
  }
}
