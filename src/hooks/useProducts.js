import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { buildSampleProducts } from '../utils/sampleData.js';

/** Products for the signed-in user, stored on the server. Mutations are async and throw on failure. */
export function useProducts() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError('');
    api
      .listProducts()
      .then((list) => !cancelled && setProducts(list))
      .catch((err) => !cancelled && setLoadError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const reload = useCallback(() => setAttempt((a) => a + 1), []);

  const addProduct = useCallback(async (data) => {
    const created = await api.createProduct(data);
    setProducts((prev) => [...prev, created]);
  }, []);

  const updateProduct = useCallback(async (id, data) => {
    const updated = await api.updateProduct(id, data);
    setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
  }, []);

  const deleteProduct = useCallback(async (id) => {
    await api.deleteProduct(id);
    setProducts((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const loadSamples = useCallback(async (now) => {
    const result = await api.loadSampleProducts(buildSampleProducts(now));
    setProducts((prev) => [...prev.filter((product) => !product.isSample), ...result.products]);
    return result;
  }, []);

  const removeSamples = useCallback(async () => {
    const result = await api.removeSampleProducts();
    setProducts((prev) => prev.filter((product) => !product.isSample));
    return result.deleted;
  }, []);

  return { products, loading, loadError, reload, addProduct, updateProduct, deleteProduct, loadSamples, removeSamples };
}

