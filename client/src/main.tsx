import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { registerSW } from 'virtual:pwa-register';
import { Layout } from './components/Layout';
import { AuthProvider } from './lib/auth';
import { ConfirmEmailPage } from './pages/ConfirmEmailPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { GalleryPage } from './pages/GalleryPage';
import { HomePage } from './pages/HomePage';
import { PrintJerseyPage } from './pages/PrintJerseyPage';
import { GoalsPage } from './pages/GoalsPage';
import { PlayerPage } from './pages/PlayerPage';
import { PlayersPage } from './pages/PlayersPage';
import { MembersPage } from './pages/MembersPage';
import { PublicProfilePage } from './pages/PublicProfilePage';
import { ImportPage } from './pages/ImportPage';
import { JerseyDetailPage } from './pages/JerseyDetailPage';
import { JerseyFormPage } from './pages/JerseyFormPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { StatsPage } from './pages/StatsPage';
import { TimelinePage } from './pages/TimelinePage';
import { WishlistPage } from './pages/WishlistPage';
import '@fontsource-variable/inter';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import './index.css';

registerSW({ immediate: true });

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/showcase', element: <GalleryPage key="showcase" scope="showcase" /> },
      { path: '/collection', element: <GalleryPage key="mine" scope="mine" /> },
      { path: '/jerseys/new', element: <JerseyFormPage /> },
      { path: '/jerseys/:id', element: <JerseyDetailPage /> },
      { path: '/jerseys/:id/edit', element: <JerseyFormPage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/profile', element: <ProfilePage /> },
      { path: '/wishlist', element: <WishlistPage /> },
      { path: '/stats', element: <StatsPage /> },
      { path: '/timeline', element: <TimelinePage /> },
      { path: '/import', element: <ImportPage /> },
      { path: '/members', element: <MembersPage /> },
      { path: '/goals', element: <GoalsPage /> },
      { path: '/players', element: <PlayersPage /> },
      { path: '/players/:name', element: <PlayerPage /> },
      { path: '/u/:handle', element: <PublicProfilePage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
      { path: '/confirm-email', element: <ConfirmEmailPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  // Printable sheet: no header or footer around it.
  { path: '/jerseys/:id/print', element: <PrintJerseyPage /> },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>,
);
