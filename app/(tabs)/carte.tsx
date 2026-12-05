import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  MapViewComponent,
  MapHeaderSearch,
  AddPlaceToOutingModal,
  TargetOutingBanner,
  useMapStore,
  usePlaces,
  PlaceItem,
  ensurePlaceExists,
  GooglePlaceSheet,
  PlacePeekCard,
  PlaceSheet,
  toMapPinPlace,
  usePlaceSheet,
  useOsmPlaceDetails,
  useFilteredPlaces,
  selectedPlaceZoom,
} from '@/features/carte';
import { useAuth } from '@/features/auth';
import { ProposalPlace, ProposePlaceActivityModal, useOutingsStore } from '@/features/outings';
import { spacing } from '@/shared/constants/theme';
import { toast } from '@/shared/store/useToastStore';

export default function CarteScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const selectedPlaceId = useMapStore((state) => state.selectedPlaceId);
  const places = useMapStore((state) => state.places);
  const setSelectedPlaceId = useMapStore((state) => state.setSelectedPlaceId);
  const setCenterRegion = useMapStore((state) => state.setCenterRegion);
  const targetOutingId = useMapStore((state) => state.targetOutingId);
  const setTargetOutingId = useMapStore((state) => state.setTargetOutingId);
  const targetKind = useMapStore((state) => state.targetKind);
  const outings = useOutingsStore((state) => state.outings);

  const [modalPlace, setModalPlace] = useState<PlaceItem | null>(null);
  const [isAddModalVisible, setIsAddModalVisible] = useState(false);
  const [proposalPlace, setProposalPlace] = useState<ProposalPlace | null>(null);

  const { requestLocation, loadNearby, loadVisibleArea, showTilePlaces } = usePlaces();
  const isInitialized = React.useRef(false);
  const mapZoomRef = useRef<number | null>(null);

  useEffect(() => {
    if (isInitialized.current) return;
    isInitialized.current = true;

    const initMapData = async () => {
      const coords = await requestLocation();
      if (coords) {
        await loadNearby(coords.latitude, coords.longitude);
      } else {
        await loadNearby();
      }
    };
    initMapData();
  }, [requestLocation, loadNearby]);

  const filteredPlaces = useFilteredPlaces();
  const selectedPlace = places.find((p) => p.id === selectedPlaceId) || null;
  const placeSheet = usePlaceSheet(selectedPlace);
  useOsmPlaceDetails(selectedPlace);
  const mapPins = filteredPlaces.map(toMapPinPlace);
  const targetOuting = targetOutingId ? outings.find((o) => o.id === targetOutingId) || null : null;

  const handleSelectPlace = (place: PlaceItem) => {
    setSelectedPlaceId(place.id);
    setCenterRegion({
      latitude: place.latitude,
      longitude: place.longitude,
      zoomLevel: selectedPlaceZoom(mapZoomRef.current),
    });
  };

  /** In « proposer une activité » mode the place is saved first, then proposed with a day. */
  const handleAddToOuting = async (place: PlaceItem) => {
    if (targetOutingId && targetKind === 'activity') {
      try {
        const placeId = await ensurePlaceExists(place, user?.id);
        setProposalPlace({ id: placeId, name: place.title });
      } catch {
        toast.error("Impossible d'enregistrer ce lieu.", { title: 'Erreur' });
      }
      return;
    }
    setModalPlace(place);
    setIsAddModalVisible(true);
  };

  /** The sheet closes first, so the outing picker is not hidden under it. */
  const handleAddFromSheet = (place: PlaceItem) => {
    placeSheet.close();
    void handleAddToOuting(place);
  };

  const handleActivityProposed = () => {
    const outingId = targetOutingId;
    setProposalPlace(null);
    setTargetOutingId(null);
    toast.success('Activité proposée.');
    if (outingId) router.navigate({ pathname: '/outing/[id]', params: { id: outingId } });
  };

  /** « Nouvelle sortie » : le lieu est enregistré, puis l'assistant s'ouvre autour de lui. */
  const handleCreateOutingWithPlace = async (place: PlaceItem) => {
    const placeId = await ensurePlaceExists(place, user?.id);
    router.push({ pathname: '/outing/create', params: { placeId, placeName: place.title } });
  };

  const handleAddSuccess = () => {
    if (targetOutingId) {
      setTargetOutingId(null);
      router.navigate({ pathname: '/outing/[id]', params: { id: targetOutingId } });
    }
  };

  const handleGetDirections = (place: PlaceItem) => {
    toast.info(`Calcul de l'itinéraire vers ${place.address}...`, { title: 'Itinéraire' });
  };

  return (
    <View style={styles.container}>
      {/* Map View spanning 100% full screen edge-to-edge */}
      <MapViewComponent
        places={mapPins}
        onSelectPlace={handleSelectPlace}
        onRegionChange={loadVisibleArea}
        onTilePlaces={showTilePlaces}
        onZoomChange={(zoom) => {
          mapZoomRef.current = zoom;
        }}
      />

      {/* Header Search & Category Filter Overlay positioned taking safe area into account */}
      <View
        style={[styles.headerOverlay, { top: insets.top + spacing.xs }]}
        pointerEvents="box-none"
      >
        <MapHeaderSearch />

        {/* Targeted Outing Banner */}
        {targetOuting && (
          <TargetOutingBanner
            outingTitle={targetOuting.title}
            kind={targetKind}
            onClear={() => setTargetOutingId(null)}
          />
        )}
      </View>

      {selectedPlace ? (
        <View style={styles.bottomCardOverlay}>
          <PlacePeekCard
            place={selectedPlace}
            onOpen={placeSheet.open}
            onClose={() => setSelectedPlaceId(null)}
          />
        </View>
      ) : null}

      <GooglePlaceSheet
        googlePlaceId={placeSheet.isOpen ? (selectedPlace?.googlePlaceId ?? null) : null}
        placeItemId={selectedPlace?.id}
        onClose={placeSheet.close}
        onAddToOuting={handleAddFromSheet}
        onGetDirections={handleGetDirections}
        isTargetMode={!!targetOutingId}
        targetKind={targetKind}
      />

      <PlaceSheet
        place={placeSheet.isOpen && !selectedPlace?.googlePlaceId ? selectedPlace : null}
        onClose={placeSheet.close}
        onAddToOuting={handleAddFromSheet}
        onGetDirections={handleGetDirections}
        isTargetMode={!!targetOutingId}
        targetKind={targetKind}
      />

      {/* Add Place to Outing Modal */}
      <AddPlaceToOutingModal
        visible={isAddModalVisible}
        place={modalPlace}
        initialOuting={targetOuting}
        targetOutingId={targetOutingId}
        onClose={() => {
          setIsAddModalVisible(false);
          setModalPlace(null);
        }}
        onSuccess={handleAddSuccess}
        onCreateNewOuting={handleCreateOutingWithPlace}
      />

      <ProposePlaceActivityModal
        outingId={proposalPlace ? targetOutingId : null}
        place={proposalPlace}
        onClose={() => setProposalPlace(null)}
        onProposed={handleActivityProposed}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bottomCardOverlay: {
    bottom: spacing.md,
    left: 0,
    position: 'absolute',
    right: 0,
    zIndex: 20,
  },
  container: {
    flex: 1,
  },
  headerOverlay: {
    left: 0,
    position: 'absolute',
    right: 0,
    zIndex: 10,
  },
});
