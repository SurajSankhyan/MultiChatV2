'use client';

export const dynamic = 'force-dynamic';

import React, { useState, useEffect, Suspense, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { createAuthClient, signOutAll } from '@/utils/supabase/client';
import { Lock, ArrowRight, Loader2, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import ParticlesComponent from '@/components/ui/particles-bg';
import { GeometricLoader } from '@/components/ui/GeometricLoader';
import { PortalToast } from '@/components/ui/PortalToast';
import { motion } from 'framer-motion';
import '../login/style.css';

function UpdatePasswordForm() {
  const router = useRouter();
  const supabase = useMemo(() => createAuthClient(), []);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const checkSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        router.push('/login');
      }
    };
    checkSession();
  }, [supabase, router]);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    setError(null);

    const { error: updateError } = await supabase.auth.updateUser({
      password,
    });

    if (updateError) {
      setError(updateError.message);
      setLoading(false);
    } else {
      setSuccess(true);
      setLoading(false);
      setTimeout(async () => {
        await signOutAll();
        router.push('/login');
      }, 2800);
    }
  };

  return (
    <div className="auth-page-container">
      <ParticlesComponent />

      <div className="relative z-10 w-full max-w-[440px] px-4 py-6 my-auto">
        <div className="credentials-panel-content reset-modal-card w-full">
          {success ? (
            <div className="text-center space-y-4 py-4">
              <div className="w-16 h-16 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto border border-emerald-500/25 shadow-[0_0_30px_rgba(16,185,129,0.15)]">
                <CheckCircle2 className="text-emerald-400 w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold font-outfit text-white">Password Updated</h3>
                <p className="text-zinc-400 text-xs font-medium leading-relaxed">
                  Your password has been changed successfully. Redirecting you to login...
                </p>
              </div>
            </div>
          ) : (
            <>
              <img
                src="/lock-white.svg"
                alt="Update Password"
                className="w-14 h-14 mx-auto mb-3 object-contain"
              />
              <h2>New Password</h2>
              <p className="text-zinc-400 text-xs text-center font-medium mt-1 mb-4">
                Choose a secure password for your account.
              </p>

              <form onSubmit={handleUpdatePassword}>
                <div className="field-wrapper">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder=" "
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={password ? 'has-value' : ''}
                    disabled={loading}
                    autoComplete="new-password"
                  />
                  <label>New Password</label>
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="password-toggle-btn"
                    disabled={loading}
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                  <Lock className="input-icon w-5 h-5" />
                </div>

                <div className="field-wrapper">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    placeholder=" "
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className={confirmPassword ? 'has-value' : ''}
                    disabled={loading}
                    autoComplete="new-password"
                  />
                  <label>Confirm Password</label>
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="password-toggle-btn"
                    disabled={loading}
                    aria-label="Toggle confirm password visibility"
                  >
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                  <Lock className="input-icon w-5 h-5" />
                </div>

                {error && (
                  <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs font-bold text-center mt-4">
                    {error}
                  </div>
                )}

                <div className="field-wrapper button-field mt-6">
                  <motion.button
                    whileTap={{ scale: loading ? 1 : 0.98 }}
                    className="submit-button group"
                    type="submit"
                    disabled={loading}
                  >
                    {loading ? <Loader2 className="animate-spin w-5 h-5" /> : 'Update Password'}
                    {!loading && (
                      <ArrowRight
                        size={18}
                        className="transition-transform duration-300 group-hover:translate-x-1"
                      />
                    )}
                  </motion.button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>

      <PortalToast
        isVisible={success}
        title="Password Updated"
        message="Redirecting you to Sign In..."
        variant="success"
      />
    </div>
  );
}

export default function UpdatePasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-black flex items-center justify-center">
          <GeometricLoader />
        </div>
      }
    >
      <UpdatePasswordForm />
    </Suspense>
  );
}
