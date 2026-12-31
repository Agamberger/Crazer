import React, { useState } from 'react';
import { PlaceItem } from '@/features/carte/types/carte';
import { ListItem } from '@/shared/components';
import { PlaceInfoButton } from './PlaceInfoButton';
import { PlaceSheet } from './PlaceSheet';

export interface PlaceResultsProps {
  places: ReadonlyArray<PlaceItem>;
  disabled: boolean;
  onPropose: (place: PlaceItem) => void;
}

/** Places found by their name: a tap proposes one, « ⓘ » opens its sheet first. */
export const PlaceResults: React.FC<PlaceResultsProps> = ({ places, disabled, onPropose }) => {
  const [shown, setShown] = useState<PlaceItem | null>(null);
  return (
    <>
      {places.map((place) => (
        <ListItem
          key={place.id}
          title={place.title}
          subtitle={place.address}
          onPress={() => onPropose(place)}
          right={
            <PlaceInfoButton
              name={place.title}
              onPress={() => setShown(place)}
              testID={`idea-info-${place.id}`}
            />
          }
          testID={`idea-place-${place.id}`}
        />
      ))}
      {shown ? (
        <PlaceSheet
          place={shown}
          action={{ title: 'Proposer ce lieu', disabled, onPress: () => onPropose(shown) }}
          onClose={() => setShown(null)}
        />
      ) : null}
    </>
  );
};
