import React, { useState } from 'react';
import { TouchableOpacity } from 'react-native';
import { AppText, TextField } from '@/shared/components';
import { makeStyles, opacity } from '@/shared/theme';

const MAX_NOTE_LENGTH = 200;

export interface InvitationNoteProps {
  value: string;
  onChange: (note: string) => void;
  disabled: boolean;
}

/** Optional word to the friends: a quiet link that opens into a field. */
export const InvitationNote: React.FC<InvitationNoteProps> = ({ value, onChange, disabled }) => {
  const styles = useStyles();
  const [isOpened, setIsOpened] = useState(false);

  if (!isOpened && !value) {
    return (
      <TouchableOpacity
        style={styles.link}
        onPress={() => setIsOpened(true)}
        disabled={disabled}
        activeOpacity={opacity.pressed}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        testID="btn-add-note"
      >
        <AppText weight="semibold" style={styles.linkText}>
          Ajouter un mot
        </AppText>
      </TouchableOpacity>
    );
  }

  return (
    <TextField
      tone="onPrimary"
      autoFocus={isOpened}
      placeholder="Ça fait trop longtemps !"
      value={value}
      onChangeText={onChange}
      editable={!disabled}
      maxLength={MAX_NOTE_LENGTH}
      multiline
      minHeight={52}
      accessibilityLabel="Un mot pour tes amis"
      containerStyle={styles.field}
      testID="input-outing-note"
    />
  );
};

const useStyles = makeStyles(({ colors }) => ({
  field: {
    marginBottom: 0,
  },
  link: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    minHeight: 44,
  },
  linkText: {
    color: colors.onPrimary,
    textDecorationLine: 'underline',
  },
}));
