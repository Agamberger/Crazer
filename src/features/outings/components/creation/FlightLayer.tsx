import React from 'react';
import { StyleSheet, View } from 'react-native';
import { TicketFlights } from '../../hooks/useTicketFlights';
import { FlyingChoice } from './FlyingChoice';

/** Above the whole screen: the choices flying to the ticket or back. It never takes a tap. */
export const FlightLayer: React.FC<Pick<TicketFlights, 'flights' | 'layerRef'>> = ({
  flights,
  layerRef,
}) => (
  <View
    ref={layerRef}
    collapsable={false}
    style={styles.layer}
    pointerEvents="none"
    aria-hidden
    importantForAccessibility="no-hide-descendants"
  >
    {flights.map((flight) =>
      flight.path ? <FlyingChoice key={flight.key} flight={flight} path={flight.path} /> : null,
    )}
  </View>
);

const styles = StyleSheet.create({
  layer: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
});
