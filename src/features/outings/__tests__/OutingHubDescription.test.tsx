import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { OutingHubDescription } from '../components/hub/OutingHubDescription';

const onSave = jest.fn();

const renderField = (description: string | null = null, editable = true) =>
  render(<OutingHubDescription description={description} editable={editable} onSave={onSave} />);

const blur = async (field: { props: unknown }) => {
  await act(async () => {
    fireEvent(field as never, 'blur');
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  onSave.mockResolvedValue(true);
});

describe('OutingHubDescription', () => {
  it('enregistre le texte nettoyé quand le champ perd le focus', async () => {
    const { getByTestId } = renderField();
    fireEvent.changeText(getByTestId('hub-description-input'), '  Gare de Lyon  ');
    await blur(getByTestId('hub-description-input'));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith('Gare de Lyon');
  });

  it('garde le texte saisi quand l’enregistrement échoue, et réessaie au blur suivant', async () => {
    onSave.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const { getByTestId } = renderField('Ancienne');
    fireEvent.changeText(getByTestId('hub-description-input'), 'Un long programme');
    await blur(getByTestId('hub-description-input'));
    expect(getByTestId('hub-description-input').props.value).toBe('Un long programme');

    await blur(getByTestId('hub-description-input'));
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(onSave).toHaveBeenLastCalledWith('Un long programme');
  });

  it('enregistre le texte en attente quand le hub se ferme sans blur', () => {
    const { getByTestId, unmount } = renderField('Ancienne');
    fireEvent.changeText(getByTestId('hub-description-input'), 'Nouveau programme');
    unmount();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith('Nouveau programme');
  });

  it('n’envoie rien à la fermeture quand le texte n’a pas changé', () => {
    const { getByTestId, unmount } = renderField('Ancienne');
    fireEvent.changeText(getByTestId('hub-description-input'), 'Ancienne  ');
    unmount();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('n’envoie pas deux fois le même texte (blur puis fermeture)', async () => {
    const { getByTestId, unmount } = renderField();
    fireEvent.changeText(getByTestId('hub-description-input'), 'Gare de Lyon');
    await blur(getByTestId('hub-description-input'));
    unmount();
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('efface la description à la fermeture quand le champ a été vidé', () => {
    const { getByTestId, unmount } = renderField('Ancienne');
    fireEvent.changeText(getByTestId('hub-description-input'), '   ');
    unmount();
    expect(onSave).toHaveBeenCalledWith(null);
  });

  it('ne garde pas d’écriture en attente pour un membre', () => {
    const { unmount } = renderField('Ancienne', false);
    unmount();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('n’écrase pas ce que l’organisateur tape quand l’enregistrement précédent revient', async () => {
    let resolveSave: (saved: boolean) => void = () => undefined;
    onSave.mockReturnValueOnce(new Promise<boolean>((resolve) => (resolveSave = resolve)));
    const { getByTestId, rerender } = renderField();

    fireEvent.changeText(getByTestId('hub-description-input'), 'A');
    await blur(getByTestId('hub-description-input'));
    fireEvent.changeText(getByTestId('hub-description-input'), 'AB');

    await act(async () => {
      resolveSave(true);
    });
    rerender(<OutingHubDescription description="A" editable onSave={onSave} />);

    expect(getByTestId('hub-description-input').props.value).toBe('AB');
  });

  it('prend la description enregistrée ailleurs quand rien n’est en cours de saisie', () => {
    const { getByTestId, rerender } = renderField('A');
    rerender(<OutingHubDescription description="B" editable onSave={onSave} />);
    expect(getByTestId('hub-description-input').props.value).toBe('B');
  });

  it('un membre lit la description, et rien n’est affiché quand elle est vide', () => {
    const filled = renderField('Rendez-vous au métro', false);
    expect(filled.getByTestId('hub-description')).toHaveTextContent('Rendez-vous au métro');
    filled.unmount();

    const empty = renderField(null, false);
    expect(empty.queryByTestId('hub-description')).toBeNull();
    expect(empty.toJSON()).toBeNull();
  });
});
