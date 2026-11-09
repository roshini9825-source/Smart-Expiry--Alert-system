import Modal from './Modal.jsx';

export default function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Delete',
  confirmVariant = 'danger',
  confirmDisabled = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal title={title} onClose={onCancel} size="sm">
      <div className="modal-body">
        <p className="confirm-text">{message}</p>
      </div>
      <div className="modal-foot">
        <button className="btn btn-ghost" onClick={onCancel} data-autofocus>
          Cancel
        </button>
        <button className={`btn btn-${confirmVariant}`} onClick={onConfirm} disabled={confirmDisabled}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

