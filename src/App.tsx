import { createHashRouter, RouterProvider } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Library } from './pages/Library';
import { BookForm } from './pages/BookForm';
import { BookDetail } from './pages/BookDetail';
import { NoteEditor } from './pages/NoteEditor';
import { NoteView } from './pages/NoteView';
import { Journal } from './pages/Journal';
import { DataPage } from './pages/DataPage';
import { NotFound } from './pages/NotFound';
import { useStore } from './store';

const router = createHashRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Dashboard /> },
      { path: '/library', element: <Library /> },
      { path: '/books/new', element: <BookForm /> },
      { path: '/books/:bookId', element: <BookDetail /> },
      { path: '/books/:bookId/edit', element: <BookForm /> },
      { path: '/books/:bookId/notes/new', element: <NoteEditor /> },
      { path: '/notes/:noteId', element: <NoteView /> },
      { path: '/notes/:noteId/edit', element: <NoteEditor /> },
      { path: '/journal', element: <Journal /> },
      { path: '/data', element: <DataPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

export function App() {
  const { ready } = useStore();
  if (!ready) return <p className="loading" role="status">Loading your library…</p>;
  return <RouterProvider router={router} />;
}
