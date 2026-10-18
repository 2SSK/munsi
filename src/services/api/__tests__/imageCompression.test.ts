import {
  compressReceiptImage,
  isCompressibleImage,
  resizeTarget,
  RECEIPT_JPEG_QUALITY,
  type ImageManipulatorLike,
} from '../imageCompression';

describe('resizeTarget', () => {
  it('leaves images that already fit alone (never upscales)', () => {
    expect(resizeTarget(1600, 1200)).toBeNull();
    expect(resizeTarget(800, 600)).toBeNull();
  });

  it('caps the long side at 1600px, keeping the aspect ratio', () => {
    expect(resizeTarget(4032, 3024)).toEqual({ width: 1600 });
    expect(resizeTarget(3024, 4032)).toEqual({ height: 1600 });
  });

  it('ignores unknown dimensions', () => {
    expect(resizeTarget(0, 0)).toBeNull();
  });
});

describe('isCompressibleImage', () => {
  it('compresses photos, not PDFs', () => {
    expect(isCompressibleImage('file:///x/receipt.JPG')).toBe(true);
    expect(isCompressibleImage('file:///x/photo.heic')).toBe(true);
    expect(isCompressibleImage('file:///x/ImagePicker/ABC')).toBe(true);
    expect(isCompressibleImage('file:///x/bill.pdf')).toBe(false);
  });
});

function fakeManipulator(width: number, height: number) {
  const resize = jest.fn();
  const saveAsync = jest.fn(async () => ({ uri: 'file:///cache/compressed.jpg' }));
  let current = { width, height };
  const manipulator: ImageManipulatorLike = {
    manipulate: jest.fn(() => ({
      resize: (size: { width?: number | null; height?: number | null }) => {
        resize(size);
        const scale = size.width ? size.width / current.width : (size.height ?? current.height) / current.height;
        current = { width: Math.round(current.width * scale), height: Math.round(current.height * scale) };
      },
      renderAsync: async () => ({ ...current, saveAsync }),
    })),
  };
  return { manipulator, resize, saveAsync };
}

describe('compressReceiptImage', () => {
  it('downscales a large photo and re-encodes it as JPEG ~0.7', async () => {
    const { manipulator, resize, saveAsync } = fakeManipulator(4032, 3024);
    await expect(compressReceiptImage('file:///x/big.jpg', manipulator)).resolves.toBe(
      'file:///cache/compressed.jpg'
    );
    expect(resize).toHaveBeenCalledWith({ width: 1600 });
    expect(saveAsync).toHaveBeenCalledWith({ compress: RECEIPT_JPEG_QUALITY, format: 'jpeg' });
  });

  it('re-encodes without resizing when the photo already fits', async () => {
    const { manipulator, resize, saveAsync } = fakeManipulator(1200, 900);
    await compressReceiptImage('file:///x/small.png', manipulator);
    expect(resize).not.toHaveBeenCalled();
    expect(saveAsync).toHaveBeenCalled();
  });

  it('passes PDFs through untouched', async () => {
    const { manipulator } = fakeManipulator(1, 1);
    await expect(compressReceiptImage('file:///x/bill.pdf', manipulator)).resolves.toBe('file:///x/bill.pdf');
    expect(manipulator.manipulate).not.toHaveBeenCalled();
  });

  it('falls back to the original when the manipulator fails', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const broken: ImageManipulatorLike = {
      manipulate: () => {
        throw new Error('native module missing');
      },
    };
    await expect(compressReceiptImage('file:///x/a.jpg', broken)).resolves.toBe('file:///x/a.jpg');
    warn.mockRestore();
  });
});
