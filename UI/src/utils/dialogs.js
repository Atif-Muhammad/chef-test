// App-styled replacements for window.alert / confirm. <AppDialogs /> (mounted in App) shows them one at a time.
let queue = [];
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export const subscribeDialogs = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const currentDialog = () => queue[0] || null;

const open = (dialog) =>
  new Promise((resolve) => {
    queue = [...queue, { ...dialog, resolve }];
    emit();
  });

export function closeDialog(result) {
  const [first, ...rest] = queue;
  queue = rest;
  emit();
  first?.resolve(result);
}

/** Message with an OK button. `copyText` adds a field to copy from by hand. */
export const showAlert = (message, { title = 'Something went wrong', copyText = '' } = {}) =>
  open({ kind: 'alert', message, title, copyText });

/** Resolves true when confirmed, false when cancelled or closed. */
export const askConfirm = (message, { title = 'Please confirm', confirmText = 'Confirm', cancelText = 'Cancel', danger = false } = {}) =>
  open({ kind: 'confirm', message, title, confirmText, cancelText, danger });
