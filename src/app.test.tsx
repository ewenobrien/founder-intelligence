// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { StoreProvider } from './store';
import { App } from './App';
import { openIndexedDbStorage } from './storage/idb';

beforeAll(() => {
  // jsdom lacks <dialog> modal support.
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) { this.removeAttribute('open'); };
  window.scrollTo = () => undefined;
});

let factory: IDBFactory;
beforeEach(() => {
  factory = new IDBFactory();
  window.location.hash = '#/';
});
afterEach(cleanup);

async function mount() {
  const storage = await openIndexedDbStorage(factory);
  return render(
    <StoreProvider storage={storage}>
      <App />
    </StoreProvider>,
  );
}

describe('core flows', () => {
  it('add book → add notes → progress → search → edit → delete → persistence', async () => {
    const user = userEvent.setup();
    const view = await mount();

    // first-run empty state
    expect(await screen.findByText(/Welcome to Founder Intelligence/)).toBeTruthy();

    // add a book with 4 chapters
    await user.click(screen.getAllByRole('link', { name: /add your first book/i })[0]);
    await user.type(await screen.findByLabelText(/^Title/), 'The Thinking Machine');
    await user.type(screen.getByLabelText('Author'), 'Stephen Witt');
    await user.type(screen.getByLabelText('Total chapters'), '4');
    await user.click(screen.getByRole('button', { name: 'Add book' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'The Thinking Machine' })).toBeTruthy();
    expect(screen.getByText('0 of 4 chapters read')).toBeTruthy();

    // add a note to a To Read book → offered status change, not silent
    await user.click(screen.getByRole('link', { name: /add chapter note/i }));
    expect(await screen.findByText(/is marked/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Save note' }));
    expect(await screen.findByText(/Add a chapter label/)).toBeTruthy(); // required label

    await user.type(screen.getByLabelText(/^Chapter \*/), 'Chapter 1');
    await user.selectOptions(screen.getByLabelText('Chapter status'), 'Read');
    await user.type(screen.getByLabelText('Key lessons'), 'Line one\nLine two');
    await user.type(screen.getByLabelText('Potential opportunities'), 'Cheaper inference hardware');
    await user.click(screen.getByRole('button', { name: 'Mark as Reading' }));
    await user.click(screen.getByRole('button', { name: 'Save note' }));
    expect(await screen.findByText('✓ Saved')).toBeTruthy();

    // second note, same chapter (duplicates allowed, counted once for progress)
    await user.click(screen.getByRole('link', { name: 'Close' }));
    await user.click((await screen.findAllByRole('link', { name: 'The Thinking Machine' }))[0]);
    await user.click(await screen.findByRole('link', { name: /add chapter note/i }));
    await user.type(await screen.findByLabelText(/^Chapter \*/), 'chapter 1');
    await user.selectOptions(screen.getByLabelText('Chapter status'), 'Read');
    await user.type(screen.getByLabelText('Questions to investigate'), 'Why CUDA?');
    expect(screen.getByText(/already have 1 note for this chapter/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Save note' }));
    await screen.findByText('✓ Saved');
    await user.click(screen.getByRole('link', { name: 'Close' }));
    await user.click((await screen.findAllByRole('link', { name: 'The Thinking Machine' }))[0]);

    // book page: 2 notes, 1 distinct chapter read of 4, status now Reading
    await screen.findByText(/Chapter notes/);
    expect(screen.getByText('1 of 4 chapters read')).toBeTruthy();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('25');
    expect((screen.getByLabelText('Status') as HTMLSelectElement).value).toBe('Reading');

    // journal search + ideas view
    await user.click(screen.getAllByRole('link', { name: /Founder Journal/ })[0]);
    await user.type(await screen.findByLabelText('Search notes'), 'cuda');
    expect(await screen.findByText('1 note match')).toBeTruthy();
    await user.clear(screen.getByLabelText('Search notes'));
    await user.type(screen.getByLabelText('Search notes'), 'zzzz');
    expect(await screen.findByText('Nothing matches')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Clear search and filters' }));
    await user.click(screen.getByRole('tab', { name: /Ideas/ }));
    expect(await screen.findByText('Cheaper inference hardware')).toBeTruthy();
    expect(screen.getByText('1 opportunity')).toBeTruthy();

    // open the full note: line breaks preserved
    await user.click(screen.getByRole('link', { name: /The Thinking Machine — Chapter 1/ }));
    const lessons = await screen.findByText(/Line one/);
    expect(lessons.textContent).toBe('Line one\nLine two');

    // edit then delete a note
    await user.click(screen.getByRole('link', { name: /Edit/ }));
    const label = await screen.findByLabelText(/^Chapter \*/);
    await user.clear(label);
    await user.type(label, 'Introduction');
    await user.click(screen.getByRole('button', { name: 'Save note' }));
    await screen.findByText('✓ Saved');
    await user.click(screen.getByRole('button', { name: 'Delete note' }));
    const dlg = document.querySelector('dialog')!;
    await user.click(within(dlg).getByRole('button', { name: 'Delete note' }));
    await screen.findByText(/Chapter notes/);

    // persistence: remount from the same IndexedDB
    view.unmount();
    window.location.hash = '#/library';
    await mount();
    expect(await screen.findByText('The Thinking Machine')).toBeTruthy();
    await waitFor(() => expect(screen.getByText('1 of 4 chapters read')).toBeTruthy());

    // delete book with confirmation mentioning notes
    await user.click(screen.getByRole('link', { name: 'The Thinking Machine' }));
    await user.click(await screen.findByRole('button', { name: /Delete/ }));
    const d2 = document.querySelector('dialog')!;
    expect(within(d2).getByText(/chapter note/)).toBeTruthy();
    await user.click(within(d2).getByRole('button', { name: 'Delete book and notes' }));
    expect(await screen.findByText('Your library is empty')).toBeTruthy();
  }, 30000);
});
