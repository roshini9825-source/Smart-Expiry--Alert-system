// Barcode decoding with ZXing (works in every modern browser, unlike the native BarcodeDetector API).
// The library is loaded on demand so it does not slow down the first page load.

async function makeReader() {
  const z = await import('@zxing/library');
  const hints = new Map();
  hints.set(z.DecodeHintType.POSSIBLE_FORMATS, [
    z.BarcodeFormat.EAN_13,
    z.BarcodeFormat.EAN_8,
    z.BarcodeFormat.UPC_A,
    z.BarcodeFormat.UPC_E,
    z.BarcodeFormat.CODE_128,
    z.BarcodeFormat.CODE_39,
    z.BarcodeFormat.ITF,
  ]);
  hints.set(z.DecodeHintType.TRY_HARDER, true);
  return new z.BrowserMultiFormatReader(hints, 250);
}

/** Decodes a barcode from an image file. Resolves to the code text, or null when no barcode is found. */
export async function decodeBarcodeFromBlob(blob) {
  const reader = await makeReader();
  const url = URL.createObjectURL(blob);
  try {
    const result = await reader.decodeFromImageUrl(url);
    return result.getText();
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
    reader.reset();
  }
}

/**
 * Starts the camera in `videoEl` and calls `onCode(text)` whenever a barcode is read.
 * Resolves to a stop() function that releases the camera.
 */
export async function startCameraScan(videoEl, onCode) {
  const reader = await makeReader();
  await reader.decodeFromConstraints({ video: { facingMode: { ideal: 'environment' } } }, videoEl, (result) => {
    if (result) onCode(result.getText());
  });
  return () => reader.reset();
}

export function cameraErrorMessage(err) {
  const name = err && err.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Camera permission was denied. Allow camera access in your browser, or upload a photo instead.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No camera was found on this device. Upload a photo of the barcode instead.';
  if (name === 'NotReadableError') return 'The camera is being used by another app. Close it and try again.';
  return 'Could not start the camera. Upload a photo of the barcode instead.';
}

