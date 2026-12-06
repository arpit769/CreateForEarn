'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { submitTaskWork } from '@/actions/tasks';
import { createClient } from '@/utils/supabase/client';
import { 
  CheckCircle2, Clock, Upload, Link as LinkIcon, FileText, 
  AlertCircle, Image as ImageIcon, MessageSquare, X, Eye, ShieldAlert,
  Download, Copy, Check, Type, ExternalLink, Search, ArrowBigUp, Share2,
  ThumbsUp, CornerDownRight, Video, UserPlus, Film, PlaySquare
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { parseMediaItems, downloadMediaAsset } from '@/utils/media';
import { parseCommentItems, isMultiCommentTask, getAssignedCommentText } from '@/utils/comments';
import { parseStructuredInstructions } from '@/utils/instructions';

function ClaimTimer({ claimedAt, status, fullBanner = false }: { claimedAt: string; status: string; fullBanner?: boolean }) {
  const [timeLeft, setTimeLeft] = useState<{ minutes: number; seconds: number; isExpired: boolean; text: string }>({
    minutes: 60,
    seconds: 0,
    isExpired: false,
    text: '60m 00s'
  });

  useEffect(() => {
    if (status !== 'claimed') return;

    const updateTimer = () => {
      const claimedTime = new Date(claimedAt).getTime();
      const now = Date.now();
      const elapsed = now - claimedTime;
      const remaining = 60 * 60 * 1000 - elapsed;

      if (remaining <= 0) {
        setTimeLeft({ minutes: 0, seconds: 0, isExpired: true, text: 'Expired' });
      } else {
        const totalSeconds = Math.floor(remaining / 1000);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        setTimeLeft({
          minutes,
          seconds,
          isExpired: false,
          text: `${minutes}m ${seconds < 10 ? '0' : ''}${seconds}s`
        });
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [claimedAt, status]);

  if (status !== 'claimed') return null;

  if (fullBanner) {
    if (timeLeft.isExpired) {
      return (
        <div style={{
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.3)',
          borderRadius: '12px',
          padding: '14px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          color: '#ef4444'
        }}>
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <div style={{ fontSize: '13px', lineHeight: '1.4' }}>
            <p style={{ fontWeight: 700, margin: '0 0 2px 0' }}>1-Hour Time Expired</p>
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>This task claim has expired (1-hour time limit exceeded). It is currently under admin review.</p>
          </div>
        </div>
      );
    }

    const isUrgent = timeLeft.minutes < 5;
    return (
      <div style={{
        background: isUrgent ? 'rgba(239, 68, 68, 0.1)' : 'rgba(245, 158, 11, 0.1)',
        border: `1px solid ${isUrgent ? 'rgba(239, 68, 68, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`,
        borderRadius: '12px',
        padding: '14px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        color: isUrgent ? '#ef4444' : '#f59e0b'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Clock size={18} style={{ flexShrink: 0 }} />
          <div style={{ fontSize: '13px', lineHeight: '1.4' }}>
            <p style={{ fontWeight: 700, margin: '0 0 2px 0' }}>Time Remaining to Submit</p>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '12px' }}>Submit within 1 hour to claim your payout.</p>
          </div>
        </div>
        <span style={{ fontSize: '16px', fontWeight: 800, fontFamily: 'monospace' }}>
          {timeLeft.text}
        </span>
      </div>
    );
  }

  if (timeLeft.isExpired) {
    return (
      <span style={{
        display: 'inline-flex', alignItems: 'center', gap: '4px',
        fontSize: '11px', fontWeight: 600, padding: '3px 8px', borderRadius: '20px',
        background: 'rgba(239, 68, 68, 0.12)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.3)'
      }}>
        <Clock size={11} /> Expired
      </span>
    );
  }

  const isUrgent = timeLeft.minutes < 5;

  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: '4px',
      fontSize: '11px', fontWeight: 600, padding: '3px 8px', borderRadius: '20px',
      background: isUrgent ? 'rgba(239, 68, 68, 0.12)' : 'rgba(245, 158, 11, 0.12)',
      color: isUrgent ? '#ef4444' : '#f59e0b',
      border: `1px solid ${isUrgent ? 'rgba(239, 68, 68, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`
    }}>
      <Clock size={11} /> {timeLeft.text}
    </span>
  );
}

function getPlatformActionStyle(platform?: string) {
  switch (platform) {
    case 'linkedin':
      return {
        background: 'linear-gradient(135deg, #0A66C2, #0077B5)',
        color: '#ffffff',
        border: 'none',
        boxShadow: '0 2px 10px rgba(10, 102, 194, 0.35)',
      };
    case 'instagram':
      return {
        background: 'linear-gradient(135deg, #833AB4, #FD1D1D, #F77737)',
        color: '#ffffff',
        border: 'none',
        boxShadow: '0 2px 10px rgba(225, 48, 108, 0.35)',
      };
    case 'quora':
      return {
        background: 'linear-gradient(135deg, #b92b27, #aa221e)',
        color: '#ffffff',
        border: 'none',
        boxShadow: '0 2px 10px rgba(185, 43, 39, 0.35)',
      };
    case 'x':
      return {
        background: '#000000',
        color: '#ffffff',
        border: '1px solid rgba(255, 255, 255, 0.2)',
        boxShadow: '0 2px 10px rgba(0, 0, 0, 0.4)',
      };
    case 'youtube':
      return {
        background: 'linear-gradient(135deg, #ef4444, #dc2626)',
        color: '#ffffff',
        border: 'none',
        boxShadow: '0 2px 10px rgba(239, 68, 68, 0.35)',
      };
    case 'reddit':
    default:
      return {
        background: 'linear-gradient(135deg, #ff4500, #ff5722)',
        color: '#ffffff',
        border: 'none',
        boxShadow: '0 2px 10px rgba(255, 69, 0, 0.35)',
      };
  }
}

export default function WorkerMyTasks({ initialClaims, isKarmaFarm = false }: { initialClaims: any[], isKarmaFarm?: boolean }) {
  const [claims, setClaims] = useState(initialClaims);
  const [search, setSearch] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState<'all' | 'reddit' | 'youtube' | 'x' | 'quora' | 'instagram' | 'linkedin' | 'facebook'>('all');
  const [selectedClaim, setSelectedClaim] = useState<any | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  
  const searchParams = useSearchParams();

  useEffect(() => {
    setClaims(initialClaims);
  }, [initialClaims]);

  useEffect(() => {
    const query = searchParams.get('search');
    if (query !== null) {
      setSearch(query);
    }
    const platformParam = searchParams.get('platform');
    if (platformParam && ['all', 'reddit', 'youtube', 'x', 'quora', 'instagram', 'linkedin', 'facebook'].includes(platformParam.toLowerCase())) {
      setSelectedPlatform(platformParam.toLowerCase() as any);
    }
  }, [searchParams]);

  const [displayLimit, setDisplayLimit] = useState(24);

  useEffect(() => {
    setDisplayLimit(24);
  }, [search, selectedPlatform]);

  const platformCounts = useMemo(() => {
    const counts = { all: claims.length, reddit: 0, youtube: 0, x: 0, quora: 0, instagram: 0, linkedin: 0, facebook: 0 };
    claims.forEach(c => {
      const p = (c.tasks?.platform || 'reddit').toLowerCase();
      if (p === 'youtube') counts.youtube++;
      else if (p === 'x' || p === 'twitter') counts.x++;
      else if (p === 'quora') counts.quora++;
      else if (p === 'instagram') counts.instagram++;
      else if (p === 'linkedin') counts.linkedin++;
      else if (p === 'facebook') counts.facebook++;
      else counts.reddit++;
    });
    return counts;
  }, [claims]);

  const filteredClaims = claims.filter(c => {
    const task = c.tasks;
    if (!task) return false;

    // Platform filtering
    const taskPlatform = (task.platform || 'reddit').toLowerCase();
    if (selectedPlatform !== 'all') {
      if (selectedPlatform === 'reddit' && taskPlatform !== 'reddit') return false;
      if (selectedPlatform === 'x' && taskPlatform !== 'x' && taskPlatform !== 'twitter') return false;
      if (selectedPlatform !== 'reddit' && selectedPlatform !== 'x' && taskPlatform !== selectedPlatform) return false;
    }

    const q = search.toLowerCase();
    const clientTaskId = (task as any).custom_id || task.instructions?.match(/\[Client Task ID:\s*([A-Za-z0-9_-]+)\]/i)?.[1] || null;
    const seqMatch = clientTaskId
      ? (clientTaskId.toLowerCase().includes(q) || `#${clientTaskId}`.toLowerCase().includes(q) || `task id: ${clientTaskId}`.toLowerCase().includes(q))
      : Boolean((task.task_seq_id && `task id: ${task.task_seq_id}`.toLowerCase().includes(q)) ||
         (task.task_seq_id && String(task.task_seq_id).includes(q)));

    return (
      (task.title || '').toLowerCase().includes(q) ||
      (task.instructions || '').toLowerCase().includes(q) ||
      (task.subreddits?.name || '').toLowerCase().includes(q) ||
      seqMatch
    );
  });

  const visibleClaims = filteredClaims.slice(0, displayLimit);

  // Form state per claim
  const [formData, setFormData] = useState<Record<string, { reddit_url: string, screenshot_url?: string }>>({});
  const [imageFiles, setImageFiles] = useState<{ [claimId: string]: File | null }>({});
  const [imagePreviews, setImagePreviews] = useState<{ [claimId: string]: string | null }>({});
  const [uploadingImage, setUploadingImage] = useState(false);

  const copyToClipboard = (text: string, fieldId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldId);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleDownloadImage = async (imageUrl: string, filename = 'reddit-task-asset.png') => {
    try {
      const res = await fetch(imageUrl);
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (e) {
      window.open(imageUrl, '_blank');
    }
  };

  const isClaimExpired = (claim: any) => {
    if (!claim) return true;
    if (claim.status === 'expired') return true;
    if (claim.tasks?.task_category === 'karma_farm') return false;
    if (claim.status === 'claimed' && claim.claimed_at) {
      const elapsed = Date.now() - new Date(claim.claimed_at).getTime();
      return elapsed >= 60 * 60 * 1000;
    }
    return false;
  };

  // Initialize form data if opening a claim
  const handleOpenClaim = (claim: any) => {
    if (isClaimExpired(claim)) return;
    setSelectedClaim(claim);
    setFormData(prev => ({
      ...prev,
      [claim.id]: {
        reddit_url: prev[claim.id]?.reddit_url ?? claim.reddit_url ?? '',
        screenshot_url: prev[claim.id]?.screenshot_url ?? claim.screenshot_url ?? ''
      }
    }));
  };

  const handleInputChange = (claimId: string, field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [claimId]: {
        reddit_url: prev[claimId]?.reddit_url ?? '',
        screenshot_url: prev[claimId]?.screenshot_url ?? '',
        [field]: value ?? ''
      }
    }));
  };

  const handleScreenshotFile = (claimId: string, file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('Please select a valid image file (PNG, JPG, WEBP).');
      return;
    }
    if (imagePreviews[claimId] && imagePreviews[claimId]!.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreviews[claimId]!);
    }
    setImageFiles(prev => ({ ...prev, [claimId]: file }));
    setImagePreviews(prev => ({ ...prev, [claimId]: URL.createObjectURL(file) }));
  };

  const handleRemoveScreenshot = (claimId: string) => {
    if (imagePreviews[claimId] && imagePreviews[claimId]!.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreviews[claimId]!);
    }
    setImageFiles(prev => ({ ...prev, [claimId]: null }));
    setImagePreviews(prev => ({ ...prev, [claimId]: null }));
    handleInputChange(claimId, 'screenshot_url', '');
  };

  const handleSubmit = async (claimId: string, isUpvoteTask: boolean) => {
    const data = formData[claimId];
    const file = imageFiles[claimId];
    let screenshotUrl = data?.screenshot_url?.trim() || '';

    if (isUpvoteTask) {
      if (!screenshotUrl && !file) {
        alert("Please upload or provide a screenshot proof of your action.");
        return;
      }
    } else {
      if (!data?.reddit_url?.trim()) {
        alert("Please provide the post or comment URL before submitting.");
        return;
      }
    }
    
    setSubmittingId(claimId);
    
    // If a screenshot file was selected, upload it to supabase storage
    if (file) {
      setUploadingImage(true);
      try {
        const supabase = createClient();
        const fileExt = file.name.split('.').pop();
        const fileName = `proof_${Date.now()}_${Math.random().toString(36).substring(2)}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from('task_images')
          .upload(fileName, file);

        if (uploadError) {
          alert('Failed to upload screenshot image: ' + uploadError.message);
          setSubmittingId(null);
          setUploadingImage(false);
          return;
        }

        const { data: pubData } = supabase.storage.from('task_images').getPublicUrl(fileName);
        screenshotUrl = pubData.publicUrl;
      } catch (err: any) {
        alert('Upload failed: ' + (err?.message || 'Unknown error'));
        setSubmittingId(null);
        setUploadingImage(false);
        return;
      }
      setUploadingImage(false);
    }

    const form = new FormData();
    form.append('claim_id', claimId);
    if (data?.reddit_url?.trim()) {
      form.append('reddit_url', data.reddit_url.trim());
    }
    if (screenshotUrl) {
      form.append('screenshot_url', screenshotUrl);
    }
    
    const res = await submitTaskWork(form);
    
    if (res.error) {
      alert("Failed to submit work: " + res.error);
      setSubmittingId(null);
    } else {
      // Update local claims state
      const updatedClaims = claims.map(c => 
        c.id === claimId 
          ? { ...c, status: 'submitted', reddit_url: data?.reddit_url?.trim() || '', screenshot_url: screenshotUrl } 
          : c
      );
      setClaims(updatedClaims);
      setSubmittingId(null);
      setSelectedClaim(null); // Close modal
      alert("Work submitted successfully! Pending admin approval.");
    }
  };

  const getStatusDisplay = (status: string, isExpired?: boolean) => {
    if (isExpired || status === 'expired') {
      return { text: 'Expired', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.1)', border: 'rgba(239, 68, 68, 0.2)' };
    }
    switch(status) {
      case 'claimed': return { text: 'Action Required', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.1)', border: 'rgba(245, 158, 11, 0.2)' };
      case 'submitted': return { text: 'In Review', color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.1)', border: 'rgba(59, 130, 246, 0.2)' };
      case 'approved': return { text: 'Approved & Paid', color: '#10b981', bg: 'rgba(16, 185, 129, 0.1)', border: 'rgba(16, 185, 129, 0.2)' };
      case 'rejected': return { text: 'Rejected', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.1)', border: 'rgba(239, 68, 68, 0.2)' };
      case 'expired': return { text: 'Expired', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.1)', border: 'rgba(239, 68, 68, 0.2)' };
      default: return { text: status, color: '#6b7280', bg: 'rgba(107, 114, 128, 0.1)', border: 'rgba(107, 114, 128, 0.2)' };
    }
  };

  const getInstructions = (task: any) => {
    const parsed = parseStructuredInstructions(task.instructions, task.content_body);
    if (task.task_type === 'post' && (!parsed.effectiveContentCopy && !task.image_url && !task.post_link)) {
      return 'User will use their own content';
    }
    return parsed.notes || parsed.effectiveContentCopy || 'No special instructions.';
  };

  return (
    <div className="dashboard-content-container" style={{ maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ marginBottom: '32px' }}>
        <h1 style={{ fontSize: '28px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px' }}>
          {isKarmaFarm ? 'Active Karma Tasks' : 'My Tasks'}
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
          {isKarmaFarm ? 'Track and submit your claimed karma tasks within the 1-hour window.' : 'Track and submit work for your claimed tasks within the 1-hour window.'}
        </p>
      </div>

      {initialClaims.length === 0 ? (
        <div style={{ 
          background: 'var(--bg-elevated)', borderRadius: '16px', padding: '64px', 
          textAlign: 'center', border: '1px solid var(--border-subtle)' 
        }}>
          <FileText size={48} style={{ color: 'var(--text-muted)', margin: '0 auto 16px', opacity: 0.5 }} />
          <h2 style={{ fontSize: '20px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '8px' }}>No Claimed Tasks</h2>
          <p style={{ color: 'var(--text-secondary)' }}>You haven&apos;t claimed any tasks yet. Head over to Available Tasks to find work!</p>
        </div>
      ) : (
        <>
          {/* Controls Bar: Search & Platform Filters */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '28px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
              
              {/* Search Bar */}
              <div style={{ position: 'relative', width: '100%', maxWidth: '380px' }}>
                <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  placeholder="Search claimed tasks..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{ 
                    width: '100%', padding: '12px 16px 12px 44px', 
                    background: 'var(--bg-elevated)', border: '1px solid var(--border-medium)', 
                    borderRadius: '12px', color: 'var(--text-primary)', fontSize: '14px', outline: 'none' 
                  }}
                />
              </div>

              {/* Platform Filter Buttons */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {[
                  { id: 'all', label: 'All Tasks', icon: null, count: platformCounts.all, activeColor: 'var(--accent-blue)', activeBg: 'rgba(59, 130, 246, 0.12)' },
                  { id: 'reddit', label: 'Reddit', icon: <span style={{ color: '#FF4500', fontWeight: 700, fontSize: '13px' }}>r/</span>, count: platformCounts.reddit, activeColor: '#FF4500', activeBg: 'rgba(255, 69, 0, 0.12)' },
                  { id: 'youtube', label: 'YouTube', icon: <PlaySquare size={14} color="#FF0000" />, count: platformCounts.youtube, activeColor: '#FF0000', activeBg: 'rgba(255, 0, 0, 0.12)' },
                  { id: 'x', label: 'X (Twitter)', icon: (
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                    </svg>
                  ), count: platformCounts.x, activeColor: 'var(--text-primary)', activeBg: 'rgba(255, 255, 255, 0.1)' },
                  { id: 'quora', label: 'Quora', icon: <span style={{ color: '#b92b27', fontWeight: 900, fontSize: '13px' }}>Q</span>, count: platformCounts.quora, activeColor: '#b92b27', activeBg: 'rgba(185, 43, 39, 0.12)' },
                  { id: 'instagram', label: 'Instagram', icon: <span style={{ color: '#E1306C', fontWeight: 900, fontSize: '12px' }}>IG</span>, count: platformCounts.instagram, activeColor: '#E1306C', activeBg: 'rgba(225, 48, 108, 0.12)' },
                  { id: 'linkedin', label: 'LinkedIn', icon: <span style={{ color: '#0A66C2', fontWeight: 900, fontSize: '12px' }}>in</span>, count: platformCounts.linkedin, activeColor: '#0A66C2', activeBg: 'rgba(10, 102, 194, 0.12)' },
                  { id: 'facebook', label: 'Facebook', icon: <span style={{ color: '#1877F2', fontWeight: 900, fontSize: '12px' }}>f</span>, count: platformCounts.facebook, activeColor: '#1877F2', activeBg: 'rgba(24, 119, 242, 0.12)' },
                ].map((item) => {
                  const isActive = selectedPlatform === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setSelectedPlatform(item.id as any)}
                      style={{
                        padding: '8px 14px',
                        borderRadius: '10px',
                        fontSize: '13px',
                        fontWeight: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        background: isActive ? item.activeBg : 'var(--bg-elevated)',
                        color: isActive ? item.activeColor : 'var(--text-secondary)',
                        border: `1px solid ${isActive ? item.activeColor : 'var(--border-subtle)'}`,
                        boxShadow: isActive ? '0 2px 8px rgba(0,0,0,0.06)' : 'none'
                      }}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                      <span style={{
                        fontSize: '11px',
                        padding: '1px 6px',
                        borderRadius: '10px',
                        background: isActive ? 'rgba(0,0,0,0.1)' : 'var(--border-subtle)',
                        color: isActive ? item.activeColor : 'var(--text-muted)',
                        fontWeight: 700
                      }}>
                        {item.count}
                      </span>
                    </button>
                  );
                })}
              </div>

            </div>
          </div>

          {filteredClaims.length === 0 ? (
            <div style={{ 
              background: 'var(--bg-elevated)', borderRadius: '16px', padding: '64px', 
              textAlign: 'center', border: '1px solid var(--border-subtle)' 
            }}>
              <p style={{ color: 'var(--text-secondary)' }}>No tasks match your search criteria.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: '24px' }}>
              <AnimatePresence>
                {visibleClaims.map((claim) => {
              const task = claim.tasks;
              const expired = isClaimExpired(claim);
              const status = getStatusDisplay(claim.status, expired);
              const platformStyle = getPlatformActionStyle(task?.platform);
              
              return (
                <motion.div
                  key={claim.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  style={{ 
                    background: 'var(--bg-elevated)', borderRadius: '16px', 
                    border: '1px solid var(--border-subtle)', overflow: 'hidden',
                    display: 'flex', flexDirection: 'column',
                    minHeight: '245px',
                    boxShadow: '0 4px 20px rgba(0,0,0,0.05)',
                    opacity: expired ? 0.8 : 1
                  }}
                >
                  <div style={{ padding: '20px 24px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    
                    {/* Top: Subreddit & Status & Countdown */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', flex: 1 }}>
                        {task.platform === 'linkedin' ? (
                          task.post_link ? (
                            <a 
                              href={task.post_link}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              style={{ 
                                padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600,
                                background: '#0A66C2',
                                color: '#ffffff',
                                textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px',
                                boxShadow: '0 2px 6px rgba(10,102,194,0.2)'
                              }}
                            >
                              <span style={{ fontWeight: 800, fontSize: '11px' }}>in</span>
                              <span>{task.task_type === 'follow' ? 'LinkedIn Profile' : task.task_type === 'connect' ? 'LinkedIn Connect' : 'LinkedIn Link'}</span>
                              <ExternalLink size={10} />
                            </a>
                          ) : (
                            <span 
                              style={{ 
                                padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600,
                                background: '#0A66C2',
                                color: '#ffffff',
                                display: 'inline-flex', alignItems: 'center', gap: '5px',
                                boxShadow: '0 2px 6px rgba(10,102,194,0.2)'
                              }}
                            >
                              <span style={{ fontWeight: 800, fontSize: '11px' }}>in</span>
                              <span>LINKEDIN {task.task_type ? task.task_type.toUpperCase().replace('_', ' ') : 'TASK'}</span>
                            </span>
                          )
                        ) : task.platform === 'instagram' ? (
                          task.post_link ? (
                            <a 
                              href={task.post_link}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              style={{ 
                                padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600,
                                background: 'linear-gradient(135deg, #833AB4, #FD1D1D)',
                                color: '#ffffff',
                                textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px',
                                boxShadow: '0 2px 6px rgba(225,48,108,0.2)'
                              }}
                            >
                              <span style={{ fontWeight: 800, fontSize: '11px' }}>IG</span>
                              <span>{task.task_type === 'follow' ? 'Instagram Profile' : task.task_type === 'reel_view' ? 'Instagram Reel' : task.task_type === 'story_view' ? 'Instagram Story' : 'Instagram Link'}</span>
                              <ExternalLink size={10} />
                            </a>
                          ) : (
                            <span 
                              style={{ 
                                padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600,
                                background: 'linear-gradient(135deg, #833AB4, #FD1D1D)',
                                color: '#ffffff',
                                display: 'inline-flex', alignItems: 'center', gap: '5px',
                                boxShadow: '0 2px 6px rgba(225,48,108,0.2)'
                              }}
                            >
                              <span style={{ fontWeight: 800, fontSize: '11px' }}>IG</span>
                              <span>INSTAGRAM {task.task_type ? task.task_type.toUpperCase().replace('_', ' ') : 'TASK'}</span>
                            </span>
                          )
                        ) : task.platform === 'quora' ? (
                          task.post_link ? (
                            <a 
                              href={task.post_link}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              style={{ 
                                padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600,
                                background: '#b92b27',
                                color: '#ffffff',
                                textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px',
                                boxShadow: '0 2px 6px rgba(185,43,39,0.2)'
                              }}
                            >
                              <span style={{ fontWeight: 800, fontSize: '11px' }}>Q</span>
                              <span>{task.task_type === 'follow' ? 'Quora Profile' : task.task_type === 'follow_topic' ? 'Quora Topic' : 'Quora Link'}</span>
                              <ExternalLink size={10} />
                            </a>
                          ) : (
                            <span 
                              style={{ 
                                padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600,
                                background: '#b92b27',
                                color: '#ffffff',
                                display: 'inline-flex', alignItems: 'center', gap: '5px',
                                boxShadow: '0 2px 6px rgba(185,43,39,0.2)'
                              }}
                            >
                              <span style={{ fontWeight: 800, fontSize: '11px' }}>Q</span>
                              <span>QUORA {task.task_type ? task.task_type.toUpperCase().replace('_', ' ') : 'TASK'}</span>
                            </span>
                          )
                        ) : task.platform === 'x' ? (
                          task.post_link ? (
                            <a 
                              href={task.post_link}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              style={{ 
                                padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600,
                                background: 'var(--text-primary)',
                                color: 'var(--bg-card)',
                                textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px',
                                boxShadow: '0 2px 6px rgba(0,0,0,0.1)'
                              }}
                            >
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                              </svg>
                              <span>{task.task_type === 'follow' ? 'X Profile' : 'X Link'}</span>
                              <ExternalLink size={10} />
                            </a>
                          ) : (
                            <span 
                              style={{ 
                                padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600,
                                background: 'var(--text-primary)',
                                color: 'var(--bg-card)',
                                display: 'inline-flex', alignItems: 'center', gap: '5px',
                                boxShadow: '0 2px 6px rgba(0,0,0,0.1)'
                              }}
                            >
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                              </svg>
                              <span>X {task.task_type ? task.task_type.toUpperCase() : 'TASK'}</span>
                            </span>
                          )
                        ) : task.platform === 'youtube' ? (
                          task.post_link ? (
                            <a 
                              href={task.post_link}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              style={{ 
                                padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600,
                                background: '#ef4444',
                                color: '#ffffff',
                                textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px',
                                boxShadow: '0 2px 6px rgba(239, 68, 68, 0.25)'
                              }}
                            >
                              <PlaySquare size={11} />
                              <span>{task.task_type === 'subscribe' ? 'YouTube Channel' : 'YouTube Link'}</span>
                              <ExternalLink size={10} />
                            </a>
                          ) : (
                            <span 
                              style={{ 
                                padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600,
                                background: '#ef4444',
                                color: '#ffffff',
                                display: 'inline-flex', alignItems: 'center', gap: '5px',
                                boxShadow: '0 2px 6px rgba(239, 68, 68, 0.25)'
                              }}
                            >
                              <PlaySquare size={11} />
                              <span>YOUTUBE {task.task_type ? task.task_type.toUpperCase().replace('_', ' ') : 'TASK'}</span>
                            </span>
                          )
                        ) : (task.post_link || task.subreddits?.name ? (
                          <a 
                            href={task.post_link || `https://www.reddit.com/r/${task.subreddits?.name}`}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            style={{ 
                              padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600,
                              background: 'rgba(255, 69, 0, 0.12)',
                              color: '#ff4500',
                              border: '1px solid rgba(255, 69, 0, 0.3)',
                              textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px'
                            }}
                          >
                            <span style={{ fontWeight: 800, fontSize: '11px' }}>r/</span>
                            <span>{task.subreddits?.name ? task.subreddits.name : 'Reddit Link'}</span>
                            <ExternalLink size={10} />
                          </a>
                        ) : (
                          <span 
                            style={{ 
                              padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600,
                              background: 'rgba(255, 69, 0, 0.12)',
                              color: '#ff4500',
                              border: '1px solid rgba(255, 69, 0, 0.3)',
                              display: 'inline-flex', alignItems: 'center', gap: '4px'
                            }}
                          >
                            <span style={{ fontWeight: 800, fontSize: '11px' }}>r/</span>
                            <span>Reddit Task</span>
                          </span>
                        ))}

                        {task.flair && (
                          <span style={{
                            padding: '4px 8px', borderRadius: '20px', fontSize: '11px', fontWeight: 600,
                            background: 'rgba(255, 255, 255, 0.05)', color: 'var(--text-muted)',
                            border: '1px solid var(--border-subtle)'
                          }}>
                            🏷️ {task.flair}
                          </span>
                        )}
                      </div>
                      
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {claim.status === 'claimed' && !expired && !isKarmaFarm && (
                          <ClaimTimer claimedAt={claim.claimed_at} status={claim.status} />
                        )}
                        <span style={{ 
                          padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600,
                          background: status.bg, color: status.color, border: `1px solid ${status.border}`
                        }}>
                          {status.text}
                        </span>
                      </div>
                    </div>

                    {/* Middle: Title & Type & Payment */}
                    <div style={{ margin: '14px 0 10px 0' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                        {(() => {
                          const clientTaskId = (task as any).custom_id || task.instructions?.match(/\[Client Task ID:\s*([A-Za-z0-9_-]+)\]/i)?.[1] || null;
                          if (clientTaskId) {
                            return (
                              <span style={{ 
                                fontSize: '11px', fontWeight: 700, 
                                background: 'rgba(59, 130, 246, 0.15)', color: '#3b82f6', 
                                padding: '2px 8px', borderRadius: '6px', border: '1px solid rgba(59, 130, 246, 0.3)',
                                letterSpacing: '0.3px', display: 'inline-block'
                              }}>
                                #{clientTaskId}
                              </span>
                            );
                          }
                          return task.task_seq_id ? (
                            <span style={{ 
                              fontSize: '11px', fontWeight: 700, 
                              background: 'rgba(99, 102, 241, 0.15)', color: '#818cf8', 
                              padding: '2px 8px', borderRadius: '6px', border: '1px solid rgba(99, 102, 241, 0.3)',
                              letterSpacing: '0.3px', display: 'inline-block'
                            }}>
                              #{task.task_seq_id}
                            </span>
                          ) : null;
                        })()}
                        <h3 style={{ 
                          fontSize: '16px', fontWeight: 600, color: 'var(--text-primary)',
                          lineHeight: '1.3', flex: 1, margin: 0,
                          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden'
                        }}>
                          {task.title}
                        </h3>
                      </div>
                      
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '8px 0 4px 0' }}>
                        <span style={{ 
                          fontSize: '12px', color: 'var(--text-muted)', fontWeight: 500,
                          display: 'flex', alignItems: 'center', gap: '6px'
                        }}>
                          {task.platform === 'x' && (
                            <span style={{
                              padding: '2px 6px', borderRadius: '4px',
                              background: 'var(--text-primary)', color: 'var(--bg-card)',
                              display: 'inline-flex', alignItems: 'center', gap: '3px',
                              fontSize: '10px', fontWeight: 700
                            }}>
                              <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                              </svg>
                              X
                            </span>
                          )}
                          {task.task_type === 'answer' && (
                            <>
                              <MessageSquare size={13} color="#b92b27" /> Answer
                            </>
                          )}
                          {task.task_type === 'follow_topic' && (
                            <>
                              <UserPlus size={13} color="#b92b27" /> Follow Topic
                            </>
                          )}
                          {task.task_type === 'share' && (
                            <>
                              <Share2 size={13} color="#b92b27" /> Share
                            </>
                          )}
                          {task.task_type === 'post' && (
                            <>
                              <MessageSquare size={13} color="var(--accent-blue)" /> Post
                            </>
                          )}
                          {task.task_type === 'comment' && (
                            <>
                              <MessageSquare size={13} color="var(--accent-purple)" /> Comment
                            </>
                          )}
                          {task.task_type === 'repost' && (
                            <>
                              <Share2 size={13} color="#10b981" /> Repost
                            </>
                          )}
                          {task.task_type === 'quote_post' && (
                            <>
                              <MessageSquare size={13} color="#06b6d4" /> Quote Post
                            </>
                          )}
                          {task.task_type === 'follow' && (
                            <>
                              <UserPlus size={13} color="#8b5cf6" /> Follow
                            </>
                          )}
                          {task.task_type === 'bookmark' && (
                            <>
                              <CheckCircle2 size={13} color="#f59e0b" /> Bookmark
                            </>
                          )}
                          {task.task_type === 'connect' && (
                            <>
                              <UserPlus size={13} color="#7c3aed" /> Connect
                            </>
                          )}
                          {task.task_type === 'upvote' && (
                            <>
                              <ArrowBigUp size={14} color="#f59e0b" /> Upvote
                            </>
                          )}
                          {task.task_type === 'crosspost' && (
                            <>
                              <Share2 size={13} color="#10b981" /> Crosspost
                            </>
                          )}
                          {task.task_type === 'video_upload' && (
                            <>
                              <Film size={13} color="#ef4444" /> Video Upload
                            </>
                          )}
                          {task.task_type === 'community_post' && (
                            <>
                              <MessageSquare size={13} color="#ef4444" /> Community Post
                            </>
                          )}
                          {task.task_type === 'subscribe' && (
                            <>
                              <UserPlus size={13} color="#ef4444" /> Subscribe
                            </>
                          )}
                          {task.task_type === 'save' && (
                            <>
                              <CheckCircle2 size={13} color="#E1306C" /> Save
                            </>
                          )}
                          {task.task_type === 'reel_view' && (
                            <>
                              <Film size={13} color="#E1306C" /> Reel View
                            </>
                          )}
                          {task.task_type === 'story_view' && (
                            <>
                              <Eye size={13} color="#E1306C" /> Story View
                            </>
                          )}
                          {task.task_type === 'like' && (
                            <>
                              <ThumbsUp size={13} color={task.platform === 'linkedin' ? '#0A66C2' : task.platform === 'instagram' ? '#E1306C' : task.platform === 'x' ? '#ec4899' : '#ef4444'} /> {task.platform === 'linkedin' ? (task.reaction_type ? `Reaction (${task.reaction_type})` : 'Like / Reaction') : 'Like'}
                            </>
                          )}
                          {task.task_type === 'reply' && (
                            <>
                              <CornerDownRight size={13} color="#ef4444" /> Reply
                            </>
                          )}
                        </span>
                        <span style={{ fontWeight: 700, color: '#10b981', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                          <span>${(task.payment_amount + (Number(claim.bonus_amount) || 0)).toFixed(2)}</span>
                          {Number(claim.bonus_amount) > 0 && (
                            <span style={{ fontSize: '9px', color: '#a855f7', fontWeight: 600, marginTop: '1px' }}>
                              (+ ${Number(claim.bonus_amount).toFixed(2)} Bonus)
                            </span>
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Instruction snippet */}
                    <div style={{ fontSize: '13px', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: '8px' }}>
                      {getInstructions(task)}
                    </div>
                  </div>

                  <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border-subtle)', background: 'rgba(0,0,0,0.02)' }}>
                    {expired ? (
                      <button
                        disabled
                        style={{
                          width: '100%', padding: '10px', borderRadius: '8px',
                          background: 'rgba(107, 114, 128, 0.08)', color: 'var(--text-muted)',
                          border: '1px solid var(--border-subtle)', fontSize: '13px', fontWeight: 600,
                          display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '6px',
                          cursor: 'not-allowed', opacity: 0.85
                        }}
                      >
                        <Clock size={14} /> Expired
                      </button>
                    ) : claim.status === 'approved' ? (
                      <button
                        onClick={() => handleOpenClaim(claim)}
                        style={{
                          width: '100%', padding: '10px', borderRadius: '8px',
                          background: 'rgba(16, 185, 129, 0.1)', color: '#10b981',
                          border: '1px solid rgba(16, 185, 129, 0.3)', fontSize: '13px', fontWeight: 600,
                          display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '6px',
                          cursor: 'pointer', transition: 'all 0.2s ease'
                        }}
                      >
                        <CheckCircle2 size={15} /> View Details (Paid)
                      </button>
                    ) : (
                      <button
                        onClick={() => handleOpenClaim(claim)}
                        style={{
                          width: '100%', padding: '10px', borderRadius: '8px',
                          background: platformStyle.background,
                          color: platformStyle.color,
                          border: platformStyle.border || 'none',
                          boxShadow: platformStyle.boxShadow,
                          fontSize: '13px', fontWeight: 600,
                          display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '6px',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease'
                        }}
                      >
                        <Eye size={15} />
                        {claim.status === 'claimed' && !isKarmaFarm ? 'View & Submit' : 'View Details'}
                      </button>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {visibleClaims.length < filteredClaims.length && (
        <div style={{ textAlign: 'center', marginTop: '32px' }}>
          <button
            onClick={() => setDisplayLimit(prev => prev + 24)}
            style={{
              padding: '12px 28px', borderRadius: '12px',
              background: 'var(--bg-elevated)', border: '1px solid var(--border-medium)',
              color: 'var(--text-primary)', fontSize: '14px', fontWeight: 600,
              cursor: 'pointer', transition: 'all 0.2s ease'
            }}
          >
            Load More Tasks ({filteredClaims.length - visibleClaims.length} remaining)
          </button>
        </div>
      )}
      </>
    )}

      {/* DETAILED CLAIM MODAL */}
      <AnimatePresence>
        {selectedClaim && !isClaimExpired(selectedClaim) && (() => {
          const task = selectedClaim.tasks;
          const parsedTask = parseStructuredInstructions(task.instructions, task.content_body);
          const status = getStatusDisplay(selectedClaim.status);
          const isPendingSubmit = selectedClaim.status === 'claimed';
          const inputValues = formData[selectedClaim.id] || { reddit_url: selectedClaim.reddit_url ?? '', screenshot_url: selectedClaim.screenshot_url ?? '' };

          return (
            <div style={{
              position: 'fixed', inset: 0,
              background: 'rgba(0, 0, 0, 0.65)', backdropFilter: 'blur(8px)',
              zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center',
              padding: '20px'
            }}>
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                transition={{ type: 'spring', duration: 0.4 }}
                style={{
                  background: 'var(--bg-elevated)', borderRadius: '20px',
                  border: '1px solid var(--border-medium)', width: '100%', maxWidth: '640px',
                  maxHeight: '85vh', overflow: 'hidden', boxShadow: '0 24px 50px rgba(0,0,0,0.3)',
                  position: 'relative', display: 'flex', flexDirection: 'column'
                }}
              >
                {/* Sticky Header */}
                <div style={{ 
                  padding: '24px 32px 16px', borderBottom: '1px solid var(--border-subtle)', 
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  position: 'sticky', top: 0, background: 'var(--bg-elevated)',
                  backdropFilter: 'blur(20px)', zIndex: 10
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    {/* Subreddit / Target Link */}
                    {task.post_link || task.subreddits?.name ? (
                      <a 
                        href={task.post_link || `https://www.reddit.com/r/${task.subreddits?.name}`} 
                        target="_blank" 
                        rel="noreferrer"
                        style={{ 
                          padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600,
                          background: task.platform === 'linkedin'
                            ? '#0A66C2'
                            : task.platform === 'instagram'
                            ? 'linear-gradient(135deg, #833AB4, #FD1D1D)'
                            : task.platform === 'quora'
                            ? '#b92b27'
                            : task.platform === 'youtube'
                            ? 'rgba(239, 68, 68, 0.15)'
                            : task.platform === 'x'
                            ? 'rgba(255, 255, 255, 0.1)'
                            : 'rgba(255, 69, 0, 0.15)',
                          color: task.platform === 'linkedin' || task.platform === 'instagram' || task.platform === 'quora' || task.platform === 'x'
                            ? '#ffffff'
                            : task.platform === 'youtube'
                            ? '#ef4444'
                            : '#ff4500',
                          border: `1px solid ${
                            task.platform === 'linkedin'
                              ? 'rgba(10, 102, 194, 0.4)'
                              : task.platform === 'instagram'
                              ? 'rgba(225, 48, 108, 0.4)'
                              : task.platform === 'quora'
                              ? 'rgba(185, 43, 39, 0.4)'
                              : task.platform === 'youtube'
                              ? 'rgba(239, 68, 68, 0.3)'
                              : task.platform === 'x'
                              ? 'rgba(255, 255, 255, 0.25)'
                              : 'rgba(255, 69, 0, 0.3)'
                          }`,
                          textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px'
                        }}
                      >
                        <LinkIcon size={11} />
                        {
                          task.platform === 'linkedin'
                            ? (task.task_type === 'follow' ? 'Open LinkedIn Profile/Page' : task.task_type === 'connect' ? 'Open LinkedIn Profile' : 'Open LinkedIn Link')
                            : task.platform === 'instagram'
                            ? (task.task_type === 'follow' ? 'Open Instagram Profile' : task.task_type === 'reel_view' ? 'Open Instagram Reel' : task.task_type === 'story_view' ? 'Open Instagram Story' : 'Open Instagram Link')
                            : task.platform === 'quora'
                            ? (task.task_type === 'follow' ? 'Open Quora Profile' : task.task_type === 'follow_topic' ? 'Open Quora Topic' : 'Open Quora Link')
                            : task.platform === 'youtube'
                            ? (task.task_type === 'subscribe' ? 'Open YouTube Channel' : 'Open YouTube Link')
                            : task.platform === 'x'
                            ? (task.task_type === 'follow' ? 'Open X Profile' : 'Open X Link')
                            : task.subreddits?.name
                            ? `r/${task.subreddits.name}`
                            : 'Open Reddit Link'
                        }
                        <ExternalLink size={10} />
                      </a>
                    ) : null}

                    {task.flair && (
                      <div style={{
                        padding: '4px 8px', borderRadius: '20px', fontSize: '11px', fontWeight: 600,
                        background: 'rgba(255, 255, 255, 0.05)', color: 'var(--text-muted)',
                        border: '1px solid var(--border-subtle)'
                      }}>
                        🏷️ {task.flair}
                      </div>
                    )}

                    <div style={{ 
                      padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600,
                      background: status.bg, color: status.color, border: `1px solid ${status.border}`
                    }}>
                      {status.text}
                    </div>
                  </div>
                  
                  <button
                    onClick={() => setSelectedClaim(null)}
                    style={{
                      background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: '50%',
                      width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      cursor: 'pointer', color: 'var(--text-secondary)', transition: 'all 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.color = 'var(--text-primary)'}
                    onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-secondary)'}
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Modal Body */}
                <div style={{ padding: '32px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '20px', flex: 1 }}>
                  <div>
                    <h2 style={{ fontSize: '22px', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '8px', lineHeight: '1.3' }}>
                      {(() => {
                        const clientTaskId = (task as any).custom_id || task.instructions?.match(/\[Client Task ID:\s*([A-Za-z0-9_-]+)\]/i)?.[1] || null;
                        if (clientTaskId) return `Task ID: ${clientTaskId} - `;
                        return task.task_seq_id && task.task_category !== 'karma_farm' && !task.title?.startsWith('User-Generated') ? `Task ID: ${task.task_seq_id} - ` : '';
                      })()}{task.title}
                    </h2>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '13px', color: 'var(--text-secondary)' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {task.platform === 'linkedin' ? (
                          <>
                            <span style={{ 
                              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', 
                              width: '18px', height: '18px', borderRadius: '4px', 
                              background: '#0A66C2', color: '#fff', fontSize: '10px', fontWeight: 900 
                            }}>
                              in
                            </span>
                            <span>
                              {task.task_type === 'post' ? 'LinkedIn Post' :
                               task.task_type === 'comment' ? 'LinkedIn Comment' :
                               task.task_type === 'like' ? 'LinkedIn Reaction / Like' :
                               task.task_type === 'repost' ? 'LinkedIn Repost' :
                               task.task_type === 'follow' ? 'LinkedIn Follow' :
                               task.task_type === 'connect' ? 'LinkedIn Connect' :
                               task.task_type === 'share' ? 'LinkedIn Share' : 'LinkedIn Task'}
                            </span>
                          </>
                        ) : task.platform === 'instagram' ? (
                          <>
                            <span style={{ 
                              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', 
                              width: '18px', height: '18px', borderRadius: '4px', 
                              background: 'linear-gradient(135deg, #833AB4, #FD1D1D, #F77737)', color: '#fff', fontSize: '10px', fontWeight: 900 
                            }}>
                              IG
                            </span>
                            <span>
                              {task.task_type === 'post' ? 'Instagram Post / Reel' :
                               task.task_type === 'comment' ? 'Instagram Comment' :
                               task.task_type === 'like' ? 'Instagram Like' :
                               task.task_type === 'follow' ? 'Instagram Follow' :
                               task.task_type === 'save' ? 'Instagram Save' :
                               task.task_type === 'reel_view' ? 'Instagram Reel View' :
                               task.task_type === 'story_view' ? 'Instagram Story View' : 'Instagram Task'}
                            </span>
                          </>
                        ) : task.platform === 'quora' ? (
                          <>
                            <span style={{ fontWeight: 800, fontSize: '13px', color: '#b92b27' }}>Q</span>
                            <span>
                              {task.task_type === 'answer' ? 'Quora Answer' :
                               task.task_type === 'comment' ? 'Quora Comment' :
                               task.task_type === 'upvote' ? 'Quora Upvote' :
                               task.task_type === 'follow' ? 'Quora Follow' :
                               task.task_type === 'follow_topic' ? 'Quora Follow Topic' :
                               task.task_type === 'share' ? 'Quora Share' : 'Quora Task'}
                            </span>
                          </>
                        ) : task.platform === 'x' ? (
                          <>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                            </svg>
                            <span>
                              {task.task_type === 'post' ? 'X Post' :
                               task.task_type === 'comment' ? 'X Comment' :
                               task.task_type === 'like' ? 'X Like' :
                               task.task_type === 'repost' ? 'X Repost' :
                               task.task_type === 'quote_post' ? 'X Quote Post' :
                               task.task_type === 'follow' ? 'X Follow' :
                               task.task_type === 'bookmark' ? 'X Bookmark' : 'X Task'}
                            </span>
                          </>
                        ) : task.task_type === 'comment' ? (
                          <>
                            <MessageSquare size={14} style={{ color: '#3b82f6' }} />
                            <span>Comment Task</span>
                          </>
                        ) : task.task_type === 'upvote' ? (
                          <>
                            <ArrowBigUp size={14} style={{ color: '#f97316' }} />
                            <span>Upvote Task</span>
                          </>
                        ) : task.task_type === 'crosspost' ? (
                          <>
                            <Share2 size={14} style={{ color: '#a855f7' }} />
                            <span>Crosspost Task</span>
                          </>
                        ) : task.platform === 'youtube' ? (
                          <>
                            <Video size={14} style={{ color: '#ec4899' }} />
                            <span>{parseMediaItems(task.image_url, task.content_mode).length > 1 ? `${parseMediaItems(task.image_url, task.content_mode).length} Videos` : 'Post'}</span>
                          </>
                        ) : (task.content_mode === 'video' || (parseMediaItems(task.image_url, task.content_mode).length > 0 && parseMediaItems(task.image_url, task.content_mode)[0].type === 'video')) ? (
                          <>
                            <Film size={14} style={{ color: '#ec4899' }} />
                            <span>{parseMediaItems(task.image_url, task.content_mode).length > 1 ? `${parseMediaItems(task.image_url, task.content_mode).length} Videos` : 'Video Post'}</span>
                          </>
                        ) : (task.content_mode === 'image' || Boolean(task.image_url)) ? (
                          <>
                            <ImageIcon size={14} style={{ color: '#10b981' }} />
                            <span>{parseMediaItems(task.image_url, task.content_mode).length > 1 ? `${parseMediaItems(task.image_url, task.content_mode).length} Images` : 'Image Post'}</span>
                          </>
                        ) : (
                          <>
                            <Type size={14} style={{ color: '#8b5cf6' }} />
                            <span>Text Post</span>
                          </>
                        )}
                      </span>
                      <span style={{
                        padding: '6px 14px', borderRadius: '8px', fontSize: '13px', fontWeight: 600,
                        background: (task.title?.startsWith('User-Generated') || parsedTask.isUgc)
                          ? 'rgba(59, 130, 246, 0.1)'
                          : parsedTask.isClientProvided
                          ? 'rgba(16, 185, 129, 0.1)'
                          : 'rgba(255, 255, 255, 0.05)',
                        color: (task.title?.startsWith('User-Generated') || parsedTask.isUgc)
                          ? 'var(--accent-blue)'
                          : parsedTask.isClientProvided
                          ? '#10b981'
                          : 'var(--text-secondary)',
                        border: '1px solid var(--border-subtle)'
                      }}>
                        {(task.title?.startsWith('User-Generated') || parsedTask.isUgc)
                          ? 'User Generated'
                          : parsedTask.isClientProvided
                          ? 'Client Provided'
                          : 'Admin Given'}
                      </span>
                      <span style={{ fontWeight: 700, color: '#10b981', marginLeft: 'auto' }}>
                        Payout: ${(task.payment_amount + (Number(selectedClaim.bonus_amount) || 0)).toFixed(2)}
                        {Number(selectedClaim.bonus_amount) > 0 && (
                          <span style={{ fontSize: '12px', marginLeft: '6px', fontWeight: 500, color: '#a855f7' }}>
                            (incl. ${Number(selectedClaim.bonus_amount).toFixed(2)} bonus)
                          </span>
                        )}
                      </span>
                    </div>
                  </div>

                  {/* 30-Minute Live Countdown Banner (for active claimed status) */}
                  {selectedClaim.status === 'claimed' && !isKarmaFarm && (
                    <ClaimTimer claimedAt={selectedClaim.claimed_at} status={selectedClaim.status} fullBanner={true} />
                  )}

                  {/* Instructions */}
                  <div style={{ 
                    background: 'var(--bg-default)', padding: '20px', borderRadius: '14px', 
                    fontSize: '14px', color: 'var(--text-secondary)', lineHeight: '1.6',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex', flexDirection: 'column', gap: '10px'
                  }}>
                    {(parsedTask.postFormat || parsedTask.contentSource) && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {parsedTask.postFormat && (
                          <span style={{
                            fontSize: '11px', fontWeight: 600, padding: '3px 9px', borderRadius: '6px',
                            background: 'rgba(168, 85, 247, 0.1)', color: '#a855f7',
                            border: '1px solid rgba(168, 85, 247, 0.25)', textTransform: 'capitalize'
                          }}>
                            Format: {parsedTask.postFormat}
                          </span>
                        )}
                        {parsedTask.contentSource && (
                          <span style={{
                            fontSize: '11px', fontWeight: 600, padding: '3px 9px', borderRadius: '6px',
                            background: 'rgba(16, 185, 129, 0.1)', color: '#10b981',
                            border: '1px solid rgba(16, 185, 129, 0.25)'
                          }}>
                            Source: {parsedTask.contentSource}
                          </span>
                        )}
                      </div>
                    )}
                    <div>
                      <p style={{ fontWeight: 700, marginBottom: '6px', color: 'var(--text-primary)', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Instructions</p>
                      <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', lineHeight: '1.6' }}>
                        {task.task_type === 'post' && !parsedTask.effectiveContentCopy && !task.image_url && !task.post_link
                          ? 'User will use their own content'
                          : (parsedTask.notes || 'Follow the required content details below and submit your proof.')}
                      </div>
                    </div>
                  </div>

                  {/* Content Details */}
                  {(task.title || task.flair || parsedTask.effectiveContentCopy || parsedTask.destination || task.image_url || task.post_link || task.subreddits?.name) && (
                    <div style={{ padding: '20px', borderRadius: '14px', border: '1px solid var(--border-subtle)', background: 'rgba(0,0,0,0.02)' }}>
                      <h4 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '16px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Required Content Details</h4>
                      
                      {/* Target Subreddit / Post Link - AT TOP */}
                      {(task.post_link || task.subreddits?.name) && (
                        <div style={{ 
                          marginBottom: task.task_type === 'crosspost' ? '12px' : '18px', 
                          background: task.platform === 'instagram' 
                            ? 'rgba(225, 48, 108, 0.05)' 
                            : task.platform === 'quora' 
                            ? 'rgba(185, 43, 39, 0.05)' 
                            : task.platform === 'youtube' 
                            ? 'rgba(239, 68, 68, 0.05)' 
                            : task.platform === 'x' 
                            ? 'rgba(255, 255, 255, 0.04)' 
                            : 'rgba(59, 130, 246, 0.05)', 
                          border: `1px solid ${
                            task.platform === 'instagram'
                              ? 'rgba(225, 48, 108, 0.25)'
                              : task.platform === 'quora'
                              ? 'rgba(185, 43, 39, 0.25)'
                              : task.platform === 'youtube'
                              ? 'rgba(239, 68, 68, 0.25)'
                              : task.platform === 'x'
                              ? 'rgba(255, 255, 255, 0.2)'
                              : 'rgba(59, 130, 246, 0.2)'
                          }`, 
                          borderRadius: '10px', 
                          padding: '14px' 
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                            <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                              🔗 {
                                task.platform === 'linkedin' ? (
                                  task.task_type === 'follow' ? 'Target LinkedIn Profile / Page Link to Follow:' :
                                  task.task_type === 'connect' ? 'Target LinkedIn Profile Link to Connect:' :
                                  task.task_type === 'like' ? 'Target LinkedIn Post or Comment Link to React / Like:' :
                                  task.task_type === 'comment' ? 'Target LinkedIn Post or Comment Link to Comment on:' :
                                  task.task_type === 'repost' ? 'Target LinkedIn Post Link to Repost:' :
                                  task.task_type === 'share' ? 'Target LinkedIn Post Link to Share:' :
                                  'Target LinkedIn Link:'
                                ) :
                                task.platform === 'instagram' ? (
                                  task.task_type === 'follow' ? 'Target Instagram Profile Link to Follow:' :
                                  task.task_type === 'like' ? 'Target Instagram Post or Comment Link to Like:' :
                                  task.task_type === 'comment' ? 'Target Instagram Post or Comment Link to Comment on:' :
                                  task.task_type === 'save' ? 'Target Instagram Post / Reel Link to Save:' :
                                  task.task_type === 'reel_view' ? 'Target Instagram Reel Link to View:' :
                                  task.task_type === 'story_view' ? 'Target Instagram Story Link to View:' :
                                  'Target Instagram Link:'
                                ) :
                                task.platform === 'quora' ? (
                                  task.task_type === 'answer' ? 'Target Quora Question Link to Answer:' :
                                  task.task_type === 'comment' ? 'Target Quora Answer or Comment Link to Comment on:' :
                                  task.task_type === 'upvote' ? 'Target Quora Answer or Comment Link to Upvote:' :
                                  task.task_type === 'follow' ? 'Target Quora Profile Link to Follow:' :
                                  task.task_type === 'follow_topic' ? 'Target Quora Topic Link to Follow:' :
                                  task.task_type === 'share' ? 'Target Quora Content Link to Share:' :
                                  'Target Quora Link:'
                                ) :
                                task.platform === 'x' ? (
                                  task.task_type === 'follow' ? 'Target X Profile Link to Follow:' :
                                  task.task_type === 'like' ? 'Target X Post or Comment Link to Like:' :
                                  task.task_type === 'repost' ? 'Target X Post / Tweet to Repost:' :
                                  task.task_type === 'quote_post' ? 'Target X Post / Tweet to Quote:' :
                                  task.task_type === 'bookmark' ? 'Target X Post / Tweet to Bookmark:' :
                                  task.task_type === 'comment' ? 'Target X Post or Comment Link to Reply on:' :
                                  'Target X / Tweet Link:'
                                ) :
                                task.platform === 'youtube' ? (
                                  task.task_type === 'subscribe' ? 'Target YouTube Channel Link to Subscribe:' :
                                  task.task_type === 'like' ? 'Target YouTube Video or Comment Link to Like:' :
                                  task.task_type === 'comment' ? 'Target YouTube Video or Comment Link to Comment on:' :
                                  task.task_type === 'comment_reply' ? 'Target YouTube Video or Comment Link to Reply on:' :
                                  task.task_type === 'upvote' ? 'Target YouTube Video or Comment Link:' :
                                  'Target YouTube Video Link:'
                                ) :
                                task.task_type === 'upvote' ? 'Target Reddit Post or Comment Link:' :
                                task.task_type === 'crosspost' ? 'Original Reddit Post Link:' :
                                task.task_type === 'comment' ? 'Target Reddit Post or Comment Link:' :
                                'Target Subreddit Link:'
                              }
                            </span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(task.post_link || `https://www.reddit.com/r/${task.subreddits?.name}`, 'modal_link')}
                              style={{ display: 'flex', alignItems: 'center', gap: '4px', background: 'transparent', border: 'none', color: copiedField === 'modal_link' ? '#10b981' : (task.platform === 'linkedin' ? '#0A66C2' : task.platform === 'instagram' ? '#E1306C' : task.platform === 'quora' ? '#b92b27' : 'var(--accent-blue)'), fontSize: '12px', cursor: 'pointer', fontWeight: 600 }}
                            >
                              {copiedField === 'modal_link' ? <Check size={13} /> : <Copy size={13} />}
                              {copiedField === 'modal_link' ? 'Copied' : 'Copy Link'}
                            </button>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', background: 'var(--bg-default)', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                            <span style={{ fontSize: '13px', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', wordBreak: 'break-all' }}>
                              {task.platform === 'linkedin' || task.platform === 'instagram' || task.platform === 'quora' || task.platform === 'youtube' || task.platform === 'x' ? (task.post_link || '') : (task.post_link || `https://www.reddit.com/r/${task.subreddits?.name}`).replace(/^https?:\/\/(www\.)?reddit\.com\/r\//i, 'r/').replace(/^https?:\/\/(www\.)?reddit\.com\//i, '')}
                            </span>
                            <a
                              href={task.post_link || (task.platform === 'linkedin' || task.platform === 'instagram' || task.platform === 'quora' || task.platform === 'youtube' || task.platform === 'x' ? '' : `https://www.reddit.com/r/${task.subreddits?.name}`)}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                display: 'inline-flex', alignItems: 'center', gap: '4px',
                                background: task.platform === 'linkedin' ? '#0A66C2' : (task.platform === 'instagram' ? 'linear-gradient(135deg, #833AB4, #FD1D1D)' : (task.platform === 'quora' ? '#b92b27' : (task.platform === 'x' ? '#000' : (task.platform === 'youtube' ? '#ef4444' : 'var(--accent-blue)')))), 
                                color: '#fff', padding: '6px 12px',
                                borderRadius: '6px', fontSize: '12px', fontWeight: 600,
                                textDecoration: 'none', whiteSpace: 'nowrap', flexShrink: 0,
                                border: task.platform === 'x' ? '1px solid #333' : 'none'
                              }}
                            >
                              Open Link <ExternalLink size={12} />
                            </a>
                          </div>
                        </div>
                      )}

                      {/* Crosspost Destination Subreddit Link */}
                      {task.task_type === 'crosspost' && (() => {
                        const destUrl = parsedTask.effectiveContentCopy || parsedTask.destination || (task.subreddits?.name ? `https://www.reddit.com/r/${task.subreddits.name}` : 'https://www.reddit.com');
                        return (
                          <div style={{ marginBottom: '18px', background: 'rgba(168, 85, 247, 0.05)', border: '1px solid rgba(168, 85, 247, 0.25)', borderRadius: '10px', padding: '14px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                              <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                🎯 Crosspost Subreddit Link (Where to Crosspost):
                              </span>
                              <button
                                type="button"
                                onClick={() => copyToClipboard(destUrl, 'modal_crosspost_sub_link')}
                                style={{ display: 'flex', alignItems: 'center', gap: '4px', background: 'transparent', border: 'none', color: copiedField === 'modal_crosspost_sub_link' ? '#10b981' : '#a855f7', fontSize: '12px', cursor: 'pointer', fontWeight: 600 }}
                              >
                                {copiedField === 'modal_crosspost_sub_link' ? <Check size={13} /> : <Copy size={13} />}
                                {copiedField === 'modal_crosspost_sub_link' ? 'Copied' : 'Copy Link'}
                              </button>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', background: 'var(--bg-default)', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                              <span style={{ fontSize: '13px', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {destUrl.replace(/^https?:\/\/(www\.)?reddit\.com\/r\//i, 'r/').replace(/^https?:\/\/(www\.)?reddit\.com\//i, '')}
                              </span>
                              <a
                                href={destUrl}
                                target="_blank"
                                rel="noreferrer"
                                style={{
                                  display: 'inline-flex', alignItems: 'center', gap: '4px',
                                  background: '#a855f7', color: '#fff', padding: '6px 12px',
                                  borderRadius: '6px', fontSize: '12px', fontWeight: 600,
                                  textDecoration: 'none', whiteSpace: 'nowrap', flexShrink: 0
                                }}
                              >
                                Open Subreddit <ExternalLink size={12} />
                              </a>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Post Title (Only for 'post' tasks) */}
                      {task.task_type === 'post' && task.title && !task.title.startsWith('User-Generated') && (
                        <div style={{ marginBottom: '16px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>📌 Post Title:</span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(task.title, 'modal_title')}
                              style={{ display: 'flex', alignItems: 'center', gap: '4px', background: 'transparent', border: 'none', color: copiedField === 'modal_title' ? '#10b981' : 'var(--accent-blue)', fontSize: '12px', cursor: 'pointer', fontWeight: 600 }}
                            >
                              {copiedField === 'modal_title' ? <Check size={13} /> : <Copy size={13} />}
                              {copiedField === 'modal_title' ? 'Copied' : 'Copy Title'}
                            </button>
                          </div>
                          <div style={{ background: 'var(--bg-default)', padding: '12px 16px', borderRadius: '8px', border: '1px solid var(--border-subtle)', fontWeight: 600, color: 'var(--text-primary)', fontSize: '14px' }}>
                            {task.title}
                          </div>
                        </div>
                      )}

                      {/* Post Flair */}
                      {task.flair && (
                        <div style={{ marginBottom: '16px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>🏷️ Post Flair:</span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(task.flair, 'modal_flair')}
                              style={{ display: 'flex', alignItems: 'center', gap: '4px', background: 'transparent', border: 'none', color: copiedField === 'modal_flair' ? '#10b981' : 'var(--accent-blue)', fontSize: '12px', cursor: 'pointer', fontWeight: 600 }}
                            >
                              {copiedField === 'modal_flair' ? <Check size={13} /> : <Copy size={13} />}
                              {copiedField === 'modal_flair' ? 'Copied' : 'Copy Flair'}
                            </button>
                          </div>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(255, 255, 255, 0.06)', padding: '6px 14px', borderRadius: '8px', border: '1px solid var(--border-medium)', color: 'var(--text-primary)', fontWeight: 600, fontSize: '13px' }}>
                            {task.flair}
                          </div>
                        </div>
                      )}
                      
                      {/* Text Content (Only for non-crosspost tasks) */}
                      {parsedTask.effectiveContentCopy && task.task_type !== 'crosspost' && (() => {
                        const isComment = task.task_type === 'comment' || task.task_type === 'comment_reply';
                        const isAnswer = task.task_type === 'answer';
                        const isMulti = isComment && isMultiCommentTask(task);
                        const rawBody = parsedTask.effectiveContentCopy!;
                        const assignedText = isComment
                          ? getAssignedCommentText(rawBody, selectedClaim.assigned_comment_index)
                          : rawBody;

                        return (
                          <div style={{ marginBottom: task.image_url ? '16px' : '0' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '8px' }}>
                              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                                {isAnswer ? '✍️ Answer Content / Copy:' : isComment ? (isMulti ? `💬 Your Assigned Comment (Variation #${(selectedClaim.assigned_comment_index ?? 0) + 1}):` : '💬 Your Assigned Comment:') : '📝 Post Body / Content Copy:'}
                              </span>
                              <button
                                type="button"
                                onClick={() => copyToClipboard(assignedText, 'modal_body')}
                                style={{
                                  display: 'inline-flex', alignItems: 'center', gap: '5px',
                                  background: copiedField === 'modal_body' ? 'rgba(16, 185, 129, 0.12)' : 'var(--bg-elevated)',
                                  border: `1px solid ${copiedField === 'modal_body' ? 'rgba(16, 185, 129, 0.35)' : 'var(--border-subtle)'}`,
                                  borderRadius: '6px', padding: '4px 10px',
                                  color: copiedField === 'modal_body' ? '#10b981' : 'var(--accent-blue)',
                                  fontSize: '12px', cursor: 'pointer', fontWeight: 600
                                }}
                              >
                                {copiedField === 'modal_body' ? <Check size={13} /> : <Copy size={13} />}
                                {copiedField === 'modal_body' ? 'Copied' : 'Copy Text'}
                              </button>
                            </div>
                            <div style={{
                              fontSize: '14px', color: 'var(--text-primary)', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                              lineHeight: '1.6',
                              background: isAnswer ? 'rgba(185, 43, 39, 0.05)' : isComment ? 'rgba(59, 130, 246, 0.05)' : 'var(--bg-default)',
                              padding: '14px 16px', borderRadius: '10px',
                              border: isAnswer ? '1px solid rgba(185, 43, 39, 0.2)' : isComment ? '1px solid rgba(59, 130, 246, 0.2)' : '1px solid var(--border-subtle)',
                              margin: 0
                            }}>
                              {assignedText}
                            </div>
                          </div>
                        );
                      })()}
                      
                      {/* Attached Multi-Media (Images & Videos) */}
                      {task.image_url && (() => {
                        const mediaItems = parseMediaItems(task.image_url, task.content_mode);
                        const imageItems = mediaItems.filter(m => m.type === 'image');
                        const videoItems = mediaItems.filter(m => m.type === 'video');

                        return (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '14px' }}>
                            {/* Videos */}
                            {videoItems.length > 0 && (
                              <div style={{ background: 'rgba(236, 72, 153, 0.05)', border: '1px solid rgba(236, 72, 153, 0.2)', borderRadius: '12px', padding: '16px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                                  <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    🎬 Attached Video Asset{videoItems.length > 1 ? `s (${videoItems.length})` : ''}:
                                  </span>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                  {videoItems.map((vid, idx) => (
                                    <div key={idx} style={{ borderRadius: '10px', overflow: 'hidden', border: '1px solid var(--border-subtle)', background: '#000' }}>
                                      <video controls src={vid.url} style={{ width: '100%', maxHeight: '320px', display: 'block' }} />
                                      <div style={{ padding: '8px 12px', background: 'var(--bg-elevated)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Video {idx + 1}</span>
                                        <button
                                          type="button"
                                          onClick={() => downloadMediaAsset(vid.url, `video-${idx + 1}.mp4`)}
                                          style={{
                                            display: 'flex', alignItems: 'center', gap: '4px',
                                            background: '#ec4899', color: '#fff', border: 'none',
                                            padding: '5px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer'
                                          }}
                                        >
                                          <Download size={12} /> Download Video
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Images */}
                            {imageItems.length > 0 && (
                              <div style={{ 
                                background: (task.task_type === 'upvote' || task.task_type === 'like' || task.task_type === 'comment_reply') ? 'rgba(99, 102, 241, 0.06)' : 'rgba(59, 130, 246, 0.05)', 
                                border: `1px solid ${(task.task_type === 'upvote' || task.task_type === 'like' || task.task_type === 'comment_reply') ? 'rgba(99, 102, 241, 0.3)' : 'rgba(59, 130, 246, 0.2)'}`, 
                                borderRadius: '12px', 
                                padding: '16px' 
                              }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                                  <span style={{ fontSize: '13px', fontWeight: 700, color: (task.task_type === 'upvote' || task.task_type === 'like' || task.task_type === 'comment_reply') ? '#818cf8' : 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    {(task.task_type === 'upvote' || task.task_type === 'like' || task.task_type === 'comment_reply')
                                      ? `🎯 Target Post or Comment Screenshot (${task.task_type === 'upvote' ? 'Upvote' : task.task_type === 'comment_reply' ? 'Reply to' : 'Like / React to'} This Exact Target):` 
                                      : `🖼️ Attached Image Asset${imageItems.length > 1 ? `s (${imageItems.length})` : ''}:`}
                                  </span>
                                  {imageItems.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => imageItems.forEach((img, idx) => downloadMediaAsset(img.url, `image-${idx + 1}.jpg`))}
                                      style={{
                                        display: 'flex', alignItems: 'center', gap: '4px',
                                        background: 'var(--accent-blue)', color: '#fff', border: 'none',
                                        padding: '5px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer'
                                      }}
                                    >
                                      <Download size={12} /> Download All Images
                                    </button>
                                  )}
                                </div>
                                <div style={{
                                  display: 'grid',
                                  gridTemplateColumns: imageItems.length === 1 ? '1fr' : 'repeat(auto-fit, minmax(200px, 1fr))',
                                  gap: '12px'
                                }}>
                                  {imageItems.map((img, idx) => (
                                    <div key={idx} style={{ borderRadius: '10px', overflow: 'hidden', border: '1px solid var(--border-subtle)', background: '#000', position: 'relative' }}>
                                      <img src={img.url} alt={`Task Asset ${idx + 1}`} style={{ width: '100%', maxHeight: imageItems.length === 1 ? '350px' : '200px', objectFit: 'contain', display: 'block' }} />
                                      <div style={{ padding: '8px 12px', background: 'var(--bg-elevated)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Image {idx + 1}</span>
                                        <button
                                          type="button"
                                          onClick={() => downloadMediaAsset(img.url, `image-${idx + 1}.jpg`)}
                                          style={{
                                            display: 'flex', alignItems: 'center', gap: '4px',
                                            background: 'var(--accent-blue)', color: '#fff', border: 'none',
                                            padding: '4px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: 600, cursor: 'pointer'
                                          }}
                                        >
                                          <Download size={11} /> Download
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* Rejection Notes */}
                  {selectedClaim.status === 'rejected' && selectedClaim.admin_notes && (
                    <div style={{ 
                      background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.2)', 
                      padding: '16px 20px', borderRadius: '14px', fontSize: '14px', color: '#ef4444' 
                    }}>
                      <p style={{ fontWeight: 700, marginBottom: '6px' }}>Admin Feedback (Rejected):</p>
                      {selectedClaim.admin_notes}
                    </div>
                  )}

                  {/* Submission Form OR Submitted details view */}
                  {!isKarmaFarm && (isPendingSubmit ? (() => {
                    const isScreenshotOnly = task.task_type === 'upvote' || task.task_type === 'like' || task.task_type === 'subscribe' || (task.platform === 'x' && (task.task_type === 'follow' || task.task_type === 'bookmark' || task.task_type === 'like')) || (task.platform === 'quora' && (task.task_type === 'upvote' || task.task_type === 'follow' || task.task_type === 'follow_topic' || task.task_type === 'share')) || (task.platform === 'instagram' && (task.task_type === 'like' || task.task_type === 'follow' || task.task_type === 'save' || task.task_type === 'reel_view' || task.task_type === 'story_view')) || (task.platform === 'linkedin' && (task.task_type === 'like' || task.task_type === 'follow' || task.task_type === 'connect' || task.task_type === 'share'));

                    return (
                    <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '20px', marginTop: '8px' }}>
                      <h4 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '16px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        {selectedClaim.status === 'rejected' ? 'Re-Submit Your Work' : 'Submit Your Work'}
                      </h4>

                      {isScreenshotOnly ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                          <div style={{ 
                            background: task.platform === 'linkedin' ? 'rgba(10, 102, 194, 0.08)' : (task.platform === 'instagram' ? 'rgba(225, 48, 108, 0.08)' : (task.platform === 'quora' ? 'rgba(185, 43, 39, 0.08)' : (task.platform === 'youtube' ? 'rgba(239, 68, 68, 0.08)' : (task.platform === 'x' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(59, 130, 246, 0.08)')))), 
                            border: `1px solid ${task.platform === 'linkedin' ? 'rgba(10, 102, 194, 0.25)' : (task.platform === 'instagram' ? 'rgba(225, 48, 108, 0.25)' : (task.platform === 'quora' ? 'rgba(185, 43, 39, 0.25)' : (task.platform === 'youtube' ? 'rgba(239, 68, 68, 0.25)' : (task.platform === 'x' ? 'rgba(255, 255, 255, 0.2)' : 'rgba(59, 130, 246, 0.25)'))))}`, 
                            padding: '14px 16px', 
                            borderRadius: '10px', 
                            fontSize: '13px', 
                            color: 'var(--text-primary)',
                            lineHeight: 1.5
                          }}>
                            📸 <strong>Proof Required:</strong> {
                              task.platform === 'linkedin' ? (
                                task.task_type === 'follow' ? 'Open the LinkedIn company / profile page, follow them, take a screenshot showing "Following", and upload proof.' :
                                task.task_type === 'connect' ? 'Open the LinkedIn profile, send a connection request, take a screenshot showing "Pending" or connection sent, and upload proof.' :
                                task.task_type === 'share' ? 'Open the LinkedIn post, share it, take a screenshot of your share action, and upload proof.' :
                                task.task_type === 'like' ? `Open the LinkedIn post, add the ${task.reaction_type || 'Like'} reaction, take a screenshot showing your reaction, and upload proof.` :
                                'Complete the LinkedIn action, take a screenshot, and upload proof.'
                              ) :
                              task.platform === 'instagram' ? (
                                task.task_type === 'follow' ? 'Open the Instagram profile, follow them, take a screenshot showing "Following", and upload proof.' :
                                task.task_type === 'like' ? 'Open the Instagram post/reel, like it, take a screenshot showing your like, and upload proof.' :
                                task.task_type === 'save' ? 'Open the Instagram post/reel, save it, take a screenshot showing your saved bookmark, and upload proof.' :
                                task.task_type === 'reel_view' ? 'Watch the Instagram Reel, take a screenshot of your screen, and upload proof.' :
                                task.task_type === 'story_view' ? 'View the Instagram Story, take a screenshot, and upload proof.' :
                                'Complete the Instagram action, take a screenshot, and upload proof.'
                              ) :
                              task.platform === 'quora' ? (
                                task.task_type === 'follow' ? 'Open the Quora profile, follow them, take a screenshot showing "Following", and upload proof.' :
                                task.task_type === 'follow_topic' ? 'Open the Quora topic, follow it, take a screenshot showing "Following", and upload proof.' :
                                task.task_type === 'share' ? 'Open the Quora question/answer, share it, take a screenshot of your share action, and upload proof.' :
                                'Open the Quora answer, upvote it, take a screenshot showing your upvote, and upload proof.'
                              ) :
                              task.platform === 'x' ? (
                                task.task_type === 'follow' ? 'Open the X profile, follow the user, take a screenshot of your screen showing the Follow button as "Following", and upload proof.' :
                                task.task_type === 'bookmark' ? 'Open the X post, bookmark it, take a screenshot of your screen showing the bookmark, and upload proof.' :
                                'Open the X post, like it, take a screenshot of your screen showing your like, and upload proof.'
                              ) : task.platform === 'youtube' ? (
                                `Open the ${task.task_type === 'subscribe' ? 'YouTube channel' : 'YouTube video'}, ${task.task_type === 'subscribe' ? 'subscribe to' : 'like'} it, take a screenshot, and upload proof.`
                              ) : (
                                'Open the Reddit post, upvote it, take a screenshot of your screen showing the upvote, and upload proof.'
                              )
                            }
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '13px', color: 'var(--text-primary)', marginBottom: '8px', fontWeight: 600 }}>
                              Screenshot of Action *
                            </label>

                            <input 
                              type="file" 
                              accept="image/*" 
                              id={`screenshot-file-${selectedClaim.id}`}
                              onChange={e => handleScreenshotFile(selectedClaim.id, e.target.files?.[0] || null)}
                              style={{ display: 'none' }} 
                            />

                            <label 
                              htmlFor={`screenshot-file-${selectedClaim.id}`}
                              style={{
                                padding: '14px 18px', borderRadius: '10px',
                                border: '2px dashed var(--border-medium)', background: 'var(--bg-elevated)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
                                cursor: 'pointer', fontSize: '13px', color: 'var(--text-primary)', fontWeight: 500,
                                transition: 'all 0.2s', marginBottom: '8px'
                              }}
                            >
                              <Upload size={16} style={{ color: 'var(--accent-blue)' }} />
                              {imageFiles[selectedClaim.id]?.name ? imageFiles[selectedClaim.id]?.name : 'Click to Upload Screenshot File (PNG/JPG)'}
                            </label>

                            {imagePreviews[selectedClaim.id] && (
                              <div style={{ position: 'relative', width: 'fit-content', marginBottom: '12px' }}>
                                <img 
                                  src={imagePreviews[selectedClaim.id]!} 
                                  alt="Screenshot Preview" 
                                  style={{ maxHeight: '160px', maxWidth: '100%', borderRadius: '8px', border: '1px solid var(--border-medium)', objectFit: 'contain' }} 
                                />
                                <button
                                  type="button"
                                  onClick={() => handleRemoveScreenshot(selectedClaim.id)}
                                  style={{
                                    position: 'absolute', top: '-8px', right: '-8px', background: '#ef4444',
                                    color: 'white', border: 'none', borderRadius: '50%', width: '22px', height: '22px',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
                                  }}
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            )}

                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: '8px 0' }}>
                              <div style={{ flex: 1, height: '1px', background: 'var(--border-subtle)' }} />
                              <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>OR Paste Screenshot URL</span>
                              <div style={{ flex: 1, height: '1px', background: 'var(--border-subtle)' }} />
                            </div>

                            <div style={{ position: 'relative' }}>
                              <LinkIcon size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                              <input 
                                type="url"
                                placeholder="https://imgur.com/... or https://i.ibb.co/..."
                                value={inputValues.screenshot_url ?? ''}
                                onChange={e => handleInputChange(selectedClaim.id, 'screenshot_url', e.target.value)}
                                style={{ width: '100%', padding: '12px 12px 12px 38px', background: 'var(--bg-card)', border: '1px solid var(--border-medium)', borderRadius: '8px', color: 'var(--text-primary)', fontSize: '14px' }}
                              />
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                          <div>
                            <label style={{ display: 'block', fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '6px', fontWeight: 500 }}>
                              {
                                task.platform === 'linkedin' ? (
                                  task.task_type === 'post' ? 'Your LinkedIn Post URL *' :
                                  task.task_type === 'repost' ? 'Your LinkedIn Reposted URL or Profile *' :
                                  task.task_type === 'comment' ? 'Your LinkedIn Comment URL *' :
                                  'Your LinkedIn URL *'
                                ) :
                                task.platform === 'instagram' ? (
                                  task.task_type === 'comment' ? 'Your Instagram Comment Link / Proof URL *' :
                                  'Your Instagram Post / Reel URL *'
                                ) :
                                task.platform === 'quora' ? (
                                  task.task_type === 'answer' ? 'Your Quora Answer URL *' :
                                  task.task_type === 'comment' ? 'Your Quora Comment URL *' :
                                  'Your Quora Action URL *'
                                ) :
                                task.platform === 'x' ? (
                                  task.task_type === 'quote_post' ? 'Your Quote Post URL on X *' :
                                  task.task_type === 'repost' ? 'Your Reposted URL or Profile on X *' :
                                  task.task_type === 'comment' ? 'Your Reply / Comment URL on X *' :
                                  'Your Post URL on X *'
                                ) :
                                task.task_type === 'crosspost' ? 'Crossposted Reddit Post URL *' :
                                task.platform === 'youtube' ? (task.task_type === 'subscribe' ? 'Your YouTube Channel URL *' : 'YouTube Video / Comment Link *') :
                                'Reddit Post / Comment Link *'
                              }
                            </label>
                            <div style={{ position: 'relative' }}>
                              <LinkIcon size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                              <input 
                                type="text"
                                placeholder={
                                  task.platform === 'linkedin' ? 'https://www.linkedin.com/posts/... or https://www.linkedin.com/feed/update/...' :
                                  task.platform === 'instagram' ? 'https://www.instagram.com/p/... or https://www.instagram.com/reel/...' :
                                  task.platform === 'quora' ? 'https://www.quora.com/...' :
                                  task.platform === 'x' ? 'https://x.com/.../status/...' :
                                  task.task_type === 'crosspost' ? 'https://reddit.com/r/.../comments/...' :
                                  task.platform === 'youtube' ? 'https://youtube.com/...' :
                                  'https://reddit.com/r/...'
                                }
                                value={inputValues.reddit_url ?? ''}
                                onChange={e => handleInputChange(selectedClaim.id, 'reddit_url', e.target.value)}
                                style={{ width: '100%', padding: '12px 12px 12px 38px', background: 'var(--bg-card)', border: '1px solid var(--border-medium)', borderRadius: '8px', color: 'var(--text-primary)', fontSize: '14px' }}
                              />
                            </div>
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '6px', fontWeight: 500 }}>
                              Screenshot Link (Optional)
                            </label>
                            <div style={{ position: 'relative' }}>
                              <Upload size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                              <input 
                                type="text"
                                placeholder="https://imgur.com/..."
                                value={inputValues.screenshot_url ?? ''}
                                onChange={e => handleInputChange(selectedClaim.id, 'screenshot_url', e.target.value)}
                                style={{ width: '100%', padding: '12px 12px 12px 38px', background: 'var(--bg-card)', border: '1px solid var(--border-medium)', borderRadius: '8px', color: 'var(--text-primary)', fontSize: '14px' }}
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                    );
                  })() : (
                    <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '20px', marginTop: '8px' }}>
                      <h4 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Your Submission Details</h4>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {selectedClaim.reddit_url && (
                          <a href={selectedClaim.reddit_url} target="_blank" rel="noreferrer" style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', color: 'var(--accent-blue)', textDecoration: 'none', fontWeight: 500 }}>
                            <LinkIcon size={14} /> View Submitted {task.platform === 'linkedin' ? 'LinkedIn' : task.platform === 'instagram' ? 'Instagram' : task.platform === 'quora' ? 'Quora' : (task.platform === 'youtube' ? 'YouTube' : (task.platform === 'x' ? 'X' : 'Reddit'))} Link
                          </a>
                        )}
                        {selectedClaim.screenshot_url && (
                          <div>
                            <a href={selectedClaim.screenshot_url} target="_blank" rel="noreferrer" style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', color: 'var(--accent-blue)', textDecoration: 'none', fontWeight: 500, marginBottom: '6px' }}>
                              <ImageIcon size={14} /> View Submitted Screenshot Proof
                            </a>
                            <img 
                              src={selectedClaim.screenshot_url} 
                              alt="Proof" 
                              style={{ maxHeight: '140px', maxWidth: '100%', borderRadius: '8px', border: '1px solid var(--border-medium)', objectFit: 'contain' }} 
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Modal Footer */}
                <div style={{
                  padding: '20px 32px 28px',
                  borderTop: '1px solid var(--border-subtle)',
                  background: 'rgba(0,0,0,0.01)',
                  display: 'flex',
                  gap: '12px'
                }}>
                  <button
                    onClick={() => setSelectedClaim(null)}
                    style={{
                      flex: 1, padding: '13px', borderRadius: '10px',
                      background: 'transparent', color: 'var(--text-secondary)',
                      border: '1px solid var(--border-medium)', fontSize: '14px', fontWeight: 600, cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-elevated)'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-secondary)'; }}
                  >
                    Cancel
                  </button>

                  {isPendingSubmit && !isKarmaFarm && (() => {
                    const isScreenshotOnly = task.task_type === 'upvote' || task.task_type === 'like' || task.task_type === 'subscribe' || (task.platform === 'x' && (task.task_type === 'follow' || task.task_type === 'bookmark' || task.task_type === 'like')) || (task.platform === 'quora' && (task.task_type === 'upvote' || task.task_type === 'follow' || task.task_type === 'follow_topic' || task.task_type === 'share')) || (task.platform === 'instagram' && (task.task_type === 'like' || task.task_type === 'follow' || task.task_type === 'save' || task.task_type === 'reel_view' || task.task_type === 'story_view')) || (task.platform === 'linkedin' && (task.task_type === 'like' || task.task_type === 'follow' || task.task_type === 'connect' || task.task_type === 'share'));
                    const hasProof = isScreenshotOnly 
                      ? (Boolean(inputValues.screenshot_url?.trim()) || Boolean(imageFiles[selectedClaim.id]))
                      : Boolean(inputValues.reddit_url?.trim());
                    const isBusy = submittingId === selectedClaim.id || uploadingImage;
                    const isDisabled = !hasProof || isBusy;

                    const modalPlatformStyle = getPlatformActionStyle(task?.platform);

                    return (
                      <button
                        onClick={() => handleSubmit(selectedClaim.id, isScreenshotOnly)}
                        disabled={isDisabled}
                        style={{
                          flex: 1.5, padding: '13px', borderRadius: '10px',
                          background: isDisabled ? 'var(--text-primary)' : modalPlatformStyle.background,
                          color: isDisabled ? 'var(--bg-primary)' : modalPlatformStyle.color,
                          border: isDisabled ? 'none' : (modalPlatformStyle.border || 'none'),
                          boxShadow: isDisabled ? 'none' : modalPlatformStyle.boxShadow,
                          fontSize: '14px', fontWeight: 600, cursor: isDisabled ? 'not-allowed' : 'pointer',
                          display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px',
                          opacity: isDisabled ? 0.6 : 1, transition: 'all 0.2s'
                        }}
                      >
                        {isBusy ? 'Submitting...' : (
                          <>
                            <CheckCircle2 size={18} />
                            {selectedClaim.status === 'rejected' ? 'Re-Submit Work' : 'Submit Work'}
                          </>
                        )}
                      </button>
                    );
                  })()}
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}
