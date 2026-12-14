import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { registerSW } from 'virtual:pwa-register';
import { Layout } from './components/Layout';
import { AuthProvider } from './lib/auth';
import { GalleryPage } from './pages/GalleryPage';
import { JerseyDetailPage } from './pages/JerseyDetailPage';
import { JerseyFormPage } from './pages/JerseyFormPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import '@fontsource-variable/inter';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import './index.css';

registerSW({ immediate: true });

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <GalleryPage /> },
      { path: '/jerseys/new', element: <JerseyFormPage /> },
      { path: '/jerseys/:id', element: <JerseyDetailPage /> },
      { path: '/jerseys/:id/edit', element: <JerseyFormPage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>,
);
