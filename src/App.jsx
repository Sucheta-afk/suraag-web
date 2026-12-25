import React, { useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import SidebarNav from './components/SidebarNav';
import TopHeader from './components/TopHeader';
import MobileBottomNav from './components/MobileBottomNav';
import AudioPlayerBar from './components/AudioPlayerBar';

import PostModal from './components/PostModal';
import GigModal from './components/GigModal';
import ApplyGigModal from './components/ApplyGigModal';
import InviteCollabModal from './components/InviteCollabModal';

import DiscoverPage, { FoundingArtistCards } from './pages/DiscoverPage';
import GigsPage from './pages/GigsPage';
import NetworkPage from './pages/NetworkPage';
import MessagesPage from './pages/MessagesPage';
import NotificationsPage from './pages/NotificationsPage';
import PublicArtistPage from './pages/PublicArtistPage';
import { INITIAL_MUSICIANS } from './data/mockData';
import { artistSlug } from './utils/artistSlug';

import { CheckCircle, Info } from 'lucide-react';

function MainLayout() {
  const { activeTab, currentTrack, toastMessage } = useApp();
  const pathSegments = window.location.pathname.split('/').filter(Boolean);
  if (pathSegments[0] === 'artist' && pathSegments.length === 2) {
    return <PublicArtistRoute slug={pathSegments[1]} />;
  }
  if (pathSegments.length === 1) {
    const legacySlug = pathSegments[0].replace(/\.html$/i, '');
    return <PublicArtistRoute slug={legacySlug} />;
  }

  return (
    <div className={`min-h-screen bg-[#F8EFDF] text-[#422315] selection:bg-[#D99A42] selection:text-[#422315] flex ${
      currentTrack ? 'pb-24' : 'pb-10'
    }`}>
      
      {/* Toast Notification Alert */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 animate-in fade-in slide-in-from-top-3 duration-200">
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#422315] text-[#F8EFDF] shadow-2xl border border-[#D99A42]/40">
            {toastMessage.type === 'info' ? (
              <Info className="w-4 h-4 text-amber-400 flex-shrink-0" />
            ) : (
              <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            )}
            <span className="text-xs font-semibold">{toastMessage.message}</span>
          </div>
        </div>
      )}

      {/* ================= 1. LEFT COLUMN: VERTICAL NAVIGATION SIDEBAR (Desktop) ================= */}
      <div className="hidden lg:block w-56 flex-shrink-0">
        <SidebarNav />
      </div>

      {/* ================= 2. MIDDLE + RIGHT COLUMNS ================= */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Top Header: Search Bar + Sparkles + User Avatar Dropdown */}
        {activeTab !== 'profile' && <TopHeader />}

        {/* Dynamic Page Content */}
        <div
          className="flex-1 w-full mx-auto max-w-[1320px] px-4 sm:px-6"
        >
          {activeTab === 'feed' ? (
            <div className="py-4">
              <FoundingArtistCards />
            </div>
          ) : (
            /* Discover page */
            <div className="py-4">
              {activeTab === 'discover' && <DiscoverPage />}
              {activeTab === 'network' && <NetworkPage />}
              {activeTab === 'gigs' && <GigsPage />}
              {activeTab === 'messages' && <MessagesPage />}
              {activeTab === 'notifications' && <NotificationsPage />}
            </div>
          )}
        </div>

      </div>

      {/* Modals */}
      <PostModal />
      <GigModal />
      <ApplyGigModal />
      <InviteCollabModal />

      {/* Persistent Audio Player Bar */}
      <AudioPlayerBar />

      {/* Phone App View Mobile Bottom Navigation Bar */}
      <MobileBottomNav />

    </div>
  );
}

function PublicArtistRoute({ slug }) {
  const [artist, setArtist] = useState(null);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setArtist(null);
    setError('');
    setNotFound(false);

    async function loadArtist() {
      try {
        const response = await fetch(`/api/public/artists/${encodeURIComponent(slug)}`, {
          headers: { Accept: 'application/json' },
          cache: 'no-store',
          signal: controller.signal
        });
        const contentType = response.headers.get('content-type') || '';

        if (!contentType.includes('application/json')) {
          throw new Error('The artist API is unavailable. Check the backend API configuration.');
        }

        const result = await response.json();
        if (response.status === 404) {
          const localArtist = INITIAL_MUSICIANS.find(
            (musician) => artistSlug(musician) === slug
          );
          if (active && localArtist) {
            setArtist({
              ...localArtist,
              username: artistSlug(localArtist),
              contact: {
                publicDetails: [...(localArtist.contact?.publicDetails || [])],
                email: localArtist.contact?.publicDetails?.includes('email')
                  ? localArtist.contact.email
                  : undefined,
                phone: localArtist.contact?.publicDetails?.includes('phone')
                  ? localArtist.contact.phone
                  : undefined,
                whatsapp: localArtist.contact?.publicDetails?.includes('whatsapp')
                  ? localArtist.contact.whatsapp
                  : undefined
              },
              socialLinks: Object.fromEntries(
                Object.entries(localArtist.socialLinks || {}).filter(([key, value]) => {
                  if (!localArtist.contact?.publicDetails?.includes(key)) return false;
                  return typeof value === 'string' || Array.isArray(value);
                })
              )
            });
            return;
          }
          if (active) setNotFound(true);
          return;
        }
        if (!response.ok) {
          throw new Error(result?.error || `Artist request failed (${response.status})`);
        }
        if (active) setArtist(result);
      } catch (loadError) {
        if (active && loadError?.name !== 'AbortError') {
          setError(loadError instanceof Error ? loadError.message : 'Unable to load artist profile.');
        }
      }
    }

    loadArtist();
    return () => {
      active = false;
      controller.abort();
    };
  }, [slug, retry]);

  if (artist) return <PublicArtistPage artist={artist} />;

  return (
    <main className="grid min-h-screen place-items-center bg-[#F8EFDF] px-6 text-center text-[#422315]">
      <div>
        <h1 className="font-serif text-3xl font-bold" aria-live="polite">
          {notFound ? 'Artist Profile Not Found' : error ? 'Artist Profile Unavailable' : 'Loading Artist Profile'}
        </h1>
        <p className="mt-2 text-[#7d6148] text-sm">
          {notFound
            ? 'This artist profile may have moved or is not published.'
            : error || 'Please wait while the artist profile loads.'}
        </p>
        {error && (
          <button
            type="button"
            className="mt-4 rounded-full border border-[#7d6148] px-4 py-2 text-sm font-semibold"
            onClick={() => setRetry(value => value + 1)}
          >
            Try again
          </button>
        )}
      </div>
    </main>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainLayout />
    </AppProvider>
  );
}



