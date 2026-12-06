'use client';

import React from 'react';
import { parseStructuredInstructions } from '@/utils/instructions';
import { CopyButton } from '@/components/common/CopyButton';

interface StructuredInstructionsBlockProps {
  instructions?: string | null;
  contentBody?: string | null;
  contentLabel?: string;
  hideContentCopy?: boolean;
  accentColor?: string;
}

export function StructuredInstructionsBlock({
  instructions,
  contentBody,
  contentLabel = 'Provided Content Copy',
  hideContentCopy = false,
  accentColor = '#3b82f6',
}: StructuredInstructionsBlockProps) {
  const parsed = parseStructuredInstructions(instructions, contentBody);
  const contentCopy = hideContentCopy ? null : parsed.effectiveContentCopy;
  const hasBadges = Boolean(parsed.postFormat || parsed.contentSource || parsed.destination);
  const hasAnyContent = Boolean(hasBadges || contentCopy || parsed.notes);

  if (!hasAnyContent) return null;

  return (
    <div
      style={{
        marginTop: '8px',
        marginBottom: '8px',
        padding: '12px 14px',
        borderRadius: '10px',
        background: 'var(--bg-elevated)',
        border: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        fontSize: '12.5px',
      }}
    >
      {/* Metadata Badges (Format, Content Source, Destination) */}
      {hasBadges && (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
          {parsed.postFormat && (
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                padding: '3px 9px',
                borderRadius: '6px',
                background: 'rgba(168, 85, 247, 0.1)',
                color: '#a855f7',
                border: '1px solid rgba(168, 85, 247, 0.25)',
                textTransform: 'capitalize',
              }}
            >
              Format: {parsed.postFormat}
            </span>
          )}
          {parsed.contentSource && (
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                padding: '3px 9px',
                borderRadius: '6px',
                background: 'rgba(16, 185, 129, 0.1)',
                color: '#10b981',
                border: '1px solid rgba(16, 185, 129, 0.25)',
              }}
            >
              Source: {parsed.contentSource}
            </span>
          )}
          {parsed.destination && (
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                padding: '3px 9px',
                borderRadius: '6px',
                background: 'rgba(255, 69, 0, 0.1)',
                color: '#ff4500',
                border: '1px solid rgba(255, 69, 0, 0.25)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              Destination:{' '}
              {parsed.destination.startsWith('http') ? (
                <a
                  href={parsed.destination}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: '#ff4500', textDecoration: 'underline' }}
                >
                  Open Link ↗
                </a>
              ) : (
                parsed.destination
              )}
            </span>
          )}
        </div>
      )}

      {/* Client Provided Content Copy */}
      {contentCopy && (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: '8px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              marginBottom: '6px',
            }}
          >
            <span
              style={{
                fontSize: '10.5px',
                fontWeight: 700,
                color: 'var(--text-muted)',
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              {contentLabel}
            </span>
            <CopyButton
              text={contentCopy}
              label="Copy Content"
              copiedLabel="Copied"
              size="xs"
              accentColor={accentColor}
            />
          </div>
          <div
            style={{
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              lineHeight: 1.55,
              fontSize: '12.5px',
              color: 'var(--text-primary)',
            }}
          >
            {contentCopy}
          </div>
        </div>
      )}

      {/* Clean Step-by-Step Instructions */}
      {parsed.notes && (
        <div
          style={{
            padding: '8px 10px',
            borderRadius: '8px',
            background: 'rgba(255, 255, 255, 0.02)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div
            style={{
              fontSize: '10.5px',
              fontWeight: 700,
              color: 'var(--text-muted)',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              marginBottom: '4px',
            }}
          >
            Instructions
          </div>
          <div
            style={{
              color: 'var(--text-secondary)',
              lineHeight: 1.55,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              fontSize: '12.5px',
            }}
          >
            {parsed.notes}
          </div>
        </div>
      )}
    </div>
  );
}
