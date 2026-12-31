import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar } from '@/shared/components';
import { radii } from '@/shared/theme';
import { TicketPerson } from '../types/creation';
import { faceColor } from '../utils/illustrationUtils';

export interface FaceStackProps {
  people: ReadonlyArray<TicketPerson>;
  size: number;
  /** The other faces are left out. */
  max: number;
  /** Color behind the faces, which separates them. */
  ringColor: string;
}

/** Faces over one another, hidden when there is nobody. */
export const FaceStack: React.FC<FaceStackProps> = ({ people, size, max, ringColor }) => {
  if (people.length === 0) return null;
  const ringWidth = size > 32 ? 3 : 2;
  const overlap = Math.round(size / 5);
  return (
    <View style={styles.faces}>
      {people.slice(0, max).map(({ id, name, avatarUrl }, index) => (
        <View
          key={id}
          style={[
            styles.ring,
            { borderColor: ringColor, borderWidth: ringWidth },
            index > 0 && { marginLeft: -overlap },
          ]}
        >
          <Avatar name={name} imageUrl={avatarUrl} size={size} tint={faceColor(id)} />
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  faces: {
    flexDirection: 'row',
  },
  ring: {
    borderRadius: radii.full,
  },
});
