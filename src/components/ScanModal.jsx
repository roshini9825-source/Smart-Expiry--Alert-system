import { useEffect, useRef, useState } from 'react';
import Modal from './Modal.jsx';
import Icon from './Icon.jsx';
import { api } from '../services/api.js';
import { fileToResizedJpeg, blobToBase64 } from '../utils/image.js';
import { cameraErrorMessage, decodeBarcodeFromBlob, startCameraScan } from '../utils/barcode.js';
import { readDatesFromImage } from '../utils/ocr.js';
import { lookupBarcode } from '../utils/barcodelookup.js';

function detectBarcodeCategory(name = '', brand = '', apiCategory = '') {
  const text = `${name} ${brand}`.toLowerCase();
  const api = String(apiCategory || '').trim().toLowerCase();

  const categories = {
    medicine: 'Medicine',
    cosmetic: 'Cosmetic',
    cosmetics: 'Cosmetic',
    beauty: 'Cosmetic',
    food: 'Food',
    beverages: 'Beverages',
    beverage: 'Beverages',
    grocery: 'Grocery',
    'personal care': 'Personal Care',
    household: 'Household',
    electronics: 'Electronics',
    'baby products': 'Baby Products',
  };

  if (api && api !== 'general' && categories[api]) {
    return categories[api];
  }

  if (/\b(tablet|capsule|paracetamol|ibuprofen|syrup|antibiotic|medicine)\b/.test(text))
    return 'Medicine';

  if (/\b(baby|infant|diaper|nappy)\b/.test(text))
    return 'Baby Products';

  if (/\b(shampoo|soap|toothpaste|toothbrush|conditioner|deodorant|body wash)\b/.test(text))
    return 'Personal Care';

  if (/\b(lipstick|lip balm|mascara|foundation|moisturizer|face cream|sunscreen|perfume)\b/.test(text))
    return 'Cosmetic';

  if (/\b(juice|milk|water|coffee|tea|soft drink)\b/.test(text))
    return 'Beverages';

  if (/\b(biscuit|cookie|chocolate|snack|bread|rice|noodles|pasta|cereal|chips)\b/.test(text))
    return 'Food';

  if (/\b(detergent|dishwash|cleaner|washing powder)\b/.test(text))
    return 'Household';

  if (/\b(battery|charger|headphone|cable)\b/.test(text))
    return 'Electronics';

  return apiCategory && api !== 'general' ? apiCategory : 'General';
}


/**
 * Scan a barcode (camera, photo or typed) or identify a product from a photo.
 * Calls onResult(prefill) when something was found; the product form then opens pre-filled.
 */
export default function ScanModal({ onResult, onClose }) {
  const [tab, setTab] = useState('barcode');
  const [cameraOn, setCameraOn] = useState(false);
  const [busy, setBusy] = useState('');
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const [manual, setManual] = useState('');
  const [preview, setPreview] = useState('');
  const [retryBlob, setRetryBlob] = useState(null);
  const videoRef = useRef(null);
  const alive = useRef(true);
  const resultRef = useRef(onResult);
  

  useEffect(() => {
    resultRef.current = onResult;
  });
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  /* ---------- barcode lookup ---------- */
  
  const lookup = async (code) => {
    setError('');
    setBusy(`Looking up barcode ${code}…`);

    try {
      const result = await lookupBarcode(code, {
        // First check products already saved in the app
        findByBarcode: async (barcode) => {
          const products = await api.listProducts();

          return products.find(
            (product) =>
              String(product.barcode || '').replace(/\s/g, '') === barcode
          ) || null;
        },

        // Then check the backend barcode API
        lookupBarcode: async (barcode) => {
          const response = await api.barcode(barcode);

          if (!response?.found) return null;

          return {
            name: response.name,
            brand: response.brand || '',
            category: response.category || 'General',
          };
        },
      });

      if (!alive.current) return;
      if (result.status === 'found' || result.status === 'existing') {
        const product = result.product || {};

        const name = product.name || product.product_name || '';
        const brand = product.brand || product.brands || '';
        const rawCategory = product.category || product.categories || '';

        const category = detectBarcodeCategory(
          name,
          brand,
          rawCategory
        );

        resultRef.current({
          name,
          brand,
          category,
          barcode: code,
          note: `Barcode ${code} found. Please check the details and add quantity and expiry date.`,
        });
      } else {
        resultRef.current({
          barcode: code,
          note: `Barcode ${code} was not found. Please enter product details manually.`,
        });
      }

      
      
    } catch (err) {
      if (alive.current) {
        setError(err.message || 'Barcode lookup failed.');
        setBusy('');
      }
    }
 };

 

  /* ---------- live camera ---------- */
  useEffect(() => {
    if (!cameraOn) return undefined;
    let cancelled = false;
    let stop = null;
    (async () => {
      try {
        stop = await startCameraScan(videoRef.current, (code) => {
          if (cancelled) return;
          cancelled = true;
          setCameraOn(false);
          lookup(code);
        });
        if (cancelled && stop) stop();
      } catch (err) {
        if (!cancelled && alive.current) {
          setError(cameraErrorMessage(err));
          setCameraOn(false);
        }
      }
    })();
    return () => {
      cancelled = true;
      if (stop) stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraOn]);

  const startCamera = () => {
    setError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('The camera needs a secure page (localhost or HTTPS) and a supported browser. Upload a photo instead.');
      return;
    }
    setCameraOn(true);
  };

  const changeTab = (next) => {
    setCameraOn(false);
    setError('');
    setTab(next);
  };

  /* ---------- barcode from an uploaded photo ---------- */
  const onBarcodeFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setBusy('Reading barcode…');
    try {
      const blob = await fileToResizedJpeg(file, 1600);
      const code = await decodeBarcodeFromBlob(blob);
      if (!alive.current) return;
      if (!code) {
        setError('No barcode could be read from this photo. Make sure the barcode is sharp and fills the picture, or type the number below.');
        setBusy('');
        return;
      }
      await lookup(code);
    } catch (err) {
      if (alive.current) {
        setError(err.message || 'Could not read this image.');
        setBusy('');
      }
    }
  };

  const onManual = (e) => {
    e.preventDefault();
    const code = manual.replace(/\s+/g, '');
    if (!/^\d{6,14}$/.test(code)) {
      setError('A barcode is 6 to 14 digits (usually 13). Check the number under the bars.');
      return;
    }
    lookup(code);
  };

  /* ---------- photo identification ---------- */
  const runOcr = async (blob) => {
    setBusy('Reading text from the photo (this can take a few seconds)…');
    setProgress(0);
    try {
      const { expiryDate, manufacturingDate } = await readDatesFromImage(blob, (p) => alive.current && setProgress(p));
      if (!alive.current) return;
      if (!expiryDate && !manufacturingDate) {
        setError('No dates could be read. Try a sharper, well-lit photo of the EXP / MFG print, or enter the details yourself.');
        setBusy('');
        setProgress(null);
        return;
      }
      resultRef.current({
        expiryDate,
        manufacturingDate,
        note: 'Dates were read from your photo with on-device text recognition. Please check them and add the product name and brand.',
      });
    } catch {
      if (alive.current) {
        setError('Text recognition could not run. Check your internet connection (it downloads a language file the first time) or enter the details yourself.');
        setBusy('');
        setProgress(null);
      }
    }
  };

  const identify = async (blob) => {
    setError('');
    setRetryBlob(null);
    setBusy('Identifying the product…');
    try {
      const data = await api.identify(await blobToBase64(blob), 'image/jpeg');
      if (!alive.current) return;
      if (!data.name && !data.expiryDate && !data.brand) {
        setError('The product could not be identified from this photo. Try a clearer photo of the label.');
        setBusy('');
        setRetryBlob(blob);
        return;
      }
      resultRef.current({
        name: data.name,
        brand: data.brand,
        category: data.category,
        expiryDate: data.expiryDate,
        manufacturingDate: data.manufacturingDate,
        note: `Identified from your photo by AI (${data.confidence} confidence)${data.notes ? ` – ${data.notes}` : ''}. Please check every field before saving.`,
      });
    } catch (err) {
      if (!alive.current) return;
      if (err.code === 'not_configured') {
        await runOcr(blob); // no AI key on the server – fall back to on-device OCR
        return;
      }
      setError(err.message);
      setBusy('');
      setRetryBlob(blob);
    }
  };

  const onPhotoFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setBusy('Preparing photo…');
    try {
      const blob = await fileToResizedJpeg(file, 1600);
      if (!alive.current) return;
      setPreview(URL.createObjectURL(blob));
      await identify(blob);
    } catch (err) {
      if (alive.current) {
        setError(err.message || 'Could not read this image.');
        setBusy('');
      }
    }
  };

  return (
    <Modal title="Scan or identify a product" onClose={onClose}>
      <div className="modal-body scan">
        <div className="auth-switch" role="tablist" aria-label="Scan method">
          <button role="tab" type="button" aria-selected={tab === 'barcode'} className={tab === 'barcode' ? 'active' : ''} onClick={() => changeTab('barcode')} disabled={Boolean(busy)}>
            <Icon name="barcode" size={18} /> Barcode
          </button>
          <button role="tab" type="button" aria-selected={tab === 'photo'} className={tab === 'photo' ? 'active' : ''} onClick={() => changeTab('photo')} disabled={Boolean(busy)}>
            <Icon name="camera" size={18} /> Photo
          </button>
        </div>

        {error && (
          <p className="notice notice-error" role="alert">
            <Icon name="alert" size={18} /> {error}
          </p>
        )}

        {busy ? (
          <div className="scan-busy" role="status">
            <span className="spinner" />
            <span>{busy}</span>
            {progress !== null && (
              <span className="progress" aria-label={`${progress}%`}>
                <span style={{ width: `${progress}%` }} />
              </span>
            )}
          </div>
        ) : tab === 'barcode' ? (
          <div className="scan-section">
            {cameraOn ? (
              <div className="viewfinder">
                <video ref={videoRef} playsInline muted autoPlay />
                <span className="aim" aria-hidden="true" />
                <p>Point the camera at the barcode and hold steady.</p>
              </div>
            ) : (
              <p className="muted">Scan the barcode on the pack to fill in the name and brand automatically.</p>
            )}
            <div className="btn-row">
              {cameraOn ? (
                <button type="button" className="btn btn-ghost" onClick={() => setCameraOn(false)}>
                  Stop camera
                </button>
              ) : (
                <button type="button" className="btn btn-primary" onClick={startCamera} data-autofocus>
                  <Icon name="camera" size={18} /> Use camera
                </button>
              )}
              <label className="btn btn-ghost file-btn">
                <Icon name="upload" size={18} /> Upload barcode photo
                <input type="file" accept="image/*" onChange={onBarcodeFile} />
              </label>
            </div>
            <form className="manual" onSubmit={onManual}>
              <label htmlFor="scan-manual">Or type the barcode number</label>
              <div className="btn-row nowrap">
                <input id="scan-manual" className="input" inputMode="numeric" autoComplete="off" placeholder="e.g. 8901234567890" value={manual} onChange={(e) => setManual(e.target.value)} />
                <button type="submit" className="btn btn-ghost">Look up</button>
              </div>
            </form>
          </div>
        ) : (
          <div className="scan-section">
            <p className="muted">
              Take or upload a clear photo of the package showing the product name and the <strong>EXP</strong> date. The product name, brand and dates are read automatically – you can check everything before saving.
            </p>
            {preview && <img className="scan-preview" src={preview} alt="Your selected product photo" />}
            <div className="btn-row">
              <label className="btn btn-primary file-btn">
                <Icon name="camera" size={18} /> Take or upload photo
                <input type="file" accept="image/*" capture="environment" onChange={onPhotoFile} data-autofocus />
              </label>
              {retryBlob && (
                <button type="button" className="btn btn-ghost" onClick={() => runOcr(retryBlob)}>
                  Read dates only (on-device)
                </button>
              )}
            </div>
          </div>
        )}
      </div>
      <div className="modal-foot">
        <button type="button" className="btn btn-ghost" onClick={() => onResult({})}>
          Skip – enter manually
        </button>
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Modal>
  );
}

