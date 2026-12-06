export interface ParsedInstructions {
  postFormat: string | null;
  contentSource: string | null;
  contentCopy: string | null;
  effectiveContentCopy: string | null;
  destination: string | null;
  clientTag: string | null;
  clientTaskId: string | null;
  notes: string | null;
  mediaUrls: string[];
  isClientProvided: boolean;
  isUgc: boolean;
}

/**
 * Parses bracketed metadata tags out of campaign/task `instructions` strings
 * so both Admin and Worker UIs can render clean, structured sections without
 * exposing raw `[Tag: ...]` syntax.
 */
export function parseStructuredInstructions(
  rawInstructions?: string | null,
  existingContentBody?: string | null
): ParsedInstructions {
  const trimmedBody = existingContentBody?.trim() || null;

  if (!rawInstructions) {
    return {
      postFormat: null,
      contentSource: null,
      contentCopy: null,
      effectiveContentCopy: trimmedBody,
      destination: null,
      clientTag: null,
      clientTaskId: null,
      notes: null,
      mediaUrls: [],
      isClientProvided: Boolean(trimmedBody),
      isUgc: false,
    };
  }

  let cleaned = rawInstructions.replace(/\r\n/g, '\n');

  // 1. Extract Media URLs
  const mediaUrls: string[] = [];
  const mediaRegex = /\[(?:Attached Media|Image URL|Media):\s*([^\]]+)\]/gi;
  cleaned = cleaned.replace(mediaRegex, (_match, urls: string) => {
    urls
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((u) => {
        if (!mediaUrls.includes(u)) mediaUrls.push(u);
      });
    return '';
  });

  // 2. Extract Post Format / Post Type
  let postFormat: string | null = null;
  cleaned = cleaned.replace(/\[(?:Post Format|Post Type):\s*([^\]]+)\]/gi, (_m, val: string) => {
    if (!postFormat) postFormat = val.trim();
    return '';
  });

  // 3. Extract Content Source
  let contentSource: string | null = null;
  cleaned = cleaned.replace(/\[Content Source:\s*([^\]]+)\]/gi, (_m, val: string) => {
    if (!contentSource) contentSource = val.trim();
    return '';
  });

  // 4. Extract Destination Subreddit / Link
  let destination: string | null = null;
  cleaned = cleaned.replace(/\[Destination Subreddit \/ Link:\s*([^\]]+)\]/gi, (_m, val: string) => {
    if (!destination) destination = val.trim();
    return '';
  });

  // 5. Extract Client Tag
  let clientTag: string | null = null;
  cleaned = cleaned.replace(/\[Client Tag:\s*([^\]]+)\]/gi, (_m, val: string) => {
    if (!clientTag) clientTag = val.trim();
    return '';
  });

  // 6. Extract Client Task ID
  let clientTaskId: string | null = null;
  cleaned = cleaned.replace(/\[Client Task ID:\s*([^\]]+)\]/gi, (_m, val: string) => {
    if (!clientTaskId) clientTaskId = val.trim();
    return '';
  });

  // 7. Extract Post / Content Copy (may be multiline and followed by plain-text instructions or EOF)
  let contentCopy: string | null = null;
  const multilineCopyMatch = cleaned.match(/\[Post \/ Content Copy:\s*([\s\S]*?)\](?=\s*(?:\n|$))/i);
  const fallbackCopyMatch = !multilineCopyMatch
    ? cleaned.match(/\[Post \/ Content Copy:\s*([\s\S]*?)\]/i)
    : null;
  const copyMatch = multilineCopyMatch || fallbackCopyMatch;
  if (copyMatch) {
    const extracted = copyMatch[1].trim();
    contentCopy = extracted.length > 0 ? extracted : null;
    cleaned = cleaned.replace(copyMatch[0], '');
  }

  const notes = cleaned
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const effectiveContentCopy = trimmedBody || contentCopy;
  const lowerSource = (contentSource || '').toLowerCase();
  const isUgc = lowerSource.includes('ugc') || lowerSource.includes('user generated');
  const isClientProvided = lowerSource.includes('client provided') || Boolean(effectiveContentCopy);

  return {
    postFormat,
    contentSource,
    contentCopy,
    effectiveContentCopy,
    destination,
    clientTag,
    clientTaskId,
    notes: notes.length > 0 ? notes : null,
    mediaUrls,
    isClientProvided,
    isUgc,
  };
}

/**
 * Returns a clean, tag-free instruction summary suitable for task cards and snippets.
 */
export function getCleanInstructionPreview(
  rawInstructions?: string | null,
  existingContentBody?: string | null,
  fallback = 'No special instructions.'
): string {
  const parsed = parseStructuredInstructions(rawInstructions, existingContentBody);
  return parsed.notes || parsed.effectiveContentCopy || fallback;
}
