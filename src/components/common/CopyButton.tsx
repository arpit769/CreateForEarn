'use client';

import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

interface CopyButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  size?: 'xs' | 'sm';
  accentColor?: string;
  title?: string;
}

export function CopyButton({
  text,
  label = 'Copy',
  copiedLabel = 'Copied',
  size = 'sm',
  accentColor = '#3b82f6',
  title = 'Copy to clipboard',
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (!text) return;

    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
      } finally {
        document.body.removeChild(textarea);
      }
    }

    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isXs = size === 'xs';

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={title}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        padding: isXs ? '3px 8px' : '4px 10px',
        borderRadius: '6px',
        border: `1px solid ${copied ? 'rgba(16, 185, 129, 0.35)' : 'var(--border-subtle)'}`,
        background: copied ? 'rgba(16, 185, 129, 0.12)' : 'var(--bg-elevated)',
        color: copied ? '#10b981' : accentColor,
        fontSize: isXs ? '11px' : '11.5px',
        fontWeight: 600,
        cursor: 'pointer',
        transition: 'all 0.15s ease',
        flexShrink: 0,
        lineHeight: 1.2,
      }}
    >
      {copied ? <Check size={isXs ? 11 : 12} /> : <Copy size={isXs ? 11 : 12} />}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}
