import React from 'react';
import { useFirebaseQr } from '../context/FirebaseQrContext';
import { AppIcon } from './AppIcon';

/**
 * Keeps the staff console (guest names, folios, door PINs, AI copilot) behind a
 * verified Front Desk sign-in. Guests scanning a printed QR flyer never reach
 * this gate: App.tsx routes them to the standalone guest portal first.
 */
export const StaffSignInGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { authReady, user, isAdmin, authError, signInWithGoogle, signOutUser } = useFirebaseQr();

  if (isAdmin) return <>{children}</>;

  return (
    <div className="min-h-screen flex items-center justify-center bg-light-surface text-light-on-surface p-6">
      <main
        id="main-content"
        className="w-full max-w-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm p-6 flex flex-col gap-4 text-center"
      >
        <h1 className="font-headline text-headline-md">Front Desk sign-in</h1>

        {!authReady ? (
          <p className="font-body text-body-md text-light-on-surface-variant">Checking your sign-in…</p>
        ) : !user ? (
          <>
            <p className="font-body text-body-md text-light-on-surface-variant">
              This console is for OYO #90631 staff. Sign in with your Front Desk Google account to continue.
            </p>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="w-full py-2.5 px-4 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <AppIcon name="cloud_sync" size={17} />
              Sign in with Google
            </button>
          </>
        ) : (
          <>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {user.email || 'This account'} isn't set up as Front Desk staff
              {user.emailVerified ? '' : ' (its email address isn’t verified)'}. Ask the property manager to add
              you, or sign in with another account.
            </p>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="w-full py-2.5 px-4 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-lg cursor-pointer"
            >
              Sign out
            </button>
          </>
        )}

        {authError && (
          <p role="alert" className="font-body text-body-sm text-status-maint">
            {authError}
          </p>
        )}
      </main>
    </div>
  );
};
