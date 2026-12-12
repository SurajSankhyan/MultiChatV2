'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { GeometricLoader } from '@/components/ui/GeometricLoader';

export default function PreferencesRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/dashboard?openSettings=true');
  }, [router]);

  return (
    <div className="min-h-screen bg-black flex items-center justify-center">
      <GeometricLoader label="Opening Preferences..." />
    </div>
  );
}
