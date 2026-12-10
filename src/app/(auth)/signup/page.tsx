'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { 
  EyeOff, Eye, ArrowRight, ArrowLeft, User as UserIcon, 
  ArrowUp, Coins, MessageSquare, Trophy, Sparkles, HelpCircle, CheckCircle2 
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, Suspense } from 'react';
import { login, signup, requestPasswordReset } from './actions';
import { createClient } from '@/utils/supabase/client';

const SHOW_GOOGLE_AUTH = false;

function AuthPageContent() {
  const [showPassword, setShowPassword] = useState(false);
  const [isLogin, setIsLogin] = useState(true);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [referralCode, setReferralCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [message, setMessage] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [isGooglePending, setIsGooglePending] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const errParam = searchParams.get('error');
    const tabParam = searchParams.get('tab');
    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    
    if (tabParam === 'forgot' || errParam === 'otp_expired' || hash.includes('otp_expired')) {
      setIsForgotPassword(true);
      setIsLogin(false);
      setError("Your password reset link is invalid or has expired. Please enter your email below to request a new link.");
    } else if (errParam === 'profile_not_found') {
      setError("Your login succeeded, but no profile was found in the database. Please contact an admin or make sure your database trigger completed successfully.");
    } else if (errParam === 'auth_callback_failed') {
      setError("Authentication failed or link expired. Please try again.");
    } else if (errParam === 'access_denied') {
      setError("Google sign-in was cancelled or denied. Please try again.");
    } else if (errParam) {
      setError(`Authentication error: ${errParam}`);
    }

    const confirmedParam = searchParams.get('confirmed');
    if (confirmedParam === 'true') {
      setIsLogin(true);
      setIsForgotPassword(false);
      setMessage("Email confirmed, now proceed with log in");
    }

    const roleParam = searchParams.get('role');
    if (roleParam === 'client' && !tabParam && !errParam && !confirmedParam) {
      setIsLogin(false);
    }
  }, [searchParams]);


  const isClient = searchParams.get('role') === 'client';
  const isClientSignup = isClient && !isLogin && !isForgotPassword;

  const handleGoogleAuth = async () => {
    setError(null);
    setMessage(null);
    setIsPending(true);
    setIsGooglePending(true);

    try {
      const supabase = createClient();

      if (!isLogin && isClient) {
        document.cookie = 'cfe_oauth_role=client; Path=/; Max-Age=600; SameSite=Lax';
      } else {
        document.cookie = 'cfe_oauth_role=; Path=/; Max-Age=0; SameSite=Lax';
      }

      const cleanRef = referralCode.trim().toUpperCase();
      if (!isLogin && cleanRef) {
        document.cookie = `cfe_oauth_ref=${encodeURIComponent(cleanRef)}; Path=/; Max-Age=600; SameSite=Lax`;
      } else {
        document.cookie = 'cfe_oauth_ref=; Path=/; Max-Age=0; SameSite=Lax';
      }

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/api/auth/callback?next=/dashboard`,
          queryParams: {
            prompt: 'select_account',
          },
        },
      });

      if (oauthError) {
        setError(oauthError.message || 'Failed to start Google sign-in.');
        setIsPending(false);
        setIsGooglePending(false);
      }
    } catch (e) {
      setError('An unexpected error occurred: ' + String(e));
      setIsPending(false);
      setIsGooglePending(false);
    }
  };

  return (
    <div style={{ 
      width: '100%', 
      height: '100vh',
      display: 'flex',
      overflow: 'hidden',
      backgroundColor: 'var(--bg-primary)',
    }}>
      {/* Left Panel - Hidden on mobile */}
      <div className="hidden md:flex" style={{
        flex: 1,
        backgroundColor: 'var(--bg-secondary)', // Uses theme secondary background
        position: 'relative',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden'
      }}>
        {/* Concentric circles background */}
        <div style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: 'radial-gradient(circle at center, transparent 0%, transparent 15%, var(--border-subtle) 15.5%, transparent 16%, transparent 30%, var(--border-subtle) 30.5%, transparent 31%, transparent 45%, var(--border-subtle) 45.5%, transparent 46%, transparent 60%, var(--border-subtle) 60.5%, transparent 61%, transparent 75%, var(--border-subtle) 75.5%, transparent 76%)',
          backgroundSize: '100% 100%'
        }}></div>
        
        <AnimatePresence mode="wait">
          <motion.div 
            key={isLogin ? 'login' : (isClientSignup ? 'client-signup' : 'signup')}
            initial={{ opacity: 0, scale: 0.9, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -10 }}
            transition={{ duration: 0.4 }}
            style={{ zIndex: 10, textAlign: 'center', maxWidth: '80%' }}
          >
            <h2 style={{ 
              fontSize: '46px', 
              fontWeight: 800, 
              color: 'var(--text-primary)', 
              textShadow: '0 4px 24px var(--hero-glow-4)',
              letterSpacing: '1px',
              lineHeight: '1.2',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '16px'
            }}>
              <img src="/logo.png" alt="CreateForEarn Logo" style={{ height: '76px', width: '76px', borderRadius: '16px', objectFit: 'cover', boxShadow: '0 8px 24px rgba(0,0,0,0.12)' }} />
              <div>
                CreateForEarn
              </div>
            </h2>
          </motion.div>
        </AnimatePresence>

        {/* Floating Icons (Reddit/Community Theme) */}
        {/* Alien/Snoo equivalent */}
        <motion.div animate={{ y: [0, -12, 0] }} transition={{ repeat: Infinity, duration: 4.2, ease: "easeInOut" }} style={{ position: 'absolute', bottom: '15%', right: '20%' }}>
          <div style={{ color: 'var(--text-muted)', filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.15))' }}>
            <UserIcon size={48} />
          </div>
        </motion.div>
        {/* Upvote */}
        <motion.div animate={{ y: [0, 15, 0] }} transition={{ repeat: Infinity, duration: 5, ease: "easeInOut" }} style={{ position: 'absolute', top: '25%', left: '10%' }}>
          <div style={{ color: 'var(--accent-orange)', filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.15))' }}>
            <ArrowUp size={42} />
          </div>
        </motion.div>
        {/* Coins/Karma */}
        <motion.div animate={{ y: [0, -10, 0] }} transition={{ repeat: Infinity, duration: 4.5, ease: "easeInOut" }} style={{ position: 'absolute', top: '35%', right: '12%' }}>
          <div style={{ color: 'var(--accent-cyan)', filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.15))' }}>
            <Coins size={36} />
          </div>
        </motion.div>
        {/* Comments */}
        <motion.div animate={{ y: [0, 8, 0] }} transition={{ repeat: Infinity, duration: 3.8, ease: "easeInOut" }} style={{ position: 'absolute', bottom: '25%', left: '15%' }}>
          <div style={{ color: 'var(--accent-blue)', filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.15))' }}>
            <MessageSquare size={40} />
          </div>
        </motion.div>
        {/* Award */}
        <motion.div animate={{ y: [0, -8, 0] }} transition={{ repeat: Infinity, duration: 5.5, ease: "easeInOut" }} style={{ position: 'absolute', top: '42%', left: '32%' }}>
           <div style={{ color: 'var(--accent-green)', filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.15))' }}>
            <Trophy size={44} />
           </div>
        </motion.div>
        {/* Floating Dollars */}
        <motion.div animate={{ y: [0, -15, 0], rotate: [0, 10, 0] }} transition={{ repeat: Infinity, duration: 4.8, ease: "easeInOut" }} style={{ position: 'absolute', top: '15%', right: '35%' }}>
          <div style={{ color: '#10b981', filter: 'drop-shadow(0 4px 12px rgba(16,185,129,0.25))', fontSize: '56px', fontWeight: 900, fontFamily: 'monospace', userSelect: 'none' }}>
            $
          </div>
        </motion.div>
        <motion.div animate={{ y: [0, 12, 0], rotate: [0, -10, 0] }} transition={{ repeat: Infinity, duration: 3.5, ease: "easeInOut" }} style={{ position: 'absolute', bottom: '30%', right: '45%' }}>
          <div style={{ color: '#10b981', filter: 'drop-shadow(0 4px 12px rgba(16,185,129,0.25))', fontSize: '38px', fontWeight: 900, fontFamily: 'monospace', userSelect: 'none' }}>
            $
          </div>
        </motion.div>
      </div>

      {/* Right Panel - Form / Coming Soon */}
      <div style={{ 
        flex: 1, 
        backgroundColor: 'var(--bg-primary)', 
        padding: '48px',
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto'
      }}>
        <div style={{ maxWidth: '400px', width: '100%', margin: 'auto' }}>
          <Link 
            href="/" 
            style={{ 
              display: 'inline-flex', alignItems: 'center', gap: '6px', 
              color: 'var(--text-secondary)', fontSize: '14px', 
              textDecoration: 'none', marginBottom: '32px',
              fontWeight: 500, transition: 'color 0.2s',
            }}
            onMouseOver={(e) => e.currentTarget.style.color = 'var(--text-primary)'}
            onMouseOut={(e) => e.currentTarget.style.color = 'var(--text-secondary)'}
          >
            <ArrowLeft size={16} />
            Back to homepage
          </Link>
          
          <AnimatePresence mode="wait">
            <motion.div 
              key={isForgotPassword ? 'forgot-header' : (isLogin ? 'login-header' : (isClientSignup ? 'client-header' : 'signup-header'))}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.3 }}
              style={{ marginBottom: '24px' }}
            >
              <h1 style={{ fontSize: '28px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px' }}>
                {isForgotPassword 
                  ? 'Reset password' 
                  : (isLogin 
                    ? 'Welcome back' 
                    : (isClientSignup 
                      ? 'Brand & Client Portal' 
                      : 'Create an account'))}
              </h1>
              <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
                {isForgotPassword 
                  ? 'Enter your email to receive a reset link' 
                  : (isLogin 
                    ? 'Sign in to your account to continue' 
                    : (isClientSignup 
                      ? 'Register your brand to start launching campaigns' 
                      : 'Join us and start earning today'))}
              </p>
            </motion.div>
          </AnimatePresence>

          <AnimatePresence mode="wait">
            <motion.form 
              key={isForgotPassword ? 'forgot-form' : (isLogin ? 'login-form' : (isClientSignup ? 'client-form' : 'signup-form'))}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
              onSubmit={async (e) => {
                e.preventDefault();
                setError(null);
                setMessage(null);
                setIsPending(true);
                const formData = new FormData(e.currentTarget);
                try {
                  if (isForgotPassword) {
                    const origin = window.location.origin;
                    const res = await requestPasswordReset(formData, origin);
                    if (res?.error) {
                      setError(res.error);
                      setIsPending(false);
                    } else if (res?.success) {
                      setMessage(res?.message || 'Password reset link sent!');
                      setIsPending(false);
                    }
                  } else if (isLogin) {
                    const res = await login(formData);
                    if (res?.error) {
                      setError(res.error);
                      setIsPending(false);
                    } else if (res?.success) {
                      router.push('/dashboard');
                      // Keep isPending true so the overlay stays visible during redirect
                    }
                  } else {
                    if (formData.get('password') !== formData.get('confirmPassword')) {
                      setError("Passwords do not match");
                      setIsPending(false);
                      return;
                    }
                    const origin = window.location.origin;
                    const res = await signup(formData, origin);
                    if (res?.error) {
                      setError(res.error);
                      setIsPending(false);
                    } else if (res?.success) {
                      if (res.message) {
                        setMessage(res.message);
                        setIsPending(false);
                      } else {
                        router.push('/dashboard');
                        // Keep isPending true so the overlay stays visible during redirect
                      }
                    }
                  }
                } catch (e) {
                  setError("An unexpected error occurred: " + String(e));
                  setIsPending(false);
                }
              }}
            >
              <input type="hidden" name="requestedRole" value={isClient ? 'client' : 'worker'} />

              {!isLogin && !isForgotPassword && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
                    {isClientSignup ? 'Brand / Company Name' : 'Full Name'} <span style={{color: '#ef4444'}}>*</span>
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input type="text" name="fullName" placeholder={isClientSignup ? "e.g. BrandStudio or Acme Media" : "Enter your full name"} style={{ 
                      width: '100%', 
                      backgroundColor: 'var(--bg-elevated)', 
                      border: '1px solid var(--border-subtle)', 
                      borderRadius: '8px', 
                      padding: '12px 14px', 
                      color: 'var(--text-primary)', 
                      fontSize: '14px', 
                      outline: 'none', 
                      transition: 'border 0.2s, background-color 0.2s' 
                    }} required 
                    onFocus={(e) => {
                      e.target.style.borderColor = 'var(--border-medium)';
                      e.target.style.backgroundColor = 'var(--bg-primary)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = 'var(--border-subtle)';
                      e.target.style.backgroundColor = 'var(--bg-elevated)';
                    }}
                    />
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>Email <span style={{color: '#ef4444'}}>*</span></label>
                <div style={{ position: 'relative' }}>
                  <input type="email" name="email" placeholder="Enter your email address" style={{ 
                    width: '100%', 
                    backgroundColor: 'var(--bg-elevated)', 
                    border: '1px solid var(--border-subtle)', 
                    borderRadius: '8px', 
                    padding: '12px 14px', 
                    color: 'var(--text-primary)', 
                    fontSize: '14px', 
                    outline: 'none', 
                    transition: 'border 0.2s, background-color 0.2s' 
                  }} required 
                  onFocus={(e) => {
                    e.target.style.borderColor = 'var(--border-medium)';
                    e.target.style.backgroundColor = 'var(--bg-primary)';
                  }}
                  onBlur={(e) => {
                    e.target.style.borderColor = 'var(--border-subtle)';
                    e.target.style.backgroundColor = 'var(--bg-elevated)';
                  }}
                  />
                </div>
              </div>

              {!isForgotPassword && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>Password <span style={{color: '#ef4444'}}>*</span></label>
                  <div style={{ position: 'relative' }}>
                    <input type={showPassword ? "text" : "password"} name="password" placeholder={isLogin ? "Enter your password" : "Create a password"} minLength={8} style={{ 
                      width: '100%', 
                      backgroundColor: 'var(--bg-elevated)', 
                      border: '1px solid var(--border-subtle)', 
                      borderRadius: '8px', 
                      padding: '12px 40px 12px 14px', 
                      color: 'var(--text-primary)', 
                      fontSize: '14px', 
                      outline: 'none', 
                      transition: 'border 0.2s, background-color 0.2s' 
                    }} required={!isForgotPassword} 
                    onFocus={(e) => {
                      e.target.style.borderColor = 'var(--border-medium)';
                      e.target.style.backgroundColor = 'var(--bg-primary)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = 'var(--border-subtle)';
                      e.target.style.backgroundColor = 'var(--bg-elevated)';
                    }}
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                      {showPassword ? <Eye size={18} /> : <EyeOff size={18} />}
                    </button>
                  </div>
                  {!isLogin && (
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: '1.4', marginTop: '2px' }}>
                      Password must be at least 8 characters long.
                    </div>
                  )}
                </div>
              )}

              {!isLogin && !isForgotPassword && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>Confirm Password <span style={{color: '#ef4444'}}>*</span></label>
                  <div style={{ position: 'relative' }}>
                    <input type={showPassword ? "text" : "password"} name="confirmPassword" placeholder="Confirm your password" style={{ 
                      width: '100%', 
                      backgroundColor: 'var(--bg-elevated)', 
                      border: '1px solid var(--border-subtle)', 
                      borderRadius: '8px', 
                      padding: '12px 40px 12px 14px', 
                      color: 'var(--text-primary)', 
                      fontSize: '14px', 
                      outline: 'none', 
                      transition: 'border 0.2s, background-color 0.2s' 
                    }} required={!isForgotPassword} 
                    onFocus={(e) => {
                      e.target.style.borderColor = 'var(--border-medium)';
                      e.target.style.backgroundColor = 'var(--bg-primary)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = 'var(--border-subtle)';
                      e.target.style.backgroundColor = 'var(--bg-elevated)';
                    }}
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                      {showPassword ? <Eye size={18} /> : <EyeOff size={18} />}
                    </button>
                  </div>
                </div>
              )}

              {!isLogin && !isForgotPassword && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    Referral Code
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 400, fontStyle: 'italic' }}>(optional)</span>
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      name="referralCode"
                      value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value)}
                      placeholder="Enter referral code if you have one"
                      maxLength={8}
                      style={{ 
                      width: '100%', 
                      backgroundColor: 'var(--bg-elevated)', 
                      border: '1px solid var(--border-subtle)', 
                      borderRadius: '8px', 
                      padding: '12px 14px', 
                      color: 'var(--text-primary)', 
                      fontSize: '14px', 
                      outline: 'none', 
                      transition: 'border 0.2s, background-color 0.2s',
                      textTransform: 'uppercase',
                      letterSpacing: '2px',
                      fontFamily: 'monospace'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = 'var(--border-medium)';
                      e.target.style.backgroundColor = 'var(--bg-primary)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = 'var(--border-subtle)';
                      e.target.style.backgroundColor = 'var(--bg-elevated)';
                    }}
                    />
                  </div>
                </div>
              )}

              {error && (
                <div style={{ 
                  padding: '14px', 
                  background: 'rgba(239, 68, 68, 0.1)', 
                  color: '#ef4444', 
                  borderRadius: '8px', 
                  fontSize: '13px', 
                  border: '1px solid rgba(239, 68, 68, 0.2)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  lineHeight: '1.4',
                  marginTop: '12px'
                }}>
                  <div>
                    {typeof error === 'string' ? error : JSON.stringify(error)}
                  </div>
                  {typeof error === 'string' && error.toLowerCase().includes('rate limit') && (
                    <div style={{ 
                      marginTop: '6px', 
                      paddingTop: '8px', 
                      borderTop: '1px solid rgba(239, 68, 68, 0.2)', 
                      color: 'var(--text-secondary)',
                      fontSize: '12px'
                    }}>
                      <strong style={{ color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '4px' }}>
                        🔧 Developer Note:
                      </strong>
                      Supabase restricts email signups using the built-in SMTP to 3 per hour. To resolve this:
                      <ol style={{ margin: '6px 0 0 16px', padding: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <li>Go to your <strong>Supabase Dashboard</strong>.</li>
                        <li>Navigate to <strong>Authentication</strong> &gt; <strong>Providers</strong> &gt; <strong>Email</strong>.</li>
                        <li>Disable <strong>Confirm email</strong> (this allows automatic login on signup) or adjust the <strong>Rate Limits</strong>.</li>
                      </ol>
                    </div>
                  )}
                </div>
              )}

              {message && (
                <div style={{ padding: '12px', background: 'rgba(34, 197, 94, 0.1)', color: '#22c55e', borderRadius: '8px', fontSize: '13px', border: '1px solid rgba(34, 197, 94, 0.2)', marginTop: '12px' }}>
                  {message}
                </div>
              )}

              {isLogin && !isForgotPassword && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '-4px' }}>
                  <button 
                    type="button"
                    onClick={() => {
                      setIsForgotPassword(true);
                      setError(null);
                      setMessage(null);
                    }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'var(--accent-blue)', fontSize: '13px', textDecoration: 'none', fontWeight: 500 }}
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              <button type="submit" disabled={isPending} style={{ 
                marginTop: '8px', 
                padding: '14px', 
                width: '100%', 
                backgroundColor: 'var(--text-primary)', 
                color: 'var(--bg-primary)', 
                border: 'none', 
                borderRadius: '8px', 
                display: 'flex', 
                justifyContent: 'center', 
                alignItems: 'center', 
                gap: '8px',
                fontSize: '14px',
                fontWeight: 600,
                cursor: isPending ? 'not-allowed' : 'pointer',
                opacity: isPending ? 0.7 : 1,
                transition: 'opacity 0.2s'
              }}
              onMouseOver={(e) => { if (!isPending) e.currentTarget.style.opacity = '0.8' }}
              onMouseOut={(e) => { if (!isPending) e.currentTarget.style.opacity = '1' }}
              >
                {isPending ? (
                  isForgotPassword ? 'Sending link...' : (isLogin ? 'Signing in...' : (isClientSignup ? 'Registering Brand...' : 'Creating account...'))
                ) : (
                  <>{isForgotPassword ? 'Send Reset Link' : (isLogin ? 'Sign in' : (isClientSignup ? 'Register Brand Account' : 'Sign up'))} <ArrowRight size={16} /></>
                )}
              </button>
            </motion.form>
          </AnimatePresence>

          {SHOW_GOOGLE_AUTH && !isForgotPassword && (
            <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-subtle)' }} />
                <span style={{ fontSize: '12px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 500 }}>
                  or
                </span>
                <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-subtle)' }} />
              </div>

              <button
                type="button"
                onClick={handleGoogleAuth}
                disabled={isPending}
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-medium)',
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '10px',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: isPending ? 'not-allowed' : 'pointer',
                  opacity: isPending ? 0.7 : 1,
                  transition: 'background-color 0.2s, border-color 0.2s'
                }}
                onMouseOver={(e) => {
                  if (!isPending) {
                    e.currentTarget.style.backgroundColor = 'var(--bg-secondary)';
                    e.currentTarget.style.borderColor = 'var(--text-muted)';
                  }
                }}
                onMouseOut={(e) => {
                  if (!isPending) {
                    e.currentTarget.style.backgroundColor = 'var(--bg-elevated)';
                    e.currentTarget.style.borderColor = 'var(--border-medium)';
                  }
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                  <path fill="#34A853" d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.225 1.16-3.25 0-6.01-2.19-6.99-5.14H1.01v3.14C3.05 21.2 7.21 24 12 24Z" />
                  <path fill="#FBBC05" d="M5.01 14.01c-.25-.73-.39-1.51-.39-2.31s.14-1.58.39-2.31V6.25H1.01C.37 7.52 0 8.95 0 11.7s.37 4.18 1.01 5.45l4-3.14Z" />
                  <path fill="#EA4335" d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.8 1.01 6.85l4 3.14c.98-2.95 3.74-5.24 6.99-5.24Z" />
                </svg>
                <span>{isGooglePending ? 'Redirecting to Google...' : 'Continue with Google'}</span>
              </button>
            </div>
          )}

          <div style={{ marginTop: '28px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px' }}>
            {isForgotPassword ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: '14px', margin: 0 }}>
                Remember your password?{' '}
                <button 
                  type="button"
                  onClick={() => {
                    setIsForgotPassword(false);
                    setIsLogin(true);
                    setError(null);
                    setMessage(null);
                  }}
                  style={{ 
                    color: 'var(--text-primary)', 
                    fontSize: '14px', 
                    fontWeight: 600, 
                    background: 'none', 
                    border: 'none', 
                    cursor: 'pointer',
                    padding: 0
                  }}
                >
                  Sign in
                </button>
              </p>
            ) : isClientSignup ? (
              <>
                <p style={{ color: 'var(--text-secondary)', fontSize: '14px', margin: 0 }}>
                  Already have a Brand Account?{' '}
                  <button 
                    type="button"
                    onClick={() => {
                      setIsForgotPassword(false);
                      setIsLogin(true);
                      setError(null);
                      setMessage(null);
                    }}
                    style={{ 
                      color: 'var(--text-primary)', 
                      fontSize: '14px', 
                      fontWeight: 600, 
                      background: 'none', 
                      border: 'none', 
                      cursor: 'pointer',
                      padding: 0
                    }}
                  >
                    Sign in
                  </button>
                </p>
                <Link
                  href="/signup"
                  style={{
                    color: 'var(--text-muted)',
                    fontSize: '13px',
                    textDecoration: 'none',
                    fontWeight: 500,
                    transition: 'color 0.15s'
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--text-primary)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-muted)'; }}
                >
                  Want to earn as a Creator? <span style={{ textDecoration: 'underline' }}>Sign up as Creator</span>
                </Link>
              </>
            ) : (
              <p style={{ color: 'var(--text-secondary)', fontSize: '14px', margin: 0 }}>
                {isLogin ? "Don't have an account? " : "Already have an account? "}
                <button 
                  type="button"
                  onClick={() => {
                    setIsForgotPassword(false);
                    setIsLogin(!isLogin);
                    setError(null);
                    setMessage(null);
                  }}
                  style={{ 
                    color: 'var(--text-primary)', 
                    fontSize: '14px', 
                    fontWeight: 600, 
                    background: 'none', 
                    border: 'none', 
                    cursor: 'pointer',
                    padding: 0
                  }}
                >
                  {isLogin ? 'Sign up' : 'Sign in'}
                </button>
              </p>
            )}

            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', marginTop: '6px' }}>
              <p style={{ color: 'var(--text-muted)', fontSize: '13px', margin: 0, fontWeight: 500 }}>
                For any query join our discord:
              </p>

              <a 
                href="https://discord.gg/bPvREGCzKC" 
                target="_blank" 
                rel="noreferrer" 
                style={{ 
                  display: 'inline-flex', 
                  alignItems: 'center', 
                  justifyContent: 'center', 
                  gap: '10px',
                  width: '100%',
                  backgroundColor: '#5865F2', 
                  color: '#ffffff', 
                  padding: '12px 16px', 
                  borderRadius: '8px', 
                  textDecoration: 'none', 
                  fontWeight: 600, 
                  fontSize: '14px',
                  boxShadow: '0 4px 14px rgba(88, 101, 242, 0.25)',
                  transition: 'all 0.2s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#4752C4';
                  e.currentTarget.style.boxShadow = '0 6px 20px rgba(88, 101, 242, 0.4)';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#5865F2';
                  e.currentTarget.style.boxShadow = '0 4px 14px rgba(88, 101, 242, 0.25)';
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
              >
                <svg width="20" height="15" viewBox="0 0 127.14 96.36" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path fill="#ffffff" d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.79,32.65-1.71,56.6.54,80.21h0A105.73,105.73,0,0,0,32.71,96.36,77.7,77.7,0,0,0,39.6,85.25a68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a68.68,68.68,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1,105.25,105.25,0,0,0,32.19-16.14c0,0,.04-.06.09-.09C129.24,52.84,122.09,29.11,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53s5-12.74,11.43-12.74S54,46,53.89,53,48.84,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.31,60,73.31,53s5-12.74,11.43-12.74S96.1,46,96,53,91,65.69,84.69,65.69Z"/>
                </svg>
                <span>Join our Discord</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen 'Please Wait' overlay loader */}
      {isPending && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.65)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          gap: '16px'
        }}>
          <div style={{
            width: '44px',
            height: '44px',
            border: '3px solid rgba(255,255,255,0.1)',
            borderTop: '3px solid var(--accent-blue)',
            borderRadius: '50%',
            animation: 'spin 1s infinite linear'
          }} />
          <style>{`
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          `}</style>
          <h3 style={{ color: 'var(--text-primary)', fontSize: '18px', fontWeight: 700, margin: 0 }}>Please wait</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '14px', margin: 0 }}>
            {isGooglePending
              ? 'Redirecting to Google...'
              : (isForgotPassword ? 'Sending reset link...' : (isLogin ? 'Signing you in...' : 'Setting up your profile...'))}
          </p>
        </div>
      )}
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={
      <div style={{
        display: 'flex',
        minHeight: '100vh',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg-primary)',
        color: 'var(--text-muted)'
      }}>
        Loading...
      </div>
    }>
      <AuthPageContent />
    </Suspense>
  );
}

