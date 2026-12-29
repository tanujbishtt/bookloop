import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Skeleton } from './components/ui';

const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage })),
);
const DesignPreviewPage = lazy(() =>
  import('./pages/DesignPreviewPage').then((m) => ({ default: m.DesignPreviewPage })),
);
const PrivacyPage = lazy(() =>
  import('./pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage })),
);
const TermsPage = lazy(() => import('./pages/TermsPage').then((m) => ({ default: m.TermsPage })));
const SignupPage = lazy(() =>
  import('./pages/auth/SignupPage').then((m) => ({ default: m.SignupPage })),
);
const LoginPage = lazy(() =>
  import('./pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const VerifyEmailPage = lazy(() =>
  import('./pages/auth/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage })),
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })),
);
const ResetPasswordPage = lazy(() =>
  import('./pages/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })),
);
const ProfileSettingsPage = lazy(() =>
  import('./pages/settings/ProfileSettingsPage').then((m) => ({
    default: m.ProfileSettingsPage,
  })),
);
const AccountSettingsPage = lazy(() =>
  import('./pages/settings/AccountSettingsPage').then((m) => ({
    default: m.AccountSettingsPage,
  })),
);
const BrowseBooksPage = lazy(() =>
  import('./pages/books/BrowseBooksPage').then((m) => ({ default: m.BrowseBooksPage })),
);
const BookDetailPage = lazy(() =>
  import('./pages/books/BookDetailPage').then((m) => ({ default: m.BookDetailPage })),
);
const ListingFormPage = lazy(() =>
  import('./pages/books/ListingFormPage').then((m) => ({ default: m.ListingFormPage })),
);
const MyListingsPage = lazy(() =>
  import('./pages/books/MyListingsPage').then((m) => ({ default: m.MyListingsPage })),
);
const SavedListingsPage = lazy(() =>
  import('./pages/books/SavedListingsPage').then((m) => ({ default: m.SavedListingsPage })),
);
const SellerProfilePage = lazy(() =>
  import('./pages/users/SellerProfilePage').then((m) => ({ default: m.SellerProfilePage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

function RouteFallback() {
  return (
    <div
      className="mx-auto flex min-h-[100svh] max-w-[1280px] flex-col gap-4 bg-notebook px-4 py-12 sm:px-6"
      role="status"
      aria-label="Loading page"
    >
      <Skeleton className="h-10 w-56" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/design-preview" element={<DesignPreviewPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/books" element={<BrowseBooksPage />} />
            <Route path="/books/:id" element={<BookDetailPage />} />
            <Route path="/books/:id/edit" element={<ListingFormPage />} />
            <Route path="/sell" element={<ListingFormPage />} />
            <Route path="/my-listings" element={<MyListingsPage />} />
            <Route path="/saved" element={<SavedListingsPage />} />
            <Route path="/users/:id" element={<SellerProfilePage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/settings/profile" element={<ProfileSettingsPage />} />
            <Route path="/settings/account" element={<AccountSettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
