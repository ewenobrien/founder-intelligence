import type { Blocker } from 'react-router-dom';
import { ConfirmDialog } from './ui';

export function UnsavedDialog({ blocker }: { blocker: Blocker }) {
  return (
    <ConfirmDialog
      open={blocker.state === 'blocked'}
      title="Discard unsaved changes?"
      confirmLabel="Discard changes"
      cancelLabel="Keep editing"
      danger
      onConfirm={() => blocker.state === 'blocked' && blocker.proceed()}
      onCancel={() => blocker.state === 'blocked' && blocker.reset()}
    >
      <p>You have changes that haven’t been saved. If you leave now they’ll be lost.</p>
    </ConfirmDialog>
  );
}
