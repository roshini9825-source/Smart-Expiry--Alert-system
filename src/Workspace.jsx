import { useCallback, useMemo, useState } from 'react';
import Sidebar from './components/Sidebar.jsx';
import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import ProductForm from './components/ProductForm.jsx';
import ProductDetails from './components/ProductDetails.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import ScanModal from './components/ScanModal.jsx';
import ToastHost from './components/Toast.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Products from './pages/Products.jsx';
import Notifications from './pages/Notifications.jsx';
import CalendarPage from './pages/CalendarPage.jsx';
import { useProducts } from './hooks/useProducts.js';
import { useToday } from './hooks/useToday.js';
import { useHashRoute } from './hooks/useHashRoute.js';
import { useToasts } from './hooks/useToasts.js';
import { useNotifications } from './hooks/useNotifications.js';
import { enrich } from './utils/expiry.js';
import { downloadCSV } from './utils/csv.js';

export default function Workspace({ user, onLogout, theme, toggleTheme }) {
  const route = useHashRoute();
  const now = useToday();
  const { products, loading, loadError, reload, addProduct, updateProduct, deleteProduct, loadSamples, removeSamples } = useProducts();
  const items = useMemo(() => products.map((p) => enrich(p, now)), [products, now]);
  const notif = useNotifications(items, user.id);
  const { toasts, push, dismiss } = useToasts();

  const [menuOpen, setMenuOpen] = useState(false);
  const [sampleActionBusy, setSampleActionBusy] = useState(false);
  // modal: null | { type: 'form', id?, prefill? } | { type: 'details', id } | { type: 'delete', id } | { type: 'scan' }
  const [modal, setModal] = useState(null);
  const closeModal = useCallback(() => setModal(null), []);

  const target = modal && modal.id ? items.find((p) => p.id === modal.id) : null;

  const openAdd = () => setModal({ type: 'form' });
  const openLoadSamples = () => setModal({ type: 'load-samples' });
  const openRemoveSamples = () => setModal({ type: 'remove-samples' });
  const openScan = () => setModal({ type: 'scan' });
  const openView = (p) => setModal({ type: 'details', id: p.id });
  const openEdit = (p) => setModal({ type: 'form', id: p.id });
  const openDelete = (p) => setModal({ type: 'delete', id: p.id });

  const handleSave = async (data) => {
    try {
      if (target && modal.type === 'form') {
        await updateProduct(target.id, data);
        push(`“${data.name}” was updated.`);
      } else {
        await addProduct(data);
        push(`“${data.name}” was added.`);
      }
      closeModal();
    } catch (err) {
      push(err.message || 'Could not save the product.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!target) return;
    try {
      await deleteProduct(target.id);
      push(`“${target.name}” was deleted.`);
      closeModal();
    } catch (err) {
      push(err.message || 'Could not delete the product.', 'error');
    }
  };

  const handleExport = (list) => {
    try {
      downloadCSV(list);
      push(`Exported ${list.length} product${list.length === 1 ? '' : 's'} to CSV.`);
    } catch (err) {
      console.error(err);
      push('Could not export the CSV file.', 'error');
    }
  };

  const handleSamples = async () => {
    if (sampleActionBusy) return;
    setSampleActionBusy(true);
    try {
      const result = await loadSamples(now);
      push(result.alreadyLoaded ? 'Sample data is already loaded.' : 'Sample products loaded.');
      closeModal();
    } catch (err) {
      push(err.message || 'Could not load sample data.', 'error');
    } finally {
      setSampleActionBusy(false);
    }
  };

  const handleRemoveSamples = async () => {
    if (sampleActionBusy) return;
    setSampleActionBusy(true);
    try {
      const deleted = await removeSamples();
      push(`Removed ${deleted} sample product${deleted === 1 ? '' : 's'}.`);
      closeModal();
    } catch (err) {
      push(err.message || 'Could not remove sample data.', 'error');
    } finally {
      setSampleActionBusy(false);
    }
  };

  const page = route.page;

  let content;
  if (loading) {
    content = (
      <div className="loading" role="status">
        <span className="spinner" /> Loading your products…
      </div>
    );
  } else if (loadError) {
    content = (
      <div className="card">
        <div className="empty">
          <h3>Could not load your products</h3>
          <p>{loadError}</p>
          <div className="empty-actions">
            <button className="btn btn-primary" onClick={reload}>Try again</button>
          </div>
        </div>
      </div>
    );
  } else if (page === 'dashboard') {
    content = <Dashboard items={items} onAdd={openAdd} onView={openView} onLoadSamples={openLoadSamples} onRemoveSamples={openRemoveSamples} />;
  } else if (page === 'products') {
    content = (
      <Products
        items={items}
        initialStatus={route.params.status}
        onAdd={openAdd}
        onView={openView}
        onEdit={openEdit}
        onDelete={openDelete}
        onExport={handleExport}
        onLoadSamples={openLoadSamples}
      />
    );
  } else if (page === 'notifications') {
    content = <Notifications notif={notif} onOpenProduct={(id) => setModal({ type: 'details', id })} />;
  } else {
    content = <CalendarPage items={items} now={now} onView={openView} />;
  }

  return (
    <div className="app">
      <a className="skip-link" href="#main">Skip to main content</a>
      <Sidebar current={page} open={menuOpen} unreadCount={notif.unreadCount} onNavigate={() => setMenuOpen(false)} user={user} onLogout={onLogout} />
      {menuOpen && <div className="scrim" onClick={() => setMenuOpen(false)} aria-hidden="true" />}

      <div className="main-col">
        <Header
          page={page}
          theme={theme}
          onToggleTheme={toggleTheme}
          onMenu={() => setMenuOpen(true)}
          onAdd={openAdd}
          onScan={openScan}
          unreadCount={notif.unreadCount}
        />
        <main id="main" key={page} className="page" tabIndex={-1}>
          {content}
        </main>
        <Footer />
      </div>

      {modal?.type === 'scan' && (
        <ScanModal onClose={closeModal} onResult={(prefill) => setModal({ type: 'form', prefill })} />
      )}
      {modal?.type === 'form' && (modal.id ? target : true) && (
        <ProductForm
          product={target || null}
          prefill={modal.prefill}
          onSave={handleSave}
          onClose={closeModal}
          onScan={openScan}
        />
      )}
      {modal?.type === 'details' && target && (
        <ProductDetails product={target} onClose={closeModal} onEdit={() => openEdit(target)} onDelete={() => openDelete(target)} />
      )}
      {modal?.type === 'delete' && target && (
        <ConfirmDialog
          title="Delete product?"
          message={`Are you sure you want to delete “${target.name}”? This cannot be undone.`}
          onConfirm={handleDelete}
          onCancel={closeModal}
        />
      )}
      {modal?.type === 'load-samples' && (
        <ConfirmDialog
          title="Load sample data?"
          message="Clearly marked demo products will be added to your account. Your actual products will not be changed."
          confirmLabel="Load Sample Data"
          confirmVariant="primary"
          confirmDisabled={sampleActionBusy}
          onConfirm={handleSamples}
          onCancel={closeModal}
        />
      )}
      {modal?.type === 'remove-samples' && (
        <ConfirmDialog
          title="Remove sample data?"
          message="Only demo products will be removed. Your actual products will not be affected."
          confirmLabel="Remove Sample Data"
          confirmDisabled={sampleActionBusy}
          onConfirm={handleRemoveSamples}
          onCancel={closeModal}
        />
      )}

      <ToastHost toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}

