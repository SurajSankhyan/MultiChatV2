'use client';

import React, { useState, useEffect, Suspense, useRef, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { createAuthClient, getMultiChatAccessToken, signOutAll } from '@/utils/supabase/client';
import {
  ArrowRight,
  Loader2,
  User,
  CheckCircle2,
  X,
  Globe,
  ChevronDown,
} from 'lucide-react';
import { PortalModal } from '@/components/ui/PortalModal';
import { PortalToast } from '@/components/ui/PortalToast';
import { GeometricLoader } from '@/components/ui/GeometricLoader';
import { BrandLogo } from '@/components/ui/BrandLogo';
import Link from 'next/link';
import ParticlesComponent from '@/components/ui/particles-bg';
import { InteractiveRobotSpline } from '@/components/ui/interactive-3d-robot';
import { motion, AnimatePresence } from 'framer-motion';
import './style.css';

const countries = [
  'Afghanistan', 'Albania', 'Algeria', 'Andorra', 'Angola', 'Antigua and Barbuda', 'Argentina', 'Armenia', 'Australia', 'Austria',
  'Azerbaijan', 'Bahamas', 'Bahrain', 'Bangladesh', 'Barbados', 'Belarus', 'Belgium', 'Belize', 'Benin', 'Bhutan',
  'Bolivia', 'Bosnia and Herzegovina', 'Botswana', 'Brazil', 'Brunei', 'Bulgaria', 'Burkina Faso', 'Burundi', 'Cabo Verde', 'Cambodia',
  'Cameroon', 'Canada', 'Central African Republic', 'Chad', 'Chile', 'China', 'Colombia', 'Comoros', 'Congo', 'Costa Rica',
  'Croatia', 'Cuba', 'Cyprus', 'Czech Republic', 'Denmark', 'Djibouti', 'Dominica', 'Dominican Republic', 'Ecuador', 'Egypt',
  'El Salvador', 'Equatorial Guinea', 'Eritrea', 'Estonia', 'Eswatini', 'Ethiopia', 'Fiji', 'Finland', 'France', 'Gabon',
  'Gambia', 'Georgia', 'Germany', 'Ghana', 'Greece', 'Grenada', 'Guatemala', 'Guinea', 'Guyana', 'Haiti',
  'Honduras', 'Hungary', 'Iceland', 'India', 'Indonesia', 'Iran', 'Iraq', 'Ireland', 'Israel', 'Italy',
  'Jamaica', 'Japan', 'Jordan', 'Kazakhstan', 'Kenya', 'Kiribati', 'Kuwait', 'Kyrgyzstan', 'Laos', 'Latvia',
  'Lebanon', 'Lesotho', 'Liberia', 'Libya', 'Liechtenstein', 'Lithuania', 'Luxembourg', 'Madagascar', 'Malawi', 'Malaysia',
  'Maldives', 'Mali', 'Malta', 'Mauritania', 'Mauritius', 'Mexico', 'Moldova', 'Monaco', 'Mongolia', 'Montenegro',
  'Morocco', 'Mozambique', 'Myanmar', 'Namibia', 'Nauru', 'Nepal', 'Netherlands', 'New Zealand', 'Nicaragua', 'Niger',
  'Nigeria', 'North Korea', 'North Macedonia', 'Norway', 'Oman', 'Pakistan', 'Palau', 'Panama', 'Papua New Guinea', 'Paraguay',
  'Peru', 'Philippines', 'Poland', 'Portugal', 'Qatar', 'Romania', 'Russia', 'Rwanda', 'Saint Kitts and Nevis', 'Saint Lucia',
  'Samoa', 'San Marino', 'Saudi Arabia', 'Senegal', 'Serbia', 'Seychelles', 'Sierra Leone', 'Singapore', 'Slovakia', 'Slovenia',
  'Solomon Islands', 'Somalia', 'South Africa', 'South Korea', 'Spain', 'Sri Lanka', 'Sudan', 'Suriname', 'Sweden', 'Switzerland',
  'Syria', 'Taiwan', 'Tajikistan', 'Tanzania', 'Thailand', 'Timor-Leste', 'Togo', 'Tonga', 'Trinidad and Tobago', 'Tunisia',
  'Turkey', 'Turkmenistan', 'Tuvalu', 'Uganda', 'Ukraine', 'United Arab Emirates', 'United Kingdom', 'United States', 'Uruguay', 'Uzbekistan',
  'Vanuatu', 'Vatican City', 'Venezuela', 'Vietnam', 'Yemen', 'Zambia', 'Zimbabwe',
];

const TypewriterTitle = ({ isToggled }: { isToggled: boolean }) => {
  const welcomeVariants = useMemo(
    () => [
      'Welcome!',
      'स्वागत है!',
      'স্বাগতম!',
      'सुस्वागतम!',
      'స్వాగతం!',
      'நல்வரவு!',
      'print("Welcome!")',
    ],
    []
  );

  const welcomeBackVariants = useMemo(
    () => [
      'Welcome Back!',
      'फिर से स्वागत है!',
      'আবার স্বাগতম!',
      'पुन्हा स्वागत आहे!',
      'మళ్లీ స్వాగతం!',
      'மீண்டும் வருக!',
      'print("Welcome Back!")',
    ],
    []
  );

  const variants = isToggled ? welcomeVariants : welcomeBackVariants;
  const [currentIdx, setCurrentIdx] = useState(0);
  const [displayedText, setDisplayedText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const typingSpeed = 100;
  const deletingSpeed = 50;
  const pauseTime = 1500;

  useEffect(() => {
    setCurrentIdx(0);
    setDisplayedText('');
    setIsDeleting(false);
  }, [isToggled]);

  useEffect(() => {
    let timer: NodeJS.Timeout;

    const tick = () => {
      const fullText = variants[currentIdx];

      if (!isDeleting) {
        setDisplayedText(fullText.substring(0, displayedText.length + 1));
        if (displayedText === fullText) {
          timer = setTimeout(() => {
            setIsDeleting(true);
          }, pauseTime);
          return;
        }
      } else {
        setDisplayedText(fullText.substring(0, displayedText.length - 1));
        if (displayedText === '') {
          setIsDeleting(false);
          setCurrentIdx((prev) => (prev + 1) % variants.length);
          return;
        }
      }

      const nextSpeed = isDeleting ? deletingSpeed : typingSpeed;
      timer = setTimeout(tick, nextSpeed);
    };

    timer = setTimeout(tick, 100);
    return () => clearTimeout(timer);
  }, [displayedText, isDeleting, currentIdx, variants]);

  return (
    <h1 className="text-3xl font-extrabold tracking-tight text-white flex items-center min-h-[40px] select-none">
      <span>{displayedText}</span>
      <span className="w-[3px] h-[30px] bg-primary ml-1.5 animate-[pulse_1s_infinite] inline-block shrink-0 shadow-[0_0_8px_var(--primary)]" />
    </h1>
  );
};

const getPasswordStrength = (pass: string) => {
  if (!pass) return { score: 0, label: '', color: 'transparent', textColor: 'transparent' };
  let score = 0;
  if (pass.length >= 6) score += 1;
  if (pass.length >= 10) score += 1;
  if (/[A-Z]/.test(pass)) score += 1;
  if (/[0-9]/.test(pass)) score += 1;
  if (/[^A-Za-z0-9]/.test(pass)) score += 1;

  if (score <= 2) return { score, label: 'Weak', color: '#ef4444', textColor: '#ef4444' };
  if (score <= 4) return { score, label: 'Medium', color: '#eab308', textColor: '#eab308' };
  return { score, label: 'Strong', color: '#10b981', textColor: '#10b981' };
};

export interface UnifiedAuthProps {
  initialToggled?: boolean;
}

const isUserRegistrationComplete = (
  user: { user_metadata?: Record<string, any> } | null | undefined,
  existingUser: { username?: string | null; country?: string | null } | null | undefined
) => {
  const hasMetadataUsername = Boolean(
    user?.user_metadata?.username && String(user.user_metadata.username).trim()
  );
  const hasDbProfile = Boolean(
    existingUser?.username &&
      String(existingUser.username).trim() &&
      existingUser?.country &&
      String(existingUser.country).trim()
  );
  return hasMetadataUsername || hasDbProfile;
};

const ROBOT_SCENE_URL = 'https://prod.spline.design/PyzDhpQ9E5f1E3MT/scene.splinecode';

export function UnifiedAuth({ initialToggled = false }: UnifiedAuthProps) {
  const searchParams = useSearchParams();
  const rawNextParam = searchParams.get('next');
  const redirectUrl = (() => {
    if (!rawNextParam) return '/dashboard';
    try {
      const decoded = decodeURIComponent(rawNextParam).trim();
      return decoded.startsWith('/') && !decoded.startsWith('//') ? decoded : '/dashboard';
    } catch {
      return '/dashboard';
    }
  })();
  const prefillEmail = searchParams.get('email') || '';
  const errorParam = searchParams.get('error');

  const [isToggled, setIsToggled] = useState(!!prefillEmail);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [verifiedEmail, setVerifiedEmail] = useState<string>('');
  const [isRedirecting, setIsRedirecting] = useState<boolean>(initialToggled && !prefillEmail);
  const isSignupCompletedRef = useRef(false);
  const isCancellingRef = useRef(false);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(
    errorParam === 'banned' ? 'This user account has been banned from the system.' : null
  );

  const [signupUsername, setSignupUsername] = useState('');
  const [signupEmail, setSignupEmail] = useState(prefillEmail);
  const [signupPassword, setSignupPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [signupConfirmPassword, setSignupConfirmPassword] = useState('');
  const [showSignupConfirmPassword, setShowSignupConfirmPassword] = useState(false);
  const [signupCountry, setSignupCountry] = useState('');
  const [signupLoading, setSignupLoading] = useState(false);
  const [signupError, setSignupError] = useState<string | null>(null);

  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [checkingUsername, setCheckingUsername] = useState(false);

  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMessage, setForgotMessage] = useState<string | null>(null);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [resetToastOpen, setResetToastOpen] = useState(false);

  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const countryDropdownRef = useRef<HTMLDivElement>(null);

  const supabase = useMemo(() => createAuthClient(), []);

  const getCleanOrigin = () => {
    if (typeof window === 'undefined') return '';
    return window.location.origin.includes('--')
      ? `${window.location.protocol}//${window.location.origin.split('--')[1]}`
      : window.location.origin;
  };

  const navigateWithSession = (
    target: string,
    usernameVal: string,
    _sessionObj?: { access_token: string; refresh_token: string } | null
  ) => {
    const cleanOrigin = getCleanOrigin();
    const safeTarget = target && target.startsWith('/') && !target.startsWith('//') ? target : '/dashboard';
    const avatar = (usernameVal || 'S').charAt(0).toUpperCase();
    const divider = safeTarget.includes('?') ? '&' : '?';
    const finalTarget = `${safeTarget}${divider}username=${encodeURIComponent(usernameVal)}&avatar=${encodeURIComponent(avatar)}`;
    window.location.href = `${cleanOrigin}${finalTarget}`;
  };

  const handleCancel = async (target: string = '/login') => {
    if (isCancellingRef.current) return;
    isCancellingRef.current = true;
    setSignupLoading(true);
    try {
      await fetch('/api/auth/cancel-incomplete', { method: 'POST' }).catch(() => {});
      await supabase.rpc('delete_current_user');
    } catch (err) {
      console.error('Error cancelling incomplete signup:', err);
    }
    try {
      await signOutAll();
    } catch {}
    window.location.replace(target);
  };

  useEffect(() => {
    const handlePopState = () => {
      if (prefillEmail && !isSignupCompletedRef.current && !isCancellingRef.current) {
        handleCancel('/login');
        return;
      }
      setIsToggled(!!prefillEmail);
    };
    window.addEventListener('popstate', handlePopState, { passive: true });
    return () => window.removeEventListener('popstate', handlePopState);
  }, [prefillEmail]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (countryDropdownRef.current && !countryDropdownRef.current.contains(e.target as Node)) {
        setIsCountryDropdownOpen(false);
        setCountrySearch('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    let active = true;
    const checkAuthAndPrefill = async () => {
      if (typeof window === 'undefined') return;

      const isSignupPath = window.location.pathname === '/signup';

      if (isSignupPath && !prefillEmail) {
        setIsRedirecting(true);
        window.location.href = `/login${window.location.search}`;
        return;
      }

      if (prefillEmail) {
        setIsToggled(true);

        let user = null;
        for (let i = 0; i < 15; i++) {
          const { data } = await supabase.auth.getUser();
          if (data?.user) {
            user = data.user;
            break;
          }
          await new Promise((r) => setTimeout(r, 100));
        }

        if (!active) return;

        if (!user || !user.email || user.email.toLowerCase() !== prefillEmail.toLowerCase()) {
          await fetch('/api/auth/cancel-incomplete', { method: 'POST' }).catch(() => {});
          await signOutAll().catch(() => {});
          window.location.href = '/login';
          return;
        }

        setCurrentUserId(user.id);

        const { data: existingUser } = await supabase
          .from('users')
          .select('username, country')
          .eq('id', user.id)
          .maybeSingle();

        if (isUserRegistrationComplete(user, existingUser)) {
          await getMultiChatAccessToken();
          const {
            data: { session },
          } = await supabase.auth.getSession();
          const uname = existingUser?.username || user.user_metadata?.username || user.email.split('@')[0] || 'Streamer';
          navigateWithSession(redirectUrl || '/dashboard', uname, session);
          return;
        }

        setVerifiedEmail(user.email);
        setSignupEmail(user.email);
        if (!window.history.state?.incompleteSignup) {
          window.history.pushState({ incompleteSignup: true }, '', window.location.href);
        }
      } else {
        if (errorParam === 'banned') {
          await signOutAll().catch(() => {});
          return;
        }

        const {
          data: { user: verifiedUser },
          error: verifyErr,
        } = await supabase.auth.getUser();
        if (!active) return;

        if (verifyErr || !verifiedUser) {
          const { data: { session: staleSession } } = await supabase.auth.getSession();
          if (staleSession) {
            await signOutAll().catch(() => {});
          }
          return;
        }

        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!active) return;

        const user = verifiedUser;
        if (user) {
          const { data: existingUser } = await supabase
            .from('users')
            .select('username, country')
            .eq('id', user.id)
            .maybeSingle();

          if (!isUserRegistrationComplete(user, existingUser)) {
            await fetch('/api/auth/cancel-incomplete', { method: 'POST' }).catch(() => {});
            try {
              await supabase.rpc('delete_current_user');
            } catch {}
            await signOutAll().catch(() => {});
          } else {
            await getMultiChatAccessToken();
            const uname = existingUser?.username || user.user_metadata?.username || user.email?.split('@')[0] || 'Streamer';
            navigateWithSession(redirectUrl || '/dashboard', uname, session);
          }
        }
      }
    };

    checkAuthAndPrefill();
    return () => {
      active = false;
    };
  }, [prefillEmail, redirectUrl, supabase]);

  useEffect(() => {
    if (!signupUsername.trim()) {
      setUsernameAvailable(null);
      setCheckingUsername(false);
      return;
    }

    const trimmed = signupUsername.trim();
    const validFormat = /^[a-zA-Z0-9_ ]{3,20}$/.test(trimmed);
    if (!validFormat) {
      setUsernameAvailable(false);
      setCheckingUsername(false);
      return;
    }

    setCheckingUsername(true);
    const debounceTimer = setTimeout(async () => {
      try {
        let query = supabase.from('users').select('id, username').ilike('username', trimmed);
        if (currentUserId) {
          query = query.neq('id', currentUserId);
        }
        const { data, error } = await query.limit(1);
        if (error) throw error;
        setUsernameAvailable(!(data && data.length > 0));
      } catch (err) {
        console.error('Error checking username:', err);
      } finally {
        setCheckingUsername(false);
      }
    }, 400);

    return () => clearTimeout(debounceTimer);
  }, [signupUsername, currentUserId, supabase]);

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotLoading(true);
    setForgotError(null);
    setForgotMessage(null);

    const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail.trim(), {
      redirectTo: `${getCleanOrigin()}/auth/callback?next=/update-password`,
    });

    if (error) {
      setForgotError(error.message);
    } else {
      setForgotMessage('Password reset link sent to your email!');
      setResetToastOpen(true);
      setTimeout(() => setResetToastOpen(false), 4500);
    }
    setForgotLoading(false);
  };

  const handleGoogleLogin = async () => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${getCleanOrigin()}/auth/callback?next=${encodeURIComponent(redirectUrl)}`,
          queryParams: {
            prompt: 'select_account',
          },
        },
      });
      if (error) setLoginError(error.message);
    } catch (err: any) {
      setLoginError(err?.message || 'Google login failed to initialize.');
    }
  };

  const handleGoogleSignup = async () => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${getCleanOrigin()}/auth/callback?next=${encodeURIComponent(redirectUrl)}`,
          queryParams: {
            prompt: 'select_account',
          },
        },
      });
      if (error) {
        setLoginError(error.message);
        setSignupError(error.message);
      }
    } catch (err: any) {
      const msg = err?.message || 'Google signup failed to initialize.';
      setLoginError(msg);
      setSignupError(msg);
    }
  };

  const handleToggleToSignup = (e: React.MouseEvent) => {
    e.preventDefault();
    if (prefillEmail) return;
    handleGoogleSignup();
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError(null);

    const { error } = await supabase.auth.signInWithPassword({
      email: loginEmail.trim(),
      password: loginPassword,
    });

    if (error) {
      setLoginError(
        error.message.includes('Invalid login credentials')
          ? 'Password is incorrect'
          : error.message
      );
      setLoginLoading(false);
      return;
    }

    await getMultiChatAccessToken();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const uname =
      session?.user?.user_metadata?.username ||
      session?.user?.email?.split('@')[0] ||
      'Streamer';
    setIsRedirecting(true);
    navigateWithSession(redirectUrl || '/dashboard', uname, session);
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedUsername = signupUsername.trim();
    if (!/^[a-zA-Z0-9_ ]{3,20}$/.test(trimmedUsername)) {
      setSignupError('Username must be 3-20 characters (alphanumeric, spaces or underscores)');
      return;
    }

    if (signupPassword !== signupConfirmPassword) {
      setSignupError('Passwords do not match');
      return;
    }

    if (getPasswordStrength(signupPassword).label === 'Weak') {
      setSignupError('Please use a stronger password');
      return;
    }

    if (!signupCountry) {
      setSignupError('Please select your country');
      return;
    }

    if (usernameAvailable === false) {
      setSignupError('Username is already taken');
      return;
    }

    const authoritativeEmail = verifiedEmail || prefillEmail;
    if (!authoritativeEmail) {
      setSignupError('Please verify your Google account first.');
      return;
    }

    setSignupLoading(true);
    setSignupError(null);

    try {
      let query = supabase.from('users').select('id, username').ilike('username', trimmedUsername);
      if (currentUserId) {
        query = query.neq('id', currentUserId);
      }
      const { data: existingUser, error: checkError } = await query.limit(1);
      if (checkError) throw checkError;
      if (existingUser && existingUser.length > 0) {
        setSignupError('Username is already taken');
        setSignupLoading(false);
        return;
      }
    } catch (err) {
      console.error('Username uniqueness verification failed:', err);
    }

    const { error } = await supabase.auth.updateUser({
      password: signupPassword,
      data: {
        username: trimmedUsername,
        full_name: trimmedUsername,
        country: signupCountry,
      },
    });

    if (error) {
      setSignupError(error.message);
      setSignupLoading(false);
      return;
    }

    await supabase.auth.refreshSession();

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (session?.user) {
      const avatarUrl =
        session.user.user_metadata?.avatar_url || session.user.user_metadata?.picture || null;
      const { error: upsertError } = await supabase.from('users').upsert({
        id: session.user.id,
        email: authoritativeEmail,
        username: trimmedUsername,
        country: signupCountry,
        ...(avatarUrl ? { avatar_url: avatarUrl } : {}),
      });
      if (upsertError) {
        setSignupError(upsertError.message);
        setSignupLoading(false);
        return;
      }
    }

    isSignupCompletedRef.current = true;
    setIsRedirecting(true);
    await getMultiChatAccessToken();
    navigateWithSession(redirectUrl || '/dashboard', trimmedUsername, session);
  };

  const isPasswordRevealed =
    (isToggled && (showSignupPassword || showSignupConfirmPassword)) ||
    (!isToggled && showLoginPassword);

  const lastRealMousePosRef = useRef({ x: 0, y: 0 });
  const currentSimulatedPosRef = useRef({ x: 0, y: 0 });
  const isInterpolatingRef = useRef(false);
  const transitionFramesRef = useRef(0);
  const prevPasswordRevealedRef = useRef(isPasswordRevealed);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const updateRealMousePos = (e: MouseEvent) => {
      // @ts-expect-error simulated event flag
      if (e.isSimulated) return;
      lastRealMousePosRef.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('mousemove', updateRealMousePos, { passive: true });
    window.addEventListener('pointermove', updateRealMousePos, { passive: true });
    return () => {
      window.removeEventListener('mousemove', updateRealMousePos);
      window.removeEventListener('pointermove', updateRealMousePos);
    };
  }, []);

  useEffect(() => {
    if (prevPasswordRevealedRef.current && !isPasswordRevealed) {
      transitionFramesRef.current = 20;
    }
    prevPasswordRevealedRef.current = isPasswordRevealed;
  }, [isPasswordRevealed]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId: number;
    let isMounted = true;
    let welcomeEl = document.querySelector('.left-panel-welcome') as HTMLElement | null;
    let canvas = document.querySelector('.spline-embed canvas') as HTMLCanvasElement | null;

    if (currentSimulatedPosRef.current.x === 0 && currentSimulatedPosRef.current.y === 0) {
      currentSimulatedPosRef.current = {
        x: lastRealMousePosRef.current.x || window.innerWidth / 2,
        y: lastRealMousePosRef.current.y || window.innerHeight / 2,
      };
    }

    const animate = () => {
      if (!isMounted) return;
      if (!canvas) canvas = document.querySelector('.spline-embed canvas');
      if (!welcomeEl) welcomeEl = document.querySelector('.left-panel-welcome');

      if (canvas) {
        let targetX = lastRealMousePosRef.current.x;
        let targetY = lastRealMousePosRef.current.y;

        if (isPasswordRevealed && welcomeEl) {
          const rect = welcomeEl.getBoundingClientRect();
          targetX = rect.left + rect.width / 2;
          targetY = rect.top + rect.height / 2;
        }

        const dx = targetX - currentSimulatedPosRef.current.x;
        const dy = targetY - currentSimulatedPosRef.current.y;
        const easeSpeed = isPasswordRevealed ? 0.08 : 0.18;
        currentSimulatedPosRef.current.x += dx * easeSpeed;
        currentSimulatedPosRef.current.y += dy * easeSpeed;

        let shouldSimulate = isPasswordRevealed;
        if (!isPasswordRevealed && transitionFramesRef.current > 0) {
          transitionFramesRef.current -= 1;
          shouldSimulate = true;
        }

        isInterpolatingRef.current = shouldSimulate;

        if (shouldSimulate) {
          const fakeMouseEvent = new MouseEvent('mousemove', {
            clientX: currentSimulatedPosRef.current.x,
            clientY: currentSimulatedPosRef.current.y,
            bubbles: true,
            cancelable: true,
          });
          const fakePointerEvent = new PointerEvent('pointermove', {
            clientX: currentSimulatedPosRef.current.x,
            clientY: currentSimulatedPosRef.current.y,
            bubbles: true,
            cancelable: true,
          });
          // @ts-expect-error internal simulation flag
          fakeMouseEvent.isSimulated = true;
          // @ts-expect-error internal simulation flag
          fakePointerEvent.isSimulated = true;

          canvas.dispatchEvent(fakeMouseEvent);
          canvas.dispatchEvent(fakePointerEvent);
          rafId = requestAnimationFrame(animate);
        }
      } else {
        rafId = requestAnimationFrame(animate);
      }
    };

    if (isPasswordRevealed || transitionFramesRef.current > 0) {
      rafId = requestAnimationFrame(animate);
    }

    return () => {
      isMounted = false;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isPasswordRevealed]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleMoveCapture = (e: MouseEvent) => {
      // @ts-expect-error simulated event flag
      if (e.isSimulated) return;
      if (isPasswordRevealed || isInterpolatingRef.current) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    };
    window.addEventListener('mousemove', handleMoveCapture, true);
    window.addEventListener('pointermove', handleMoveCapture, true);
    return () => {
      window.removeEventListener('mousemove', handleMoveCapture, true);
      window.removeEventListener('pointermove', handleMoveCapture, true);
    };
  }, [isPasswordRevealed]);

  if (isRedirecting) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <GeometricLoader />
      </div>
    );
  }

  return (
    <div className="auth-page-container">
      <ParticlesComponent />

      <div className={`auth-wrapper ${isToggled ? 'toggled' : ''}`}>
        {/* Left Column: 3D Spline Robot Panel */}
        <div className="left-spline-panel">
          <Link
            href="/"
            onClick={(e) => {
              if (prefillEmail && !isSignupCompletedRef.current) {
                e.preventDefault();
                handleCancel('/');
              }
            }}
            className="left-panel-logo group relative z-30 select-none"
          >
            <BrandLogo />
          </Link>

          <div className="left-panel-welcome relative z-10 max-w-sm">
            <TypewriterTitle isToggled={isToggled} />
          </div>

          <InteractiveRobotSpline
            scene={ROBOT_SCENE_URL}
            className={`spline-embed ${isPasswordRevealed ? 'looking-away' : ''}`}
          />
        </div>

        {/* Sign In Credentials Panel */}
        <div className="credentials-panel signin">
          <div className="credentials-panel-content">
            <Link href="/" className="mb-5 min-[1025px]:hidden inline-flex items-center slide-element">
              <BrandLogo />
            </Link>
            <h2 className="slide-element">Login</h2>
            <form onSubmit={handleLogin}>
              <div className="field-wrapper slide-element">
                <input
                  type="email"
                  required
                  placeholder=" "
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className={loginEmail ? 'has-value' : ''}
                  disabled={loginLoading}
                />
                <label>Email Address</label>
                <img src="/email-white.svg" alt="" className="input-icon w-[18px] h-[18px] object-contain" />
              </div>

              <div className="field-wrapper slide-element">
                <input
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  placeholder=" "
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className={loginPassword ? 'has-value' : ''}
                  disabled={loginLoading}
                />
                <label>Password</label>
                <button
                  type="button"
                  onClick={() => setShowLoginPassword(!showLoginPassword)}
                  className="password-toggle-btn"
                  disabled={loginLoading}
                  aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                >
                  <img
                    src={showLoginPassword ? '/eye-off.svg' : '/eye.svg'}
                    alt=""
                    className="w-[18px] h-[18px] object-contain"
                  />
                </button>
                <img src="/lock-white.svg" alt="" className="input-icon w-5 h-5 object-contain" />
              </div>

              <div className="slide-element forgot-password-wrapper">
                <button
                  type="button"
                  onClick={() => setIsForgotModalOpen(true)}
                  className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                  style={{ background: 'transparent', border: 'none' }}
                  disabled={loginLoading}
                >
                  Forgot Password?
                </button>
              </div>

              {loginError && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs font-bold text-center mt-3 slide-element">
                  {loginError}
                </div>
              )}

              <div className="field-wrapper slide-element button-field">
                <motion.button
                  whileTap={{ scale: loginLoading ? 1 : 0.98 }}
                  className="submit-button group"
                  type="submit"
                  disabled={loginLoading}
                >
                  {loginLoading ? <Loader2 className="animate-spin w-5 h-5" /> : 'Sign In'}
                  {!loginLoading && (
                    <ArrowRight
                      size={18}
                      className="transition-transform duration-300 group-hover:translate-x-1"
                    />
                  )}
                </motion.button>
              </div>

              <div className="slide-element divider-wrapper">
                <div className="divider-line" />
                <span>or</span>
                <div className="divider-line" />
              </div>

              <div className="slide-element">
                <motion.button
                  whileTap={{ scale: loginLoading ? 1 : 0.98 }}
                  type="button"
                  onClick={handleGoogleLogin}
                  className="google-button"
                  disabled={loginLoading}
                >
                  <img src="/ic-google.svg" alt="Google" className="w-5 h-5 object-contain" />
                  <span>Google Account</span>
                </motion.button>
              </div>

              <div className="switch-link slide-element">
                <p>
                  Don&apos;t have an account?{' '}
                  <a
                    href="/signup"
                    onClick={handleToggleToSignup}
                    className={`register-trigger ${loginLoading ? 'pointer-events-none opacity-50' : ''}`}
                  >
                    Sign Up
                  </a>
                </p>
              </div>
            </form>
          </div>
        </div>

        {/* Sign Up Credentials Panel (Opened after Google OAuth verification) */}
        <div className="credentials-panel signup">
          <div className="credentials-panel-content">
            <Link
              href="/"
              onClick={(e) => {
                if (prefillEmail && !isSignupCompletedRef.current) {
                  e.preventDefault();
                  handleCancel('/');
                }
              }}
              className="mb-5 min-[1025px]:hidden inline-flex items-center slide-element"
            >
              <BrandLogo />
            </Link>
            <h2 className="slide-element">Register</h2>
            <p className="text-zinc-400 text-xs text-center font-medium mt-1 mb-2 slide-element">
              Complete your MultiChat creator profile
            </p>

            <form onSubmit={handleSignup}>
              <div className="field-wrapper slide-element">
                <input
                  type="text"
                  required
                  placeholder=" "
                  value={signupUsername}
                  onChange={(e) => setSignupUsername(e.target.value)}
                  className={`${signupUsername ? 'has-value' : ''}`}
                  style={{ paddingRight: '112px' }}
                  disabled={signupLoading}
                />
                <label>Unique Username</label>
                <div className="absolute top-1/2 right-12 -translate-y-1/2 flex items-center pointer-events-none z-10">
                  {signupUsername.trim() !== '' &&
                    !/^[a-zA-Z0-9_ ]{3,20}$/.test(signupUsername.trim()) && (
                      <span className="text-[9px] font-bold text-red-400 uppercase tracking-wider bg-red-500/10 px-1.5 py-0.5 rounded border border-red-500/20">
                        Invalid
                      </span>
                    )}
                  {signupUsername.trim() !== '' &&
                    /^[a-zA-Z0-9_ ]{3,20}$/.test(signupUsername.trim()) && (
                      <>
                        {checkingUsername && (
                          <Loader2 className="animate-spin w-4 h-4 text-white/60" />
                        )}
                        {!checkingUsername && usernameAvailable === true && (
                          <span className="text-[9px] font-bold text-emerald-400 uppercase tracking-wider bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                            Available
                          </span>
                        )}
                        {!checkingUsername && usernameAvailable === false && (
                          <span className="text-[9px] font-bold text-red-400 uppercase tracking-wider bg-red-500/10 px-1.5 py-0.5 rounded border border-red-500/20">
                            Taken
                          </span>
                        )}
                      </>
                    )}
                </div>
                <User className="input-icon w-5 h-5" />
              </div>

              <div className="field-wrapper slide-element">
                <input
                  type="email"
                  required
                  readOnly
                  disabled
                  tabIndex={-1}
                  aria-readonly="true"
                  placeholder=" "
                  value={verifiedEmail || prefillEmail || signupEmail}
                  className={`${verifiedEmail || prefillEmail || signupEmail ? 'has-value' : ''} opacity-70 cursor-not-allowed select-none`}
                  autoComplete="off"
                />
                <label>Google Email (Verified)</label>
                <img src="/email-white.svg" alt="" className="input-icon w-[18px] h-[18px] object-contain" />
              </div>

              <div className="field-wrapper slide-element">
                <input
                  type={showSignupPassword ? 'text' : 'password'}
                  required
                  placeholder=" "
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  className={signupPassword ? 'has-value' : ''}
                  disabled={signupLoading}
                  autoComplete="new-password"
                />
                <label>Create Password</label>
                <button
                  type="button"
                  onClick={() => setShowSignupPassword(!showSignupPassword)}
                  className="password-toggle-btn"
                  disabled={signupLoading}
                  aria-label={showSignupPassword ? 'Hide password' : 'Show password'}
                >
                  <img
                    src={showSignupPassword ? '/eye-off.svg' : '/eye.svg'}
                    alt=""
                    className="w-[18px] h-[18px] object-contain"
                  />
                </button>
                <img src="/lock-white.svg" alt="" className="input-icon w-5 h-5 object-contain" />
              </div>

              <div className="field-wrapper slide-element">
                <input
                  type={showSignupConfirmPassword ? 'text' : 'password'}
                  required
                  placeholder=" "
                  value={signupConfirmPassword}
                  onChange={(e) => setSignupConfirmPassword(e.target.value)}
                  className={signupConfirmPassword ? 'has-value' : ''}
                  disabled={signupLoading}
                  autoComplete="new-password"
                />
                <label>Confirm Password</label>
                <button
                  type="button"
                  onClick={() => setShowSignupConfirmPassword(!showSignupConfirmPassword)}
                  className="password-toggle-btn"
                  disabled={signupLoading}
                  aria-label={showSignupConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                >
                  <img
                    src={showSignupConfirmPassword ? '/eye-off.svg' : '/eye.svg'}
                    alt=""
                    className="w-[18px] h-[18px] object-contain"
                  />
                </button>
                <img src="/lock-white.svg" alt="" className="input-icon w-5 h-5 object-contain" />
              </div>

              <div className="field-wrapper select-field slide-element" ref={countryDropdownRef}>
                <div
                  onClick={() =>
                    !signupLoading && setIsCountryDropdownOpen(!isCountryDropdownOpen)
                  }
                  className={`custom-dropdown-trigger ${signupCountry ? 'has-value' : ''} ${
                    isCountryDropdownOpen ? 'active' : ''
                  }`}
                >
                  <span className="dropdown-value">{signupCountry}</span>
                  <label className="dropdown-label">Select Country</label>
                  <ChevronDown
                    className={`chevron-icon w-4 h-4 transition-transform duration-300 ${
                      isCountryDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                  <Globe className="input-icon w-5 h-5" />
                </div>

                <AnimatePresence>
                  {isCountryDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -10, scale: 0.95 }}
                      transition={{ duration: 0.15 }}
                      className="custom-dropdown-popover"
                    >
                      <div className="search-wrapper">
                        <input
                          type="text"
                          placeholder="Search country..."
                          value={countrySearch}
                          onChange={(e) => setCountrySearch(e.target.value)}
                          autoFocus
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>
                      <div className="dropdown-options-list">
                        {countries.filter((c) =>
                          c.toLowerCase().includes(countrySearch.toLowerCase())
                        ).length > 0 ? (
                          countries
                            .filter((c) =>
                              c.toLowerCase().includes(countrySearch.toLowerCase())
                            )
                            .map((country) => (
                              <div
                                key={country}
                                className={`dropdown-option-item ${
                                  signupCountry === country ? 'selected' : ''
                                }`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSignupCountry(country);
                                  setIsCountryDropdownOpen(false);
                                  setCountrySearch('');
                                }}
                              >
                                {country}
                              </div>
                            ))
                        ) : (
                          <div className="no-options-found">No countries found</div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {signupPassword && (
                <div className="mt-2 space-y-1.5 slide-element select-none w-full">
                  <div className="flex justify-between items-center text-[9px] font-bold uppercase tracking-wider">
                    <span className="text-zinc-400">Strength</span>
                    <span style={{ color: getPasswordStrength(signupPassword).textColor }}>
                      {getPasswordStrength(signupPassword).label}
                    </span>
                  </div>
                  <div className="flex gap-1 h-1 w-full bg-white/5 rounded-full overflow-hidden">
                    <div
                      className="h-full transition-all duration-300 rounded-full"
                      style={{
                        width: '33.33%',
                        backgroundColor:
                          getPasswordStrength(signupPassword).score >= 1
                            ? getPasswordStrength(signupPassword).color
                            : 'transparent',
                      }}
                    />
                    <div
                      className="h-full transition-all duration-300 rounded-full"
                      style={{
                        width: '33.33%',
                        backgroundColor:
                          getPasswordStrength(signupPassword).score >= 3
                            ? getPasswordStrength(signupPassword).color
                            : 'transparent',
                      }}
                    />
                    <div
                      className="h-full transition-all duration-300 rounded-full"
                      style={{
                        width: '33.33%',
                        backgroundColor:
                          getPasswordStrength(signupPassword).score >= 5
                            ? getPasswordStrength(signupPassword).color
                            : 'transparent',
                      }}
                    />
                  </div>
                </div>
              )}

              {signupError && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs font-bold text-center mt-4 slide-element">
                  {signupError}
                </div>
              )}

              <div className="field-wrapper slide-element button-field">
                <motion.button
                  whileTap={{ scale: signupLoading ? 1 : 0.98 }}
                  className="submit-button group"
                  type="submit"
                  disabled={signupLoading}
                >
                  {signupLoading ? (
                    <Loader2 className="animate-spin w-5 h-5" />
                  ) : (
                    'Complete Registration'
                  )}
                  {!signupLoading && (
                    <ArrowRight
                      size={18}
                      className="transition-transform duration-300 group-hover:translate-x-1"
                    />
                  )}
                </motion.button>
              </div>

              <button
                type="button"
                onClick={() => handleCancel('/login')}
                disabled={signupLoading}
                className="text-xs font-bold text-zinc-400 uppercase tracking-widest hover:text-white transition-colors mt-5 mx-auto block cursor-pointer"
                style={{ background: 'transparent', border: 'none' }}
              >
                Cancel Signup
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Portaled Reset Password Modal */}
      <PortalModal
        isOpen={isForgotModalOpen}
        onClose={() => {
          setIsForgotModalOpen(false);
          setForgotError(null);
          setForgotMessage(null);
          setForgotEmail('');
        }}
        className="max-w-[420px]"
      >
        <div className="credentials-panel-content reset-modal-card relative w-full">
          <button
            type="button"
            aria-label="Close modal"
            onClick={() => {
              setIsForgotModalOpen(false);
              setForgotError(null);
              setForgotMessage(null);
              setForgotEmail('');
            }}
            className="absolute top-5 right-5 w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>

          <div className="text-center">
            <img
              src="/lock-white.svg"
              alt="Reset Password"
              className="w-16 h-16 mx-auto mb-4 object-contain"
            />
            <h3 className="text-2xl font-extrabold font-outfit tracking-tight text-white">
              Reset Password
            </h3>
            <p className="text-zinc-400 text-xs font-medium leading-relaxed mt-2 max-w-[300px] mx-auto">
              Enter your email address and we&apos;ll send you a secure link to reset your password.
            </p>
          </div>

          <form onSubmit={handleResetPassword} className="w-full text-left mt-2">
            <div className="field-wrapper">
              <input
                type="email"
                required
                autoFocus
                placeholder=" "
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                className={forgotEmail ? 'has-value' : ''}
                disabled={forgotLoading}
              />
              <label>Email Address</label>
              <img src="/email-white.svg" alt="" className="input-icon w-[18px] h-[18px] object-contain" />
            </div>

            {forgotError && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs font-bold text-center mt-4">
                {forgotError}
              </div>
            )}

            {forgotMessage && (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400 text-xs font-bold text-center mt-4 flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{forgotMessage}</span>
              </div>
            )}

            <div className="field-wrapper button-field">
              <motion.button
                whileTap={{ scale: forgotLoading ? 1 : 0.98 }}
                className="submit-button group"
                type="submit"
                disabled={forgotLoading}
              >
                {forgotLoading ? (
                  <Loader2 className="animate-spin w-5 h-5" />
                ) : (
                  'Send Reset Link'
                )}
                {!forgotLoading && (
                  <ArrowRight
                    size={18}
                    className="transition-transform duration-300 group-hover:translate-x-1"
                  />
                )}
              </motion.button>
            </div>
          </form>

          <button
            type="button"
            onClick={() => {
              setIsForgotModalOpen(false);
              setForgotError(null);
              setForgotMessage(null);
              setForgotEmail('');
            }}
            className="text-xs font-bold text-zinc-400 uppercase tracking-widest hover:text-white transition-colors mt-5 mx-auto block cursor-pointer"
            style={{ background: 'transparent', border: 'none' }}
          >
            Cancel
          </button>
        </div>
      </PortalModal>

      <PortalToast
        isVisible={resetToastOpen}
        title="Reset Email Sent"
        message="Check your inbox for the password recovery link."
        variant="success"
      />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-black flex items-center justify-center">
          <GeometricLoader />
        </div>
      }
    >
      <UnifiedAuth initialToggled={false} />
    </Suspense>
  );
}
