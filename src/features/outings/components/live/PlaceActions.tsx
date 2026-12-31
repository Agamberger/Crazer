import React, { useState } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { Button } from '@/shared/components';
import { OutingPlace } from '../../types/thread';
import { openDirections } from '../../utils/openDirections';
import { PlaceSheet } from '../thread/PlaceSheet';

export interface PlaceActionsProps {
  place: OutingPlace | null;
  /** Link to the maps app; `null` when nobody has to go there any more. */
  directions: string | null;
  /** Style of each button, laid out by the row they are in. */
  style?: StyleProp<ViewStyle>;
}

/** « Itinéraire » and « Voir la fiche » of the place of a step. */
export const PlaceActions: React.FC<PlaceActionsProps> = ({ place, directions, style }) => {
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const venue = place?.isPublic ? place : null;
  return (
    <>
      {directions ? (
        <Button
          title="Itinéraire"
          leftIcon="navigate"
          variant="outline"
          onPress={() => openDirections(directions)}
          style={style}
          testID="btn-directions"
        />
      ) : null}
      {venue ? (
        <Button
          title="Voir la fiche"
          leftIcon="information-circle-outline"
          variant="outline"
          onPress={() => setIsSheetOpen(true)}
          style={style}
          testID="btn-place-info"
        />
      ) : null}
      {venue && isSheetOpen ? (
        <PlaceSheet place={venue} directions={directions} onClose={() => setIsSheetOpen(false)} />
      ) : null}
    </>
  );
};
