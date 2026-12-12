'use client';

import React, { Suspense } from 'react';
import { UnifiedAuth } from '../login/page';
import { GeometricLoader } from '@/components/ui/GeometricLoader';

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-black flex items-center justify-center">
          <GeometricLoader />
        </div>
      }
    >
      <UnifiedAuth initialToggled={true} />
    </Suspense>
  );
}
