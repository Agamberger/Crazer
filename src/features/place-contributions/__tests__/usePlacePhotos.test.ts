import { act, renderHook, waitFor } from '@testing-library/react-native';
import { usePlacePhotos } from '../hooks/usePlacePhotos';
import { pickPhoto, preparePhoto } from '../services/photoProcessing';
import { uploadPlacePhoto } from '../services/photoUploadService';
import { placeContributionsService } from '../services/placeContributionsService';
import { PlacePhoto } from '../types/contributions';

jest.mock('../services/photoProcessing', () => ({
  pickPhoto: jest.fn(),
  preparePhoto: jest.fn(),
}));
jest.mock('../services/photoUploadService', () => ({ uploadPlacePhoto: jest.fn() }));
jest.mock('../services/placeContributionsService', () => ({
  placeContributionsService: {
    fetchPhotos: jest.fn(),
    createPhotoUrls: jest.fn(),
    fetchUploaderNames: jest.fn(),
  },
}));

const service = placeContributionsService as jest.Mocked<typeof placeContributionsService>;
const mockUpload = uploadPlacePhoto as jest.Mock;

const photoOf = (id: string, placeId: string): PlacePhoto => ({
  id,
  placeId,
  uploadedBy: 'alice',
  storagePath: `${placeId}/${id}.jpg`,
  thumbnailPath: `${placeId}/${id}_thumb.jpg`,
  width: 10,
  height: 10,
  isHidden: false,
  createdAt: 't',
});

describe('usePlacePhotos', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    service.createPhotoUrls.mockResolvedValue({});
    service.fetchUploaderNames.mockResolvedValue({});
    (pickPhoto as jest.Mock).mockResolvedValue({ uri: 'file://a.jpg', width: 10, height: 10 });
    (preparePhoto as jest.Mock).mockResolvedValue({
      full: { uri: 'f', width: 10, height: 10 },
      thumbnail: { uri: 't', width: 5, height: 5 },
    });
  });

  it('clears the photos of the previous place while the next one loads', async () => {
    service.fetchPhotos.mockResolvedValueOnce([photoOf('a1', 'A')]);
    const { result, rerender } = renderHook(
      ({ placeId }: { placeId: string }) => usePlacePhotos({ placeId, resolvePlaceId: jest.fn() }),
      { initialProps: { placeId: 'A' } },
    );
    await waitFor(() => expect(result.current.photos).toHaveLength(1));

    service.fetchPhotos.mockReturnValueOnce(new Promise(() => undefined));
    rerender({ placeId: 'B' });

    expect(result.current.photos).toEqual([]);
  });

  it('does not add a photo to another place shown while it was uploading', async () => {
    service.fetchPhotos.mockResolvedValue([]);
    let finishUpload: (photo: PlacePhoto) => void = () => undefined;
    mockUpload.mockReturnValue(
      new Promise<PlacePhoto>((resolve) => {
        finishUpload = resolve;
      }),
    );
    const { result, rerender } = renderHook(
      ({ placeId }: { placeId: string }) => usePlacePhotos({ placeId, resolvePlaceId: jest.fn() }),
      { initialProps: { placeId: 'A' } },
    );

    let added: Promise<boolean> = Promise.resolve(false);
    act(() => {
      added = result.current.addPhoto('library');
    });
    await waitFor(() => expect(mockUpload).toHaveBeenCalledWith('A', expect.anything()));
    rerender({ placeId: 'B' });
    await act(async () => {
      finishUpload(photoOf('a2', 'A'));
      await added;
    });

    expect(result.current.photos).toEqual([]);
    expect(service.fetchPhotos).toHaveBeenLastCalledWith('B');
  });
});
