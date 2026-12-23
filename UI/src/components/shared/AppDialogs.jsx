import React, { useSyncExternalStore } from 'react';
import Dialog from './Dialog';
import Button from './Button';
import { closeDialog, currentDialog, subscribeDialogs } from '../../utils/dialogs';

/** Shows the messages and questions raised with showAlert() / askConfirm(). Mounted once in App. */
export default function AppDialogs() {
  const dialog = useSyncExternalStore(subscribeDialogs, currentDialog);
  if (!dialog) return null;
  const isConfirm = dialog.kind === 'confirm';

  return (
    <Dialog
      isOpen
      onClose={() => closeDialog(false)}
      title={dialog.title}
      maxWidth="420px"
      footer={
        <div className="dialog-footer-actions" style={{ width: '100%', justifyContent: 'flex-end' }}>
          {isConfirm && (
            <Button variant="outline" size="sm" onClick={() => closeDialog(false)}>
              {dialog.cancelText}
            </Button>
          )}
          <Button variant={dialog.danger ? 'danger' : 'primary'} size="sm" onClick={() => closeDialog(true)} autoFocus>
            {isConfirm ? dialog.confirmText : 'OK'}
          </Button>
        </div>
      }
    >
      <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--color-text)', lineHeight: 1.5, overflowWrap: 'anywhere' }}>{dialog.message}</p>
      {dialog.copyText && (
        <input
          readOnly
          value={dialog.copyText}
          aria-label="Text to copy"
          onFocus={(e) => e.target.select()}
          style={{ width: '100%', height: '36px', marginTop: '10px', padding: '0 10px', boxSizing: 'border-box', borderRadius: '4px', border: '1px solid var(--color-border, #ece7de)', fontSize: '0.78rem' }}
        />
      )}
    </Dialog>
  );
}
