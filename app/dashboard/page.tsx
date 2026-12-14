'use client';

import React, { useEffect, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { createAuthClient, getMultiChatAccessToken, signOutAll } from '@/utils/supabase/client';
import '@/multichat/index.css';
import { GeometricLoader } from '@/components/ui/GeometricLoader';

// Load MultiChat App dynamically to disable Server-Side Rendering
// and show a clean loading fallback while dynamic components load
const MultiChatApp = dynamic(
  () => import('@/multichat/App'),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center">
        <GeometricLoader label="Loading dashboard..." />
      </div>
    )
  }
);

export default function DashboardPage() {
  const router = useRouter();
  const supabase = useMemo(() => createAuthClient(), []);

  useEffect(() => {
    let mounted = true;
    
    // Check URL search, hash, and cookies for Kick OAuth response parameters
    if (typeof window !== 'undefined') {
      const hashStr = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : window.location.hash;
      const hashParams = new URLSearchParams(hashStr);
      const searchParams = new URLSearchParams(window.location.search);

      const cookieUser = document.cookie.match(/prochat_kick_username=([^;]+)/)?.[1];
      const cookieToken = document.cookie.match(/prochat_kick_auth_token=([^;]+)/)?.[1];
      const cookieRefreshToken = document.cookie.match(/prochat_kick_refresh_token=([^;]+)/)?.[1];

      const kickUser = searchParams.get('kick_user') || hashParams.get('kick_user') || (cookieUser ? decodeURIComponent(cookieUser) : null);
      const kickToken = searchParams.get('kick_token') || hashParams.get('kick_token') || (cookieToken ? decodeURIComponent(cookieToken) : null);
      const kickRefreshToken = searchParams.get('kick_refresh_token') || hashParams.get('kick_refresh_token') || (cookieRefreshToken ? decodeURIComponent(cookieRefreshToken) : null);

      if (kickUser) localStorage.setItem('prochat_kick_username', kickUser);
      if (kickToken) localStorage.setItem('prochat_kick_auth_token', kickToken);
      if (kickRefreshToken) localStorage.setItem('prochat_kick_refresh_token', kickRefreshToken);
      if (hashParams.get('kick_token') || hashParams.get('kick_refresh_token')) {
        window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
      }
    }

    // Check if user session exists in local storage or cookies
    const hasLocalUser = typeof window !== 'undefined' && Boolean(
      localStorage.getItem('prochat_user') || 
      localStorage.getItem('multichat_user') ||
      localStorage.getItem('prochat_kick_username') ||
      localStorage.getItem('prochat_kick_auth_token') ||
      document.cookie.includes('prochat_kick_username') ||
      document.cookie.includes('sb-') ||
      Object.keys(localStorage).some(k => k.startsWith('sb-') && k.endsWith('-auth-token'))
    );

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!mounted) return;
      if (session?.user) {
        getMultiChatAccessToken().catch(() => {});
        return;
      }
      if (hasLocalUser) {
        return;
      }
      const { data: { user: verifiedUser } } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
      if (!mounted) return;
      if (verifiedUser) {
        getMultiChatAccessToken().catch(() => {});
        return;
      }
      router.push('/login?next=/dashboard');
    }).catch(err => {
      console.warn('[Dashboard] Auth check error:', err);
    });

    return () => {
      mounted = false;
    };
  }, [supabase, router]);

  const handleLogout = async () => {
    try {
      await signOutAll();
    } catch (e) {}
    if (typeof window !== 'undefined') {
      localStorage.removeItem('prochat_user');
      localStorage.removeItem('multichat_user');
      localStorage.removeItem('prochat_channels');
      Object.keys(localStorage).forEach(k => {
        if (k.startsWith('sb-') && k.endsWith('-auth-token')) {
          localStorage.removeItem(k);
        }
      });
    }
    router.push('/login');
  };

  return <MultiChatApp logout={handleLogout} />;
}
