'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { getCurrentUserProfile, getCurrentUserProfileSlim } from './users'
import { parseCommentItems } from '@/utils/comments'

// ADMIN: CREATE TASK
export async function createTask(formData: FormData) {
  const supabase = await createClient()
  
  // Verify Admin (slim — only needs role)
  const profile = await getCurrentUserProfileSlim()
  if (profile?.role !== 'admin') return { error: 'Unauthorized' }


  const title = formData.get('title') as string
  const task_type = formData.get('task_type') as string
  const task_category = (formData.get('task_category') as string) || 'standard'
  const content_mode = formData.get('content_mode') as string
  const platform = formData.get('platform') as string || 'reddit'
  let subreddit_id: string | null = formData.get('subreddit_id') as string
  if (subreddit_id === 'open_for_all') {
    subreddit_id = null;
  }
  const new_subreddit_name = formData.get('new_subreddit_name') as string | null
  const instructions = formData.get('instructions') as string
  const post_link = formData.get('post_link') as string | null
  const content_body = formData.get('content_body') as string | null
  const flair = formData.get('flair') as string | null
  const image_url = formData.get('image_url') as string | null
  const payment_amount = parseFloat(formData.get('payment_amount') as string)
  const max_claims = parseInt(formData.get('max_claims') as string) || 1
  let due_date = formData.get('due_date') as string
  if (!due_date) {
    const defaultDate = new Date();
    defaultDate.setDate(defaultDate.getDate() + 7);
    due_date = defaultDate.toISOString();
  }
  const scheduled_for = formData.get('scheduled_for') as string | null;
  if (subreddit_id === 'new_custom' && new_subreddit_name) {
    // Check if it already exists to be safe
    const { data: existingSub } = await supabase
      .from('subreddits')
      .select('id')
      .ilike('name', new_subreddit_name)
      .maybeSingle()
      
    if (existingSub) {
      subreddit_id = existingSub.id
    } else {
      const { data: newSub, error: insertErr } = await supabase
        .from('subreddits')
        .insert([{ name: new_subreddit_name }])
        .select()
        .single()
        
      if (insertErr) return { error: 'Failed to create new subreddit tag: ' + insertErr.message }
      subreddit_id = newSub.id
    }
  }

  // Determine initial status based on scheduling
  const isScheduledForLater = scheduled_for && new Date(scheduled_for) > new Date();
  const initialStatus = isScheduledForLater ? 'scheduled' : 'available';

  let finalMaxClaims = max_claims;
  if ((task_type === 'comment' || task_type === 'comment_reply') && content_mode === 'provided' && content_body) {
    const parsedComments = parseCommentItems(content_body);
    if (parsedComments.length > 0) {
      finalMaxClaims = parsedComments.length;
    }
  }

  const insertPayload: any = {
    title,
    task_type,
    task_category,
    content_mode,
    platform,
    subreddit_id,
    post_link,
    instructions,
    content_body,
    flair,
    image_url,
    payment_amount,
    max_claims: finalMaxClaims,
    due_date,
    scheduled_for: scheduled_for || null,
    status: initialStatus
  };

  // Sequential task_seq_id per platform (Reddit continues its existing sequence; other platforms start from 1, 2, 3...)
  if (task_category !== 'karma_farm') {
    try {
      const currentPlatform = (platform || 'reddit').toLowerCase().trim();
      let query = supabase
        .from('tasks')
        .select('task_seq_id')
        .not('task_seq_id', 'is', null);

      if (currentPlatform === 'reddit') {
        // Reddit keeps its existing history
        query = query.or('platform.eq.reddit,platform.is.null');
      } else if (currentPlatform === 'x' || currentPlatform === 'twitter') {
        query = query.in('platform', ['x', 'twitter']);
      } else {
        query = query.eq('platform', currentPlatform);
      }

      const { data: maxTask } = await query
        .order('task_seq_id', { ascending: false })
        .limit(1)
        .maybeSingle();

      const nextSeqId = maxTask?.task_seq_id 
        ? Number(maxTask.task_seq_id) + 1 
        : (currentPlatform === 'reddit' ? 3731 : 1);

      insertPayload.task_seq_id = nextSeqId;
    } catch (err) {
      console.warn('Could not compute next task_seq_id:', err);
    }
  } else {
    insertPayload.task_seq_id = null;
  }

  const { error } = await supabase
    .from('tasks')
    .insert([insertPayload])

  if (error) return { error: error.message }
  
  revalidatePath('/admin/tasks')
  revalidatePath('/admin/youtube-tasks')
  revalidatePath('/admin/linkedin-tasks')
  revalidatePath('/admin/instagram-tasks')
  revalidatePath('/admin/facebook-tasks')
  revalidatePath('/admin/x-tasks')
  revalidatePath('/admin/quora-tasks')
  revalidatePath('/worker/available-tasks')
  revalidatePath('/worker/youtube-tasks')
  revalidatePath('/worker/linkedin-tasks')
  revalidatePath('/worker/instagram-tasks')
  revalidatePath('/worker/facebook-tasks')
  revalidatePath('/worker/x-tasks')
  revalidatePath('/worker/quora-tasks')
  return { success: true }
}

// ADMIN: UPDATE TASK
export async function updateTask(taskId: string, formData: FormData) {
  const supabase = await createClient()
  const profile = await getCurrentUserProfileSlim()
  if (profile?.role !== 'admin') return { error: 'Unauthorized' }

  const title = formData.get('title') as string
  const task_type = formData.get('task_type') as string
  const task_category = (formData.get('task_category') as string) || 'standard'
  const content_mode = formData.get('content_mode') as string
  const rawPlatform = formData.get('platform') as string | null
  let subreddit_id: string | null = formData.get('subreddit_id') as string
  if (subreddit_id === 'open_for_all') {
    subreddit_id = null;
  }
  const new_subreddit_name = formData.get('new_subreddit_name') as string | null
  const instructions = formData.get('instructions') as string
  const post_link = formData.get('post_link') as string | null
  const content_body = formData.get('content_body') as string | null
  const flair = formData.get('flair') as string | null
  const image_url = formData.get('image_url') as string | null
  const payment_amount = parseFloat(formData.get('payment_amount') as string)
  const max_claims = parseInt(formData.get('max_claims') as string) || 1
  const scheduled_for = formData.get('scheduled_for') as string | null;

  if (subreddit_id === 'new_custom' && new_subreddit_name) {
    const { data: existingSub } = await supabase
      .from('subreddits')
      .select('id')
      .ilike('name', new_subreddit_name)
      .maybeSingle()
      
    if (existingSub) {
      subreddit_id = existingSub.id
    } else {
      const { data: newSub, error: insertErr } = await supabase
        .from('subreddits')
        .insert([{ name: new_subreddit_name }])
        .select()
        .single()
        
      if (insertErr) return { error: 'Failed to create new subreddit tag: ' + insertErr.message }
      subreddit_id = newSub.id
    }
  }

  const isScheduledForLater = scheduled_for && new Date(scheduled_for) > new Date();

  let finalMaxClaims = max_claims;
  if ((task_type === 'comment' || task_type === 'comment_reply') && content_mode === 'provided' && content_body) {
    const parsedComments = parseCommentItems(content_body);
    if (parsedComments.length > 0) {
      finalMaxClaims = parsedComments.length;
    }
  }

  const updatePayload: any = {
    title,
    task_type,
    task_category,
    content_mode,
    subreddit_id,
    post_link,
    instructions,
    content_body,
    flair,
    image_url,
    payment_amount,
    max_claims: finalMaxClaims,
    scheduled_for: scheduled_for || null,
  };

  // Only update platform if explicitly provided in formData, avoiding accidental overwrite
  if (rawPlatform && rawPlatform.trim()) {
    updatePayload.platform = rawPlatform.toLowerCase().trim();
  }

  // If task is being rescheduled for the future, set status to scheduled
  if (isScheduledForLater) {
    updatePayload.status = 'scheduled';
  }

  const { error } = await supabase
    .from('tasks')
    .update(updatePayload)
    .eq('id', taskId);

  if (error) return { error: error.message }

  // Sync task status based on new max_claims
  await syncTaskStatus(supabase, taskId);

  revalidatePath('/admin/tasks')
  revalidatePath('/admin/youtube-tasks')
  revalidatePath('/admin/linkedin-tasks')
  revalidatePath('/admin/instagram-tasks')
  revalidatePath('/admin/facebook-tasks')
  revalidatePath('/admin/x-tasks')
  revalidatePath('/admin/quora-tasks')
  revalidatePath('/worker/available-tasks')
  revalidatePath('/worker/youtube-tasks')
  revalidatePath('/worker/linkedin-tasks')
  revalidatePath('/worker/instagram-tasks')
  revalidatePath('/worker/facebook-tasks')
  revalidatePath('/worker/x-tasks')
  revalidatePath('/worker/quora-tasks')
  revalidatePath('/worker/my-tasks')
  return { success: true }
}

// ADMIN: DELETE TASK
export async function deleteTask(taskId: string) {
  const supabase = await createClient()
  const profile = await getCurrentUserProfileSlim()
  if (profile?.role !== 'admin') return { error: 'Unauthorized' }

  // 1. Delete associated task_claims first
  const { error: claimsError } = await supabase
    .from('task_claims')
    .delete()
    .eq('task_id', taskId);

  if (claimsError) {
    console.error('Error deleting task claims:', claimsError);
  }

  // 2. Delete the task
  const { error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', taskId);

  if (error) return { error: error.message }

  revalidatePath('/admin/tasks')
  revalidatePath('/admin/youtube-tasks')
  revalidatePath('/admin/linkedin-tasks')
  revalidatePath('/admin/instagram-tasks')
  revalidatePath('/admin/facebook-tasks')
  revalidatePath('/admin/x-tasks')
  revalidatePath('/admin/quora-tasks')
  revalidatePath('/worker/available-tasks')
  revalidatePath('/worker/youtube-tasks')
  revalidatePath('/worker/linkedin-tasks')
  revalidatePath('/worker/instagram-tasks')
  revalidatePath('/worker/facebook-tasks')
  revalidatePath('/worker/x-tasks')
  revalidatePath('/worker/quora-tasks')
  revalidatePath('/worker/my-tasks')
  revalidatePath('/worker/wallet')
  return { success: true }
}

// In-memory cache for lifetime task stats (60s TTL to prevent massive repeated queries)
const adminStatsCache = new Map<string, { stats: any; timestamp: number }>();
const STATS_CACHE_TTL = 60 * 1000;

// ADMIN: FETCH LIFETIME AGGREGATE TASK & MONEY STATS
export async function getAdminTaskStats(platform: 'reddit' | 'youtube' | 'x' | 'quora' | 'instagram' | 'linkedin' | 'facebook' | 'all' = 'all') {
  const supabase = await createClient()
  const profile = await getCurrentUserProfileSlim()
  if (profile?.role !== 'admin') return { error: 'Unauthorized' }

  // Check cache first to save egress and database compute
  const now = Date.now();
  const cached = adminStatsCache.get(platform);
  if (cached && (now - cached.timestamp < STATS_CACHE_TTL)) {
    return { stats: cached.stats };
  }

  // 1. Try calling fast SQL RPC function if it exists in Supabase
  try {
    const { data: rpcData, error: rpcError } = await supabase.rpc('get_admin_task_stats', {
      p_platform: platform
    });

    if (!rpcError && rpcData && rpcData.length > 0) {
      const row = rpcData[0];
      const stats = {
        totalApprovedTasks: Number(row.total_approved_tasks) || 0,
        totalBaseMoneyGiven: Number(row.total_base_amount) || 0,
        totalBonusGiven: Number(row.total_bonus_amount) || 0,
        totalMoneyGiven: Number(row.total_money_given) || 0,
      };
      adminStatsCache.set(platform, { stats, timestamp: now });
      return { stats };
    }
  } catch (err) {
    console.warn('RPC get_admin_task_stats not available, falling back to paginated query:', err);
  }

  // 2. Direct Query Fallback (fetching all approved claims in batches so it never hits 1000 limit)
  let allApprovedClaims: any[] = [];
  let from = 0;
  const batchSize = 1000;
  let hasMore = true;

  while (hasMore) {
    let query = supabase
      .from('task_claims')
      .select('id, bonus_amount, tasks!inner(payment_amount, platform, task_category)')
      .eq('status', 'approved')
      .range(from, from + batchSize - 1);

    if (platform === 'reddit') {
      query = query.or('platform.eq.reddit,platform.is.null', { referencedTable: 'tasks' });
    } else if (platform === 'youtube') {
      query = query.eq('tasks.platform', 'youtube');
    } else if (platform === 'x') {
      query = query.eq('tasks.platform', 'x');
    } else if (platform === 'quora') {
      query = query.eq('tasks.platform', 'quora');
    } else if (platform === 'instagram') {
      query = query.eq('tasks.platform', 'instagram');
    } else if (platform === 'linkedin') {
      query = query.eq('tasks.platform', 'linkedin');
    } else if (platform === 'facebook') {
      query = query.eq('tasks.platform', 'facebook');
    }

    const { data, error } = await query;
    if (error || !data || data.length === 0) {
      hasMore = false;
    } else {
      allApprovedClaims = allApprovedClaims.concat(data);
      if (data.length < batchSize) {
        hasMore = false;
      } else {
        from += batchSize;
      }
    }
  }

  const totalApprovedTasks = allApprovedClaims.length;
  const totalBaseMoneyGiven = allApprovedClaims.reduce((sum, c) => sum + (Number(c.tasks?.payment_amount) || 0), 0);
  const totalBonusGiven = allApprovedClaims.reduce((sum, c) => sum + (Number(c.bonus_amount) || 0), 0);
  const totalMoneyGiven = totalBaseMoneyGiven + totalBonusGiven;

  return {
    stats: {
      totalApprovedTasks,
      totalBaseMoneyGiven,
      totalBonusGiven,
      totalMoneyGiven
    }
  };
}

// ADMIN: GET CLAIMS FOR A SPECIFIC TASK
export async function getTaskClaimsByAdmin(taskId: string) {
  const supabase = await createClient()
  const profile = await getCurrentUserProfileSlim()
  if (profile?.role !== 'admin') return { error: 'Unauthorized' }

  const { data, error } = await supabase
    .from('task_claims')
    .select(`
      id,
      status,
      claimed_at,
      reddit_url,
      screenshot_url,
      assigned_comment_index,
      users ( id, full_name, email ),
      reddit_accounts ( reddit_profile_link )
    `)
    .eq('task_id', taskId)
    .order('claimed_at', { ascending: false });

  if (error) return { error: error.message }
  return { claims: data || [] }
}

const ADMIN_TASK_SELECT_FIELDS =
  'id, title, task_type, task_category, content_mode, post_link, instructions, content_body, flair, image_url, payment_amount, max_claims, due_date, scheduled_for, status, created_at, task_seq_id, platform, admin_lookup_status, subreddit_id, subreddits(name), task_claims(id, status, bonus_amount)';

const ACTIVE_TASK_STATUS_CANDIDATES: string[][] = [
  ['available', 'scheduled', 'paused'],
  ['available', 'scheduled'],
  ['available'],
];

let cachedActiveTaskStatuses: string[] | null = null;

function applyAdminTaskPlatformFilter(query: any, normPlatform: string) {
  if (normPlatform === 'reddit') {
    return query.or('platform.eq.reddit,platform.is.null');
  }
  if (normPlatform === 'youtube') {
    return query.eq('platform', 'youtube');
  }
  if (normPlatform === 'x' || normPlatform === 'twitter') {
    return query.in('platform', ['x', 'twitter']);
  }
  if (normPlatform === 'quora') {
    return query.eq('platform', 'quora');
  }
  if (normPlatform === 'instagram') {
    return query.eq('platform', 'instagram');
  }
  if (normPlatform === 'linkedin') {
    return query.eq('platform', 'linkedin');
  }
  if (normPlatform === 'facebook') {
    return query.eq('platform', 'facebook');
  }
  return query;
}

// ADMIN: FETCH ALL TASKS
export async function getAllTasks(platform: 'reddit' | 'youtube' | 'x' | 'quora' | 'instagram' | 'linkedin' | 'facebook' | 'all' = 'all') {
  const supabase = await createClient()
  
  // Verify Admin (slim — only needs role)
  const profile = await getCurrentUserProfileSlim()
  if (profile?.role !== 'admin') return { error: 'Unauthorized' }

  // Non-blocking maintenance operations (throttled internally)
  releaseExpiredClaims(supabase).catch(() => {});
  releaseScheduledTasks(supabase).catch(() => {});

  const normPlatform = (platform || 'all').toLowerCase().trim();

  // 1. Fetch ALL active/scheduled tasks in 1,000-row batches so tasks older than 7 days / 500 rows remain visible until completed
  const fetchAllActiveTasks = async () => {
    const batchSize = 1000;
    const candidateLists = cachedActiveTaskStatuses
      ? [cachedActiveTaskStatuses, ...ACTIVE_TASK_STATUS_CANDIDATES.filter((c) => c !== cachedActiveTaskStatuses)]
      : ACTIVE_TASK_STATUS_CANDIDATES;

    for (const statuses of candidateLists) {
      const rows: any[] = [];
      let from = 0;
      let enumMismatch = false;

      while (true) {
        let activeQuery = supabase
          .from('tasks')
          .select(ADMIN_TASK_SELECT_FIELDS)
          .in('status', statuses)
          .order('created_at', { ascending: false })
          .order('id', { ascending: true })
          .range(from, from + batchSize - 1);

        activeQuery = applyAdminTaskPlatformFilter(activeQuery, normPlatform);

        const { data, error } = await activeQuery;
        if (error) {
          if (error.message?.includes('task_status') || error.message?.includes('invalid input value for enum')) {
            enumMismatch = true;
            break;
          }
          return { data: rows, error };
        }

        if (!data || data.length === 0) break;
        rows.push(...data);
        if (data.length < batchSize) break;
        from += batchSize;
      }

      if (!enumMismatch) {
        cachedActiveTaskStatuses = statuses;
        return { data: rows, error: null };
      }
    }

    return { data: [], error: null };
  };

  // 2. Fetch latest 500 tasks overall (enum-agnostic) for recent completed/claimed tasks while keeping egress bounded
  let recentQuery = supabase
    .from('tasks')
    .select(ADMIN_TASK_SELECT_FIELDS)
    .order('created_at', { ascending: false })
    .limit(500);

  recentQuery = applyAdminTaskPlatformFilter(recentQuery, normPlatform);

  const [activeRes, recentRes] = await Promise.all([
    fetchAllActiveTasks(),
    recentQuery
  ]);

  const queryErr = activeRes.error || recentRes.error;
  if (queryErr) return { error: queryErr.message };

  // Merge & deduplicate by id
  const taskById = new Map<string, any>();
  for (const t of activeRes.data || []) {
    taskById.set(t.id, t);
  }
  for (const t of recentRes.data || []) {
    if (!taskById.has(t.id)) {
      taskById.set(t.id, t);
    }
  }

  const allData = Array.from(taskById.values()).sort(
    (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
  );
  if (allData.length === 0) return { tasks: [] };

  // Secondary strict isolation filter in memory
  let filteredData = allData;
  if (normPlatform === 'reddit') {
    filteredData = allData.filter((t: any) => !t.platform || t.platform.toLowerCase() === 'reddit');
  } else if (normPlatform === 'x' || normPlatform === 'twitter') {
    filteredData = allData.filter((t: any) => t.platform && (t.platform.toLowerCase() === 'x' || t.platform.toLowerCase() === 'twitter'));
  } else if (normPlatform !== 'all') {
    filteredData = allData.filter((t: any) => t.platform && t.platform.toLowerCase() === normPlatform);
  }

  const formatted = filteredData.map((t: any) => {
    const activeCount = t.task_claims?.filter((c: any) => ['claimed', 'submitted', 'approved'].includes(c.status)).length || 0;
    const approvedCount = t.task_claims?.filter((c: any) => c.status === 'approved').length || 0;
    const totalBonus = t.task_claims?.filter((c: any) => c.status === 'approved').reduce((sum: number, c: any) => sum + (Number(c.bonus_amount) || 0), 0) || 0;
    const clientTaskId = t.custom_id || t.instructions?.match(/\[Client Task ID:\s*([A-Za-z0-9_-]+)\]/i)?.[1] || null;
    return {
      ...t,
      custom_id: clientTaskId,
      active_claims_count: activeCount,
      approved_claims_count: approvedCount,
      total_bonus_amount: totalBonus
    };
  });

  return { tasks: formatted }
}

// HELPER: SYNC TASK STATUS (available, claimed, completed) BASED ON SLOTS & CLAIMS
async function syncTaskStatus(supabase: any, taskId: string) {
  const { error } = await supabase.rpc('sync_task_status_secure', { p_task_id: taskId });
  if (error) console.error('Error syncing task status:', error.message);
}

// Throttle timestamps to prevent redundant executions on every single page render
let lastScheduledReleaseTime = 0;
let lastExpiredReleaseTime = 0;
const MAINTENANCE_THROTTLE_MS = 3 * 60 * 1000; // 3 minutes

// HELPER: AUTO-RELEASE SCHEDULED TASKS WHOSE TIME HAS ARRIVED (Throttled)
async function releaseScheduledTasks(supabase: any) {
  const now = Date.now();
  if (now - lastScheduledReleaseTime < MAINTENANCE_THROTTLE_MS) return;
  lastScheduledReleaseTime = now;

  const nowIso = new Date().toISOString();
  await supabase
    .from('tasks')
    .update({ status: 'available' })
    .eq('status', 'scheduled')
    .lte('scheduled_for', nowIso);
}

// HELPER: LAZY RELEASE EXPIRED CLAIMS (Throttled)
async function releaseExpiredClaims(supabase: any) {
  const now = Date.now();
  if (now - lastExpiredReleaseTime < MAINTENANCE_THROTTLE_MS) return;
  lastExpiredReleaseTime = now;

  const { error } = await supabase.rpc('release_expired_claims_secure');
  if (error) console.error('Error releasing expired claims:', error.message);
}

// WORKER: FETCH AVAILABLE TASKS (Filtered by Tags & Remaining Slots)
export type WorkerSidebarTaskCounts = {
  reddit: number
  youtube: number
  x: number
  quora: number
  instagram: number
  linkedin: number
  facebook: number
  karma_farm: number
}

function normalizeTaskPlatform(platform?: string | null): keyof Omit<WorkerSidebarTaskCounts, 'karma_farm'> | null {
  const normalized = (platform || 'reddit').toLowerCase().trim()
  if (normalized === 'reddit') return 'reddit'
  if (normalized === 'youtube') return 'youtube'
  if (normalized === 'x' || normalized === 'twitter') return 'x'
  if (normalized === 'quora') return 'quora'
  if (normalized === 'instagram') return 'instagram'
  if (normalized === 'linkedin') return 'linkedin'
  if (normalized === 'facebook') return 'facebook'
  return null
}

async function fetchAvailableTasksForProfile(
  supabase: any,
  profile: any,
  platformFilter?: string,
  options?: { runMaintenance?: boolean }
) {
  const activeRedditAccount = profile.reddit_accounts?.find((a: any) => a.id === profile.active_reddit_account_id)
  const activeYoutubeAccount = profile.youtube_accounts?.find((a: any) => a.id === profile.active_youtube_account_id)
  const activeXAccount = profile.x_accounts?.find((a: any) => a.id === profile.active_x_account_id)
  const activeQuoraAccount = profile.quora_accounts?.find((a: any) => a.id === profile.active_quora_account_id)
  const activeInstagramAccount = profile.instagram_accounts?.find((a: any) => a.id === profile.active_instagram_account_id)
  const activeLinkedinAccount = profile.linkedin_accounts?.find((a: any) => a.id === profile.active_linkedin_account_id)
  const activeFacebookAccount = profile.facebook_accounts?.find((a: any) => a.id === profile.active_facebook_account_id)

  const isRedditVerified = activeRedditAccount?.status === 'verified'
  const isYoutubeVerified = activeYoutubeAccount?.status === 'verified'
  const isXVerified = activeXAccount?.status === 'verified'
  const isQuoraVerified = activeQuoraAccount?.status === 'verified'
  const isInstagramVerified = activeInstagramAccount?.status === 'verified'
  const isLinkedinVerified = activeLinkedinAccount?.status === 'verified'
  const isFacebookVerified = activeFacebookAccount?.status === 'verified'

  const verifiedByPlatform: Record<keyof Omit<WorkerSidebarTaskCounts, 'karma_farm'>, boolean> = {
    reddit: isRedditVerified,
    youtube: isYoutubeVerified,
    x: isXVerified,
    quora: isQuoraVerified,
    instagram: isInstagramVerified,
    linkedin: isLinkedinVerified,
    facebook: isFacebookVerified,
  }

  // Strict verification check based on requested platform
  if (platformFilter) {
    const requestedPlatform = normalizeTaskPlatform(platformFilter)
    if (requestedPlatform && !verifiedByPlatform[requestedPlatform]) {
      return {
        standardTasks: [],
        karmaTasks: [],
        activeRedditAccount,
        activeXAccount,
      }
    }
  } else if (!Object.values(verifiedByPlatform).some(Boolean)) {
    return {
      standardTasks: [],
      karmaTasks: [],
      activeRedditAccount,
      activeXAccount,
    }
  }

  if (options?.runMaintenance) {
    // Non-blocking maintenance operations
    releaseExpiredClaims(supabase).catch(() => {})
    releaseScheduledTasks(supabase).catch(() => {})
  }

  // Get available tasks bypassing RLS (with optional p_platform)
  let { data, error } = await supabase.rpc('get_available_tasks_secure', {
    p_user_id: profile.id,
    p_reddit_account_id: isRedditVerified ? activeRedditAccount.id : null,
    p_youtube_account_id: isYoutubeVerified ? activeYoutubeAccount.id : null,
    p_x_account_id: isXVerified ? activeXAccount.id : null,
    p_quora_account_id: isQuoraVerified ? activeQuoraAccount.id : null,
    p_instagram_account_id: isInstagramVerified ? activeInstagramAccount.id : null,
    p_linkedin_account_id: isLinkedinVerified ? activeLinkedinAccount.id : null,
    p_facebook_account_id: isFacebookVerified ? activeFacebookAccount.id : null,
    p_platform: platformFilter || null
  })

  if (error && (error.code === 'PGRST202' || error.message.includes('get_available_tasks_secure') || error.message.includes('parameter'))) {
    // Fallback to 8-arg RPC without p_platform
    const fallbackRes = await supabase.rpc('get_available_tasks_secure', {
      p_user_id: profile.id,
      p_reddit_account_id: isRedditVerified ? activeRedditAccount.id : null,
      p_youtube_account_id: isYoutubeVerified ? activeYoutubeAccount.id : null,
      p_x_account_id: isXVerified ? activeXAccount.id : null,
      p_quora_account_id: isQuoraVerified ? activeQuoraAccount.id : null,
      p_instagram_account_id: isInstagramVerified ? activeInstagramAccount.id : null,
      p_linkedin_account_id: isLinkedinVerified ? activeLinkedinAccount.id : null,
      p_facebook_account_id: isFacebookVerified ? activeFacebookAccount.id : null
    })
    data = fallbackRes.data
    error = fallbackRes.error
  }

  if (error && (error.code === 'PGRST202' || error.message.includes('get_available_tasks_secure'))) {
    const fallbackRes7 = await supabase.rpc('get_available_tasks_secure', {
      p_user_id: profile.id,
      p_reddit_account_id: isRedditVerified ? activeRedditAccount.id : null,
      p_youtube_account_id: isYoutubeVerified ? activeYoutubeAccount.id : null,
      p_x_account_id: isXVerified ? activeXAccount.id : null,
      p_quora_account_id: isQuoraVerified ? activeQuoraAccount.id : null,
      p_instagram_account_id: isInstagramVerified ? activeInstagramAccount.id : null,
      p_linkedin_account_id: isLinkedinVerified ? activeLinkedinAccount.id : null
    })
    data = fallbackRes7.data
    error = fallbackRes7.error
  }

  // Resilient fallback: if RPC fails (e.g. invalid input value for enum task_status: "paused")
  if (error && (error.message.includes('paused') || error.message.includes('task_status') || error.code === 'PGRST202' || error.message.includes('get_available_tasks_secure'))) {
    console.warn('RPC failed with error, using direct query fallback:', error.message)
    const oneHourAgoMs = Date.now() - 60 * 60 * 1000
    const twentyHoursMs = 20 * 60 * 60 * 1000
    const twentyFourHoursMs = 24 * 60 * 60 * 1000
    const isUgcTask = (t: any) => {
      const lowerTitle = (t.title || '').toLowerCase()
      return lowerTitle.startsWith('user-generated') || lowerTitle.startsWith('ugc') || (t.task_category || '').toLowerCase() === 'ugc'
    }

    let directQuery = supabase
      .from('tasks')
      .select(`
        id, created_at, title, task_category, task_type, content_mode,
        subreddit_id, post_link, instructions, content_body, flair,
        image_url, payment_amount, max_claims, due_date, scheduled_for,
        status, task_seq_id, platform, admin_lookup_status,
        subreddits:subreddit_id(name),
        task_claims(id, status, claimed_at, submitted_at, user_id, reddit_account_id, youtube_account_id, x_account_id, quora_account_id, instagram_account_id, linkedin_account_id, facebook_account_id)
      `)
      .in('status', ['available', 'claimed'])

    if (platformFilter) {
      const pf = platformFilter.toLowerCase().trim()
      if (pf === 'reddit') {
        directQuery = directQuery.or('platform.eq.reddit,platform.is.null')
      } else if (pf === 'x' || pf === 'twitter') {
        directQuery = directQuery.in('platform', ['x', 'twitter'])
      } else {
        directQuery = directQuery.eq('platform', pf)
      }
    }

    const { data: directTasks, error: directErr } = await directQuery

    if (!directErr && directTasks) {
      const nowMs = Date.now()
      data = directTasks
        .filter((t: any) => {
          if (t.admin_lookup_status === 'pending' || t.admin_lookup_status === 'hidden') return false

          const activeClaims = (t.task_claims || []).filter((c: any) =>
            ['claimed', 'submitted', 'approved'].includes(c.status) &&
            !(c.status === 'claimed' && c.claimed_at && new Date(c.claimed_at).getTime() < oneHourAgoMs)
          ).length
          if ((t.max_claims || 1) - activeClaims <= 0) return false

          const taskPlat = (t.platform || 'reddit').toLowerCase()
          const isUgcRedditPostOrCrosspost =
            taskPlat === 'reddit' &&
            t.task_category !== 'karma_farm' &&
            (t.task_type === 'post' || t.task_type === 'crosspost') &&
            isUgcTask(t)

          const blockedByUserClaim = (t.task_claims || []).some((c: any) => {
            const matchesAccount =
              (taskPlat === 'reddit' && activeRedditAccount?.id && c.reddit_account_id === activeRedditAccount.id) ||
              (taskPlat === 'youtube' && activeYoutubeAccount?.id && c.youtube_account_id === activeYoutubeAccount.id) ||
              ((taskPlat === 'x' || taskPlat === 'twitter') && activeXAccount?.id && c.x_account_id === activeXAccount.id) ||
              (taskPlat === 'quora' && activeQuoraAccount?.id && c.quora_account_id === activeQuoraAccount.id) ||
              (taskPlat === 'instagram' && activeInstagramAccount?.id && c.instagram_account_id === activeInstagramAccount.id) ||
              (taskPlat === 'linkedin' && activeLinkedinAccount?.id && c.linkedin_account_id === activeLinkedinAccount.id) ||
              (taskPlat === 'facebook' && activeFacebookAccount?.id && c.facebook_account_id === activeFacebookAccount.id)

            if (!matchesAccount) return false

            if (isUgcRedditPostOrCrosspost) {
              if (c.status === 'rejected') return true
              if (c.status === 'claimed' && c.claimed_at && new Date(c.claimed_at).getTime() >= oneHourAgoMs) return true
              if (c.status === 'submitted' || c.status === 'approved') {
                const refTime = new Date(c.submitted_at || c.claimed_at).getTime()
                const windowMs = t.task_type === 'crosspost' ? twentyFourHoursMs : twentyHoursMs
                return nowMs - refTime < windowMs
              }
              return false
            }

            return c.status !== 'expired' && !(c.status === 'claimed' && c.claimed_at && new Date(c.claimed_at).getTime() < oneHourAgoMs)
          })

          return !blockedByUserClaim
        })
        .map((t: any) => {
          const activeClaims = (t.task_claims || []).filter((c: any) =>
            ['claimed', 'submitted', 'approved'].includes(c.status) &&
            !(c.status === 'claimed' && c.claimed_at && new Date(c.claimed_at).getTime() < oneHourAgoMs)
          ).length
          return {
            ...t,
            subreddit_name: t.subreddits?.name || null,
            active_claims_count: activeClaims,
            slots_remaining: Math.max(0, (t.max_claims || 1) - activeClaims)
          }
        })
      error = null
    }
  }

  if (error) return { error: error.message }

  // If Facebook is verified, fetch available Facebook tasks if RPC doesn't include them
  const hasFacebookInRpc = (data || []).some((t: any) => t.platform === 'facebook')
  if ((!platformFilter || platformFilter.toLowerCase().trim() === 'facebook') && isFacebookVerified && !hasFacebookInRpc) {
    const { data: fbTasks } = await supabase
      .from('tasks')
      .select('id, created_at, title, task_category, task_type, content_mode, subreddit_id, post_link, instructions, content_body, flair, image_url, payment_amount, max_claims, due_date, scheduled_for, status, task_seq_id, platform, admin_lookup_status, task_claims(id, status, facebook_account_id)')
      .eq('platform', 'facebook')
      .eq('status', 'available')

    if (fbTasks && fbTasks.length > 0) {
      const activeFbAccountId = activeFacebookAccount?.id
      const formattedFb = fbTasks
        .filter((t: any) => {
          if (t.admin_lookup_status === 'pending' || t.admin_lookup_status === 'hidden') return false
          const alreadyClaimed = t.task_claims?.some((c: any) =>
            c.facebook_account_id === activeFbAccountId && c.status !== 'expired'
          )
          if (alreadyClaimed) return false
          const activeClaims = t.task_claims?.filter((c: any) => ['claimed', 'submitted', 'approved'].includes(c.status)).length || 0
          return t.max_claims > activeClaims
        })
        .map((t: any) => {
          const activeCount = t.task_claims?.filter((c: any) => ['claimed', 'submitted', 'approved'].includes(c.status)).length || 0
          return {
            ...t,
            active_claims_count: activeCount,
            slots_remaining: Math.max(0, t.max_claims - activeCount),
            subreddits: null
          }
        })

      data = [...(data || []), ...formattedFb]
    }
  }

  // Collect all assigned tag IDs for the worker's ACTIVE verified Reddit account + user profile
  const userTagIds = new Set<string>()
  const activeRedditAccountId = isRedditVerified ? activeRedditAccount.id : null
  if (activeRedditAccountId) {
    if (Array.isArray(activeRedditAccount.reddit_account_subreddits)) {
      activeRedditAccount.reddit_account_subreddits.forEach((tm: any) => {
        if (tm.subreddit_id) userTagIds.add(tm.subreddit_id)
      })
    }
    try {
      const { data: tagMappings } = await supabase
        .from('reddit_account_subreddits')
        .select('subreddit_id')
        .eq('reddit_account_id', activeRedditAccountId)
      if (tagMappings) {
        tagMappings.forEach((tm: any) => {
          if (tm.subreddit_id) userTagIds.add(tm.subreddit_id)
        })
      }
    } catch {}
    try {
      const { data: userRow } = await supabase
        .from('users')
        .select('assigned_tag_id, task_rates')
        .eq('id', profile.id)
        .maybeSingle()
      if (userRow?.assigned_tag_id) userTagIds.add(userRow.assigned_tag_id)
      if (userRow?.task_rates?.assigned_tag_id) userTagIds.add(userRow.task_rates.assigned_tag_id)
    } catch {}
  }

  const visibleTasks = (data || []).filter((t: any) => {
    if (t.admin_lookup_status === 'pending' || t.admin_lookup_status === 'hidden') return false

    const taskPlat = normalizeTaskPlatform(t.platform)
    if (!taskPlat || !verifiedByPlatform[taskPlat]) return false

    return true
  })

  const karmaTasks = visibleTasks.filter(
    (t: any) => t.task_category === 'karma_farm' && (!t.platform || t.platform.toLowerCase() === 'reddit')
  )

  // Format to match the old schema for the frontend, and exclude karma farm tasks and tasks pending admin lookup
  // STRICT TAG MATCHING (REDDIT ONLY): If a Reddit task has a tag assigned or is a client task, ONLY workers with the same tag on their active Reddit account can see it! All other platforms are open for all workers.
  const standardTasks = visibleTasks
    .filter((t: any) => {
      if (t.task_category === 'karma_farm') return false

      const isReddit = !t.platform || t.platform === 'reddit'
      if (isReddit) {
        const clientTaskId = t.custom_id || t.instructions?.match(/\[Client Task ID:\s*([A-Za-z0-9_-]+)\]/i)?.[1] || null
        const isClientTask = Boolean(clientTaskId || t.client_id || t.campaign_id)
        if (t.subreddit_id && !userTagIds.has(t.subreddit_id)) {
          return false
        }
        if (isClientTask && (!t.subreddit_id || !userTagIds.has(t.subreddit_id))) {
          return false
        }
        // Guard: If a Reddit task points to a specific subreddit in post_link but has no assigned subreddit_id
        // (e.g. its subreddit was deleted), do NOT leak it to workers as "Open for All"!
        if (!t.subreddit_id && t.post_link && /reddit\.com\/r\/([a-zA-Z0-9_]+)/i.test(t.post_link)) {
          return false
        }
      }
      return true
    })
    .map((t: any) => {
      const clientTaskId = t.custom_id || t.instructions?.match(/\[Client Task ID:\s*([A-Za-z0-9_-]+)\]/i)?.[1] || null
      return {
        ...t,
        custom_id: clientTaskId,
        subreddits: t.subreddit_name ? { name: t.subreddit_name } : null
      }
    })

  return {
    standardTasks,
    karmaTasks,
    activeRedditAccount,
    activeXAccount,
  }
}

export async function getWorkerSidebarTaskCounts(existingProfile?: any): Promise<WorkerSidebarTaskCounts> {
  const emptyCounts: WorkerSidebarTaskCounts = {
    reddit: 0,
    youtube: 0,
    x: 0,
    quora: 0,
    instagram: 0,
    linkedin: 0,
    facebook: 0,
    karma_farm: 0,
  }

  const supabase = await createClient()
  const profile = existingProfile || await getCurrentUserProfileSlim()
  if (!profile || profile.role !== 'worker') return emptyCounts

  const result = await fetchAvailableTasksForProfile(supabase, profile)
  if ('error' in result) return emptyCounts

  const counts: WorkerSidebarTaskCounts = {
    ...emptyCounts,
    karma_farm: result.karmaTasks.length,
  }

  for (const task of result.standardTasks) {
    const plat = normalizeTaskPlatform(task.platform)
    if (plat) {
      counts[plat] += 1
    }
  }

  return counts
}

export async function getAvailableTasks(platformFilter?: string) {
  const supabase = await createClient()
  const profile = await getCurrentUserProfileSlim()
  
  if (!profile) return { error: 'Unauthorized' }

  const result = await fetchAvailableTasksForProfile(supabase, profile, platformFilter, { runMaintenance: true })
  if ('error' in result) return { error: result.error }

  const { standardTasks: availableTasks, activeRedditAccount, activeXAccount } = result

  if (availableTasks.length === 0 && platformFilter) {
    const requestedPlatform = normalizeTaskPlatform(platformFilter)
    const activeByPlatform: Record<string, any> = {
      reddit: activeRedditAccount,
      youtube: profile.youtube_accounts?.find((a: any) => a.id === profile.active_youtube_account_id),
      x: activeXAccount,
      quora: profile.quora_accounts?.find((a: any) => a.id === profile.active_quora_account_id),
      instagram: profile.instagram_accounts?.find((a: any) => a.id === profile.active_instagram_account_id),
      linkedin: profile.linkedin_accounts?.find((a: any) => a.id === profile.active_linkedin_account_id),
      facebook: profile.facebook_accounts?.find((a: any) => a.id === profile.active_facebook_account_id),
    }
    if (requestedPlatform && activeByPlatform[requestedPlatform]?.status !== 'verified') {
      return { tasks: [], postNextAvailableAt: null, commentNextAvailableAt: null, crosspostNextAvailableAt: null, upvoteNextAvailableAt: null, xPostNextAvailableAt: null, xOtherNextAvailableAt: null }
    }
  }

  // Calculate separate cooldowns for reddit and X (using 25h lookback on claimed_at to cover submitted_at up to 1h later)
  const twentyFiveHoursAgo = new Date(Date.now() - 25 * 60 * 60 * 1000);
  let claimsQuery = supabase
    .from('task_claims')
    .select('claimed_at, submitted_at, status, x_account_id, quora_account_id, reddit_account_id, tasks(task_type, task_category, platform)')
    .in('status', ['approved', 'submitted'])
    .gte('claimed_at', twentyFiveHoursAgo.toISOString())
    .order('claimed_at', { ascending: false });

  claimsQuery = claimsQuery.eq('user_id', profile.id);

  const { data: userRecentClaims } = await claimsQuery;

  const getEffectiveTime = (c: any) => new Date(c.submitted_at || c.claimed_at).getTime();

  const redditClaims = (userRecentClaims || [])
    .filter((c: any) => {
      const t = c.tasks;
      if (!t) return false;
      const isReddit = (t.platform || 'reddit') === 'reddit';
      const isStandard = t.task_category !== 'karma_farm';
      const isSameAccount = activeRedditAccount?.id ? c.reddit_account_id === activeRedditAccount.id : true;
      return isReddit && isStandard && isSameAccount;
    })
    .sort((a: any, b: any) => getEffectiveTime(b) - getEffectiveTime(a));

  const xClaims = (userRecentClaims || [])
    .filter((c: any) => {
      const t = c.tasks;
      if (!t) return false;
      const isX = t.platform === 'x';
      const isSameAccount = activeXAccount?.id ? c.x_account_id === activeXAccount.id : true;
      return isX && isSameAccount;
    })
    .sort((a: any, b: any) => getEffectiveTime(b) - getEffectiveTime(a));

  const nowMs = Date.now();

  // --- REDDIT POST COOLDOWN: 1 post task in last 20 hours ---
  const postClaims = redditClaims.filter((c: any) => c.tasks?.task_type === 'post');
  let postNextAvailableAt: string | null = null;
  if (postClaims.length > 0) {
    const latestPostTime = getEffectiveTime(postClaims[0]);
    if (nowMs - latestPostTime < 20 * 60 * 60 * 1000) {
      postNextAvailableAt = new Date(latestPostTime + 20 * 60 * 60 * 1000).toISOString();
    }
  }

  // --- REDDIT COMMENT COOLDOWN: 2 comment tasks in last 1 hour ---
  const commentClaims = redditClaims.filter((c: any) => {
    if (c.tasks?.task_type !== 'comment') return false;
    return nowMs - getEffectiveTime(c) < 60 * 60 * 1000;
  });
  let commentNextAvailableAt: string | null = null;
  if (commentClaims.length >= 2) {
    const oldestInWindow = getEffectiveTime(commentClaims[commentClaims.length - 1]);
    commentNextAvailableAt = new Date(oldestInWindow + 60 * 60 * 1000).toISOString();
  }

  // --- REDDIT CROSSPOST COOLDOWN: 1 crosspost task in last 24 hours ---
  const crosspostClaims = redditClaims.filter((c: any) => c.tasks?.task_type === 'crosspost');
  let crosspostNextAvailableAt: string | null = null;
  if (crosspostClaims.length > 0) {
    const latestCrosspostTime = getEffectiveTime(crosspostClaims[0]);
    if (nowMs - latestCrosspostTime < 24 * 60 * 60 * 1000) {
      crosspostNextAvailableAt = new Date(latestCrosspostTime + 24 * 60 * 60 * 1000).toISOString();
    }
  }

  // --- REDDIT UPVOTE COOLDOWN: 5 upvote tasks in last 1 hour ---
  const upvoteClaims = redditClaims.filter((c: any) => {
    if (c.tasks?.task_type !== 'upvote') return false;
    return nowMs - getEffectiveTime(c) < 60 * 60 * 1000;
  });
  let upvoteNextAvailableAt: string | null = null;
  if (upvoteClaims.length >= 5) {
    const oldestInWindow = getEffectiveTime(upvoteClaims[upvoteClaims.length - 1]);
    upvoteNextAvailableAt = new Date(oldestInWindow + 60 * 60 * 1000).toISOString();
  }

  // --- X POST COOLDOWN: 1 post task in last 20 hours ---
  const xPostClaims = xClaims.filter((c: any) => c.tasks?.task_type === 'post');
  let xPostNextAvailableAt: string | null = null;
  if (xPostClaims.length > 0) {
    const latestPostTime = getEffectiveTime(xPostClaims[0]);
    if (nowMs - latestPostTime < 20 * 60 * 60 * 1000) {
      xPostNextAvailableAt = new Date(latestPostTime + 20 * 60 * 60 * 1000).toISOString();
    }
  }

  // --- X OTHER ACTIONS COOLDOWN: 2 tasks in last 1 hour ---
  const xOtherClaims = xClaims.filter((c: any) => {
    if (c.tasks?.task_type === 'post') return false;
    return nowMs - getEffectiveTime(c) < 60 * 60 * 1000;
  });
  let xOtherNextAvailableAt: string | null = null;
  if (xOtherClaims.length >= 2) {
    const oldestInWindow = getEffectiveTime(xOtherClaims[xOtherClaims.length - 1]);
    xOtherNextAvailableAt = new Date(oldestInWindow + 60 * 60 * 1000).toISOString();
  }

  // Strictly isolate tasks by platform if a platform filter is specified
  let finalAvailableTasks = availableTasks;
  if (platformFilter) {
    const pf = platformFilter.toLowerCase().trim();
    if (pf === 'reddit') {
      finalAvailableTasks = availableTasks.filter((t: any) => (!t.platform || t.platform.toLowerCase() === 'reddit'));
    } else if (pf === 'x' || pf === 'twitter') {
      finalAvailableTasks = availableTasks.filter((t: any) => t.platform && (t.platform.toLowerCase() === 'x' || t.platform.toLowerCase() === 'twitter'));
    } else {
      finalAvailableTasks = availableTasks.filter((t: any) => t.platform && t.platform.toLowerCase() === pf);
    }
  }

  return { 
    tasks: finalAvailableTasks, 
    postNextAvailableAt, 
    commentNextAvailableAt, 
    crosspostNextAvailableAt, 
    upvoteNextAvailableAt,
    xPostNextAvailableAt,
    xOtherNextAvailableAt
  }
}

// WORKER: FETCH MY CLAIMED TASKS
export async function getMyTasks() {
  const supabase = await createClient()
  const profile = await getCurrentUserProfileSlim()
  
  if (!profile) return { error: 'Unauthorized' }
  
  const activeRedditAccount = profile.reddit_accounts?.find((a: any) => a.id === profile.active_reddit_account_id && a.status === 'verified')
  const activeYoutubeAccount = profile.youtube_accounts?.find((a: any) => a.id === profile.active_youtube_account_id && a.status === 'verified')
  const activeXAccount = profile.x_accounts?.find((a: any) => a.id === profile.active_x_account_id && a.status === 'verified')
  const activeQuoraAccount = profile.quora_accounts?.find((a: any) => a.id === profile.active_quora_account_id && a.status === 'verified')
  const activeInstagramAccount = profile.instagram_accounts?.find((a: any) => a.id === profile.active_instagram_account_id && a.status === 'verified')
  const activeLinkedInAccount = profile.linkedin_accounts?.find((a: any) => a.id === profile.active_linkedin_account_id && a.status === 'verified')
  const activeFacebookAccount = profile.facebook_accounts?.find((a: any) => a.id === profile.active_facebook_account_id && a.status === 'verified')

  if (!activeRedditAccount && !activeYoutubeAccount && !activeXAccount && !activeQuoraAccount && !activeInstagramAccount && !activeLinkedInAccount && !activeFacebookAccount) {
    return { claims: [] }
  }

  // Lazy release any expired claims in the background without blocking render
  releaseExpiredClaims(supabase).catch(() => {});

  // Fetch all claims for active reddit, youtube, x, quora, instagram, linkedin, or facebook accounts
  let query = supabase
    .from('task_claims')
    .select(`
      *,
      tasks (
        *,
        subreddits (
          name
        )
      )
    `);

  const orConditions: string[] = [];
  if (activeRedditAccount) orConditions.push(`reddit_account_id.eq.${activeRedditAccount.id}`);
  if (activeYoutubeAccount) orConditions.push(`youtube_account_id.eq.${activeYoutubeAccount.id}`);
  if (activeXAccount) orConditions.push(`x_account_id.eq.${activeXAccount.id}`);
  if (activeQuoraAccount) orConditions.push(`quora_account_id.eq.${activeQuoraAccount.id}`);
  if (activeInstagramAccount) orConditions.push(`instagram_account_id.eq.${activeInstagramAccount.id}`);
  if (activeLinkedInAccount) orConditions.push(`linkedin_account_id.eq.${activeLinkedInAccount.id}`);
  if (activeFacebookAccount) orConditions.push(`facebook_account_id.eq.${activeFacebookAccount.id}`);

  if (orConditions.length > 0) {
    query = query.or(orConditions.join(','));
  } else {
    return { claims: [] };
  }

  const { data, error } = await query.order('claimed_at', { ascending: false });

  if (error) return { error: error.message }
  const claims = (data || []).filter((c: any) => (c.tasks as any)?.task_category !== 'karma_farm');
  return { claims }
}


// WORKER: CLAIM TASK (With Slot Limits & 1-hour window)
export async function claimTask(taskId: string) {
  const supabase = await createClient()
  const profile = await getCurrentUserProfileSlim()
  if (!profile) return { error: 'Unauthorized' }
  
  // Fetch target task info
  const { data: targetTask } = await supabase.from('tasks').select('platform, task_type, task_category, subreddit_id, instructions, custom_id').eq('id', taskId).single();
  const platform = targetTask?.platform || 'reddit';

  // Strict tag verification (REDDIT ONLY): If a Reddit task has a tag assigned or is a client task, the worker's active Reddit account must have that matching tag. All other platforms are open for all workers.
  const isReddit = !platform || platform === 'reddit';
  if (isReddit) {
    const isClientTask = Boolean((targetTask as any)?.custom_id?.startsWith('C') || targetTask?.instructions?.includes('[Client Task ID:'));
    if (targetTask?.subreddit_id || isClientTask) {
      const activeRedditAccount = profile.reddit_accounts?.find((a: any) => a.id === profile.active_reddit_account_id);
      if (!activeRedditAccount || activeRedditAccount.status !== 'verified') {
        return { error: 'You need an active verified Reddit account to claim this task.' };
      }

      const userTagIds = new Set<string>();
      if (Array.isArray(activeRedditAccount.reddit_account_subreddits)) {
        activeRedditAccount.reddit_account_subreddits.forEach((tm: any) => {
          if (tm.subreddit_id) userTagIds.add(tm.subreddit_id);
        });
      }
      try {
        const { data: tagMappings } = await supabase
          .from('reddit_account_subreddits')
          .select('subreddit_id')
          .eq('reddit_account_id', activeRedditAccount.id);
        if (tagMappings) {
          tagMappings.forEach((tm: any) => {
            if (tm.subreddit_id) userTagIds.add(tm.subreddit_id);
          });
        }
      } catch {}

      try {
        const { data: userRow } = await supabase
          .from('users')
          .select('assigned_tag_id, task_rates')
          .eq('id', profile.id)
          .maybeSingle();
        if (userRow?.assigned_tag_id) userTagIds.add(userRow.assigned_tag_id);
        if (userRow?.task_rates?.assigned_tag_id) userTagIds.add(userRow.task_rates.assigned_tag_id);
      } catch {}

      if (!targetTask?.subreddit_id || !userTagIds.has(targetTask.subreddit_id)) {
        return { error: 'This Reddit task is reserved for workers with the matching subreddit tag assigned to their active Reddit account.' };
      }
    }
  }

  let accountId = null;
  if (platform === 'facebook') {
    const activeFacebookAccount = profile.facebook_accounts?.find((a: any) => a.id === profile.active_facebook_account_id);
    if (!activeFacebookAccount || activeFacebookAccount.status !== 'verified') return { error: 'Facebook account not verified or active' };
    accountId = activeFacebookAccount.id;
  } else if (platform === 'linkedin') {
    const activeLinkedInAccount = profile.linkedin_accounts?.find((a: any) => a.id === profile.active_linkedin_account_id);
    if (!activeLinkedInAccount || activeLinkedInAccount.status !== 'verified') return { error: 'LinkedIn account not verified or active' };
    accountId = activeLinkedInAccount.id;
  } else if (platform === 'instagram') {
    const activeInstagramAccount = profile.instagram_accounts?.find((a: any) => a.id === profile.active_instagram_account_id);
    if (!activeInstagramAccount || activeInstagramAccount.status !== 'verified') return { error: 'Instagram account not verified or active' };
    accountId = activeInstagramAccount.id;
  } else if (platform === 'quora') {
    const activeQuoraAccount = profile.quora_accounts?.find((a: any) => a.id === profile.active_quora_account_id);
    if (!activeQuoraAccount || activeQuoraAccount.status !== 'verified') return { error: 'Quora account not verified or active' };
    accountId = activeQuoraAccount.id;
  } else if (platform === 'x') {
    const activeXAccount = profile.x_accounts?.find((a: any) => a.id === profile.active_x_account_id);
    if (!activeXAccount || activeXAccount.status !== 'verified') return { error: 'X (Twitter) account not verified or active' };
    accountId = activeXAccount.id;
  } else if (platform === 'youtube') {
    const activeYoutubeAccount = profile.youtube_accounts?.find((a: any) => a.id === profile.active_youtube_account_id);
    if (!activeYoutubeAccount || activeYoutubeAccount.status !== 'verified') return { error: 'YouTube account not verified or active' };
    accountId = activeYoutubeAccount.id;
  } else {
    const activeRedditAccount = profile.reddit_accounts?.find((a: any) => a.id === profile.active_reddit_account_id);
    if (!activeRedditAccount || activeRedditAccount.status !== 'verified') return { error: 'Reddit account not verified or active' };
    accountId = activeRedditAccount.id;
  }

  // Defensive server-side cooldown verification (scoped to active account)
  if (targetTask && platform === 'quora' && accountId) {
    const nowMs = Date.now();
    const oneHourAgo = new Date(nowMs - 60 * 60 * 1000);
    const { data: userRecentClaims } = await supabase
      .from('task_claims')
      .select('claimed_at, status, tasks(task_type, platform)')
      .eq('quora_account_id', accountId)
      .in('status', ['approved', 'submitted'])
      .gte('claimed_at', oneHourAgo.toISOString())
      .order('claimed_at', { ascending: false });

    const quoraClaimsForType = (userRecentClaims || []).filter((c: any) => c.tasks?.platform === 'quora' && c.tasks?.task_type === targetTask.task_type);

    if (quoraClaimsForType.length >= 3) {
      return { error: `Quora action limit reached: You can only complete 3 ${targetTask.task_type.replace('_', ' ')} tasks per hour on this Quora account.` };
    }
  } else if (targetTask && targetTask.task_category !== 'karma_farm' && platform === 'reddit' && accountId) {
    const nowMs = Date.now();
    const twentyFiveHoursAgo = new Date(nowMs - 25 * 60 * 60 * 1000);
    const { data: userRecentClaims } = await supabase
      .from('task_claims')
      .select('claimed_at, submitted_at, status, tasks(task_type, task_category, platform)')
      .eq('reddit_account_id', accountId)
      .in('status', ['approved', 'submitted'])
      .gte('claimed_at', twentyFiveHoursAgo.toISOString())
      .order('claimed_at', { ascending: false });

    const getEffTime = (c: any) => new Date(c.submitted_at || c.claimed_at).getTime();
    const redditClaims = (userRecentClaims || [])
      .filter((c: any) => {
        const t = c.tasks;
        if (!t) return false;
        const isReddit = (t.platform || 'reddit') === 'reddit';
        const isStandard = t.task_category !== 'karma_farm';
        return isReddit && isStandard;
      })
      .sort((a: any, b: any) => getEffTime(b) - getEffTime(a));

    if (targetTask.task_type === 'post') {
      const postClaims = redditClaims.filter((c: any) => c.tasks?.task_type === 'post');
      if (postClaims.length > 0) {
        const latestTime = getEffTime(postClaims[0]);
        if (nowMs - latestTime < 20 * 60 * 60 * 1000) {
          return { error: 'Post limit reached: You can only complete 1 post task every 20 hours on this Reddit account.' };
        }
      }
    } else if (targetTask.task_type === 'comment') {
      const commentClaims = redditClaims.filter((c: any) => {
        if (c.tasks?.task_type !== 'comment') return false;
        return nowMs - getEffTime(c) < 60 * 60 * 1000;
      });
      if (commentClaims.length >= 2) {
        return { error: 'Comment limit reached: You can only complete 2 comment tasks per hour on this Reddit account.' };
      }
    } else if (targetTask.task_type === 'crosspost') {
      const crosspostClaims = redditClaims.filter((c: any) => c.tasks?.task_type === 'crosspost');
      if (crosspostClaims.length > 0) {
        const latestTime = getEffTime(crosspostClaims[0]);
        if (nowMs - latestTime < 24 * 60 * 60 * 1000) {
          return { error: 'Crosspost limit reached: You can only complete 1 crosspost task every 24 hours on this Reddit account.' };
        }
      }
    } else if (targetTask.task_type === 'upvote') {
      const upvoteClaims = redditClaims.filter((c: any) => {
        if (c.tasks?.task_type !== 'upvote') return false;
        return nowMs - getEffTime(c) < 60 * 60 * 1000;
      });
      if (upvoteClaims.length >= 5) {
        return { error: 'Upvote limit reached: You can only complete 5 upvote tasks per hour on this Reddit account.' };
      }
    }
  } else if (targetTask && platform === 'x' && accountId) {
    const nowMs = Date.now();
    const twentyFourHoursAgo = new Date(nowMs - 24 * 60 * 60 * 1000);
    const { data: userRecentClaims } = await supabase
      .from('task_claims')
      .select('claimed_at, status, tasks(task_type, platform)')
      .eq('x_account_id', accountId)
      .in('status', ['approved', 'submitted'])
      .gte('claimed_at', twentyFourHoursAgo.toISOString())
      .order('claimed_at', { ascending: false });

    const xClaims = (userRecentClaims || []).filter((c: any) => c.tasks?.platform === 'x');

    if (targetTask.task_type === 'post') {
      const postClaims = xClaims.filter((c: any) => c.tasks?.task_type === 'post');
      if (postClaims.length > 0) {
        const latestTime = new Date(postClaims[0].claimed_at).getTime();
        if (nowMs - latestTime < 20 * 60 * 60 * 1000) {
          return { error: 'X Post limit reached: You can only complete 1 post task every 20 hours on this X account.' };
        }
      }
    } else {
      const otherClaims = xClaims.filter((c: any) => {
        if (c.tasks?.task_type === 'post') return false;
        const claimTime = new Date(c.claimed_at).getTime();
        return nowMs - claimTime < 60 * 60 * 1000;
      });
      if (otherClaims.length >= 2) {
        return { error: 'X Action limit reached: You can only complete 2 tasks per hour on this X account.' };
      }
    }
  } else if (targetTask && platform === 'instagram' && accountId) {
    const nowMs = Date.now();
    const twentyFourHoursAgo = new Date(nowMs - 24 * 60 * 60 * 1000);
    const { data: userRecentClaims } = await supabase
      .from('task_claims')
      .select('claimed_at, status, tasks(task_type, platform)')
      .eq('instagram_account_id', accountId)
      .in('status', ['approved', 'submitted'])
      .gte('claimed_at', twentyFourHoursAgo.toISOString())
      .order('claimed_at', { ascending: false });

    const igClaims = (userRecentClaims || []).filter((c: any) => c.tasks?.platform === 'instagram');

    if (targetTask.task_type === 'post') {
      const postClaims = igClaims.filter((c: any) => c.tasks?.task_type === 'post');
      if (postClaims.length > 0) {
        const latestTime = new Date(postClaims[0].claimed_at).getTime();
        if (nowMs - latestTime < 20 * 60 * 60 * 1000) {
          return { error: 'Instagram Post limit reached: You can only complete 1 post task every 20 hours on this Instagram account.' };
        }
      }
    } else {
      const otherClaimsForType = igClaims.filter((c: any) => {
        if (c.tasks?.task_type !== targetTask.task_type) return false;
        const claimTime = new Date(c.claimed_at).getTime();
        return nowMs - claimTime < 60 * 60 * 1000;
      });
      if (otherClaimsForType.length >= 3) {
        return { error: `Instagram Action limit reached: You can only complete 3 ${targetTask.task_type.replace('_', ' ')} tasks per hour on this Instagram account.` };
      }
    }
  } else if (targetTask && platform === 'linkedin' && accountId) {
    const nowMs = Date.now();
    const twentyHoursAgo = new Date(nowMs - 20 * 60 * 60 * 1000);
    const oneHourAgo = new Date(nowMs - 60 * 60 * 1000);
    const isPostOrRepost = targetTask.task_type === 'post' || targetTask.task_type === 'repost';

    const { data: userRecentClaims } = await supabase
      .from('task_claims')
      .select('claimed_at, status, tasks(task_type, platform)')
      .eq('linkedin_account_id', accountId)
      .in('status', ['approved', 'submitted'])
      .gte('claimed_at', isPostOrRepost ? twentyHoursAgo.toISOString() : oneHourAgo.toISOString())
      .order('claimed_at', { ascending: false });

    const linkedinClaims = (userRecentClaims || []).filter((c: any) => c.tasks?.platform === 'linkedin');

    if (isPostOrRepost) {
      const postOrRepostClaims = linkedinClaims.filter((c: any) => c.tasks?.task_type === targetTask.task_type);
      if (postOrRepostClaims.length > 0) {
        const latestTime = new Date(postOrRepostClaims[0].claimed_at).getTime();
        if (nowMs - latestTime < 20 * 60 * 60 * 1000) {
          return { error: `LinkedIn ${targetTask.task_type === 'post' ? 'Post' : 'Repost'} limit reached: You can only complete 1 ${targetTask.task_type} task every 20 hours on this LinkedIn account.` };
        }
      }
    } else {
      const otherClaimsForType = linkedinClaims.filter((c: any) => {
        if (c.tasks?.task_type !== targetTask.task_type) return false;
        const claimTime = new Date(c.claimed_at).getTime();
        return nowMs - claimTime < 60 * 60 * 1000;
      });
      if (otherClaimsForType.length >= 3) {
        return { error: `LinkedIn Action limit reached: You can only complete 3 ${targetTask.task_type.replace('_', ' ')} tasks per hour on this LinkedIn account.` };
      }
    }
  } else if (targetTask && platform === 'facebook' && accountId) {
    const nowMs = Date.now();
    const twentyHoursAgo = new Date(nowMs - 20 * 60 * 60 * 1000);
    const oneHourAgo = new Date(nowMs - 60 * 60 * 1000);
    const isPost = targetTask.task_type === 'post';

    const { data: userRecentClaims } = await supabase
      .from('task_claims')
      .select('claimed_at, status, tasks(task_type, platform)')
      .eq('facebook_account_id', accountId)
      .in('status', ['approved', 'submitted'])
      .gte('claimed_at', isPost ? twentyHoursAgo.toISOString() : oneHourAgo.toISOString())
      .order('claimed_at', { ascending: false });

    const fbClaims = (userRecentClaims || []).filter((c: any) => c.tasks?.platform === 'facebook');

    if (isPost) {
      const postClaims = fbClaims.filter((c: any) => c.tasks?.task_type === 'post');
      if (postClaims.length > 0) {
        const latestTime = new Date(postClaims[0].claimed_at).getTime();
        if (nowMs - latestTime < 20 * 60 * 60 * 1000) {
          return { error: 'Facebook Post limit reached: You can only complete 1 post task every 20 hours on this Facebook account.' };
        }
      }
    } else {
      const otherClaimsForType = fbClaims.filter((c: any) => {
        if (c.tasks?.task_type !== targetTask.task_type) return false;
        const claimTime = new Date(c.claimed_at).getTime();
        return nowMs - claimTime < 60 * 60 * 1000;
      });
      if (otherClaimsForType.length >= 3) {
        return { error: `Facebook Action limit reached: You can only complete 3 ${targetTask.task_type.replace('_', ' ')} tasks per hour on this Facebook account.` };
      }
    }
  }

  // Call the secure RPC function to handle claiming atomically and bypass RLS
  let { data, error } = await supabase.rpc('claim_task_secure', {
    p_task_id: taskId,
    p_user_id: profile.id,
    p_reddit_account_id: platform === 'reddit' ? accountId : null,
    p_youtube_account_id: platform === 'youtube' ? accountId : null,
    p_x_account_id: platform === 'x' ? accountId : null,
    p_quora_account_id: platform === 'quora' ? accountId : null,
    p_instagram_account_id: platform === 'instagram' ? accountId : null,
    p_linkedin_account_id: platform === 'linkedin' ? accountId : null,
    p_facebook_account_id: platform === 'facebook' ? accountId : null
  });

  if (error && (error.code === 'PGRST202' || error.message.includes('claim_task_secure'))) {
    if (platform === 'facebook') {
      const { data: claimInsert, error: claimErr } = await supabase
        .from('task_claims')
        .insert({
          task_id: taskId,
          user_id: profile.id,
          facebook_account_id: accountId,
          status: 'claimed'
        })
        .select('id')
        .single();

      if (claimErr) return { error: 'Failed to process claim: ' + claimErr.message };
      await syncTaskStatus(supabase, taskId);
      data = [{ success: true }];
      error = null;
    } else {
      const fallbackRes = await supabase.rpc('claim_task_secure', {
        p_task_id: taskId,
        p_user_id: profile.id,
        p_reddit_account_id: platform === 'reddit' ? accountId : null,
        p_youtube_account_id: platform === 'youtube' ? accountId : null,
        p_x_account_id: platform === 'x' ? accountId : null,
        p_quora_account_id: platform === 'quora' ? accountId : null,
        p_instagram_account_id: platform === 'instagram' ? accountId : null,
        p_linkedin_account_id: platform === 'linkedin' ? accountId : null
      });
      data = fallbackRes.data;
      error = fallbackRes.error;
    }
  }

  if (error) return { error: 'Failed to process claim: ' + error.message };
  
  // RPC returns table: [{ success: boolean, error_message: text }]
  const result = Array.isArray(data) ? data[0] : data;
  if (!result || !result.success) {
    return { error: result?.error_message || 'This task is no longer available.' };
  }

  revalidatePath('/worker/available-tasks');
  revalidatePath('/worker/youtube-tasks');
  revalidatePath('/worker/x-tasks');
  revalidatePath('/worker/quora-tasks');
  revalidatePath('/worker/instagram-tasks');
  revalidatePath('/worker/linkedin-tasks');
  revalidatePath('/worker/facebook-tasks');
  revalidatePath('/worker/my-tasks');
  revalidatePath('/worker/karma-farm');
  revalidatePath('/admin/tasks');
  revalidatePath('/admin/youtube-tasks');
  revalidatePath('/admin/x-tasks');
  revalidatePath('/admin/quora-tasks');
  revalidatePath('/admin/instagram-tasks');
  revalidatePath('/admin/linkedin-tasks');
  revalidatePath('/admin/facebook-tasks');
  return { success: true };
}



// WORKER: SUBMIT TASK WORK (Enforcing 30-min window)
export async function submitTaskWork(formData: FormData) {
  const supabase = await createClient()
  const profile = await getCurrentUserProfileSlim()
  if (!profile) return { error: 'Unauthorized' }

  const claimId = formData.get('claim_id') as string
  const reddit_url = (formData.get('reddit_url') as string | null)?.trim() || ''
  const screenshot_url = (formData.get('screenshot_url') as string | null)?.trim() || null

  // Fetch claim details with task type
  const { data: claim, error: fetchError } = await supabase
    .from('task_claims')
    .select('claimed_at, status, task_id, tasks(task_type, post_link, platform)')
    .eq('id', claimId)
    .single();

  if (fetchError || !claim) return { error: 'Claim details not found.' };
  if (claim.status === 'expired') return { error: 'This task claim has already expired.' };
  if (claim.status === 'rejected') return { error: 'This task claim has been rejected and cannot be resubmitted.' };
  if (claim.status === 'approved') return { error: 'This task claim has already been approved.' };
  if (claim.status === 'submitted') return { error: 'This task claim has already been submitted and is awaiting review.' };
  if (claim.status !== 'claimed') return { error: 'This task claim cannot be submitted in its current state.' };

  const platform = (claim.tasks as any)?.platform || 'reddit';
  const isUpvote = ['upvote', 'like', 'subscribe', 'repost', 'bookmark', 'follow', 'save', 'reel_view', 'story_view', 'share', 'join_group'].includes((claim.tasks as any)?.task_type);

  if (isUpvote) {
    if (!screenshot_url && !reddit_url) {
      return { error: 'Please provide a screenshot proof or URL of your action.' };
    }
  } else {
    if (!reddit_url && !screenshot_url) {
      return { error: platform === 'facebook' ? 'Facebook URL or screenshot proof is required.' : platform === 'instagram' ? 'Instagram URL or screenshot proof is required.' : platform === 'linkedin' ? 'LinkedIn URL or screenshot proof is required.' : platform === 'x' ? 'X (Twitter) URL or screenshot proof is required.' : platform === 'youtube' ? 'YouTube Link is required.' : 'Reddit URL is required.' };
    }
  }

  const finalUrl = reddit_url || (claim.tasks as any)?.post_link || screenshot_url || (platform === 'facebook' ? 'https://facebook.com' : platform === 'instagram' ? 'https://instagram.com' : platform === 'linkedin' ? 'https://linkedin.com' : platform === 'x' ? 'https://x.com' : platform === 'youtube' ? 'https://youtube.com' : 'https://reddit.com');

  const claimedTime = new Date(claim.claimed_at).getTime();
  const currentTime = new Date().getTime();
  const timeElapsedMs = currentTime - claimedTime;
  const maxTimeMs = 60 * 60 * 1000; // 1 hour in milliseconds

  if (timeElapsedMs > maxTimeMs) {
    // 1. Mark claim as expired
    await supabase
      .from('task_claims')
      .update({ status: 'expired' })
      .eq('id', claimId);

    // 2. Put task into admin lookup so admin decides if it reflects to users again
    try {
      await supabase
        .from('tasks')
        .update({
          admin_lookup_status: 'pending',
          status: 'claimed'
        })
        .eq('id', claim.task_id);
    } catch {
      await supabase
        .from('tasks')
        .update({ status: 'claimed' })
        .eq('id', claim.task_id);
    }

    revalidatePath('/admin/expired-tasks');
    revalidatePath('/admin/tasks');
    revalidatePath('/admin/youtube-tasks');
    revalidatePath('/admin/x-tasks');
    revalidatePath('/admin/quora-tasks');
    revalidatePath('/admin/instagram-tasks');
    revalidatePath('/admin/linkedin-tasks');
    revalidatePath('/admin/facebook-tasks');
    revalidatePath('/worker/available-tasks');
    revalidatePath('/worker/youtube-tasks');
    revalidatePath('/worker/x-tasks');
    revalidatePath('/worker/quora-tasks');
    revalidatePath('/worker/instagram-tasks');
    revalidatePath('/worker/linkedin-tasks');
    revalidatePath('/worker/facebook-tasks');
    revalidatePath('/worker/my-tasks');
    revalidatePath('/worker/karma-farm');
    return { error: 'Task claim has expired (1 hour limit exceeded). It has been sent to admin lookup.' };
  }

  // 2. Update claim status to 'submitted' only if it is still 'claimed'
  const { data: updatedClaim, error: updateError } = await supabase
    .from('task_claims')
    .update({
      status: 'submitted',
      reddit_url: finalUrl,
      screenshot_url: screenshot_url || null,
      submitted_at: new Date().toISOString()
    })
    .eq('id', claimId)
    .eq('status', 'claimed')
    .select('id')
    .maybeSingle();

  if (updateError) return { error: updateError.message };
  if (!updatedClaim) return { error: 'This task claim has already been processed and cannot be overwritten.' };

  await syncTaskStatus(supabase, claim.task_id);

  revalidatePath('/worker/available-tasks');
  revalidatePath('/worker/youtube-tasks');
  revalidatePath('/worker/x-tasks');
  revalidatePath('/worker/quora-tasks');
  revalidatePath('/worker/instagram-tasks');
  revalidatePath('/worker/linkedin-tasks');
  revalidatePath('/worker/facebook-tasks');
  revalidatePath('/worker/my-tasks');
  revalidatePath('/worker/karma-farm');
  return { success: true };
}



// ADMIN: REVIEW SUBMISSION (Approve/Reject)
export async function reviewSubmission(formData: FormData) {
  const supabase = await createClient()
  const profile = await getCurrentUserProfileSlim()
  if (profile?.role !== 'admin') return { error: 'Unauthorized' }

  const claimId = formData.get('claim_id') as string
  const action = formData.get('action') as 'approved' | 'rejected'
  const admin_notes = formData.get('admin_notes') as string | null
  const bonus_amount_str = formData.get('bonus_amount') as string | null
  const bonus_amount = bonus_amount_str ? parseFloat(bonus_amount_str) : 0.00

  const reopen_task_param = formData.get('reopen_task') as string | null
  const reopen_task = reopen_task_param !== 'no'

  // Fetch the task_id and user_id for this claim
  const { data: claim } = await supabase
    .from('task_claims')
    .select('task_id, user_id')
    .eq('id', claimId)
    .single();

  const { error } = await supabase
    .from('task_claims')
    .update({
      status: action,
      admin_notes,
      bonus_amount: action === 'approved' ? bonus_amount : 0.00,
      reviewed_at: new Date().toISOString()
    })
    .eq('id', claimId);

  if (error) return { error: error.message };

  // Perform task state transitioning based on admin decision
  if (claim) {
    if (action === 'rejected' && !reopen_task) {
      // Admin chose NOT to make task available on user dashboards again.
      // Fetch currently approved claims count and permanently close task
      const { data: approvedClaims } = await supabase
        .from('task_claims')
        .select('id')
        .eq('task_id', claim.task_id)
        .eq('status', 'approved');

      const approvedCount = approvedClaims?.length || 0;

      await supabase
        .from('tasks')
        .update({
          status: 'completed',
          max_claims: approvedCount
        })
        .eq('id', claim.task_id);
    } else {
      // Re-sync task status (reverts to 'available' if remaining slots exist)
      await syncTaskStatus(supabase, claim.task_id);
    }

    // REFERRAL TRACKING: If the task was approved, check if the user was referred
    if (action === 'approved' && claim.user_id) {
      try {
        // Check if this user has a referrer
        const { data: submittingUser } = await supabase
          .from('users')
          .select('referred_by')
          .eq('id', claim.user_id)
          .single();

        if (submittingUser?.referred_by) {
          // Find the referral tracking row
          const { data: referral } = await supabase
            .from('referrals')
            .select('id, successful_tasks_count, reward_paid')
            .eq('referrer_id', submittingUser.referred_by)
            .eq('referred_user_id', claim.user_id)
            .single();

          if (referral && !referral.reward_paid) {
            const newCount = (referral.successful_tasks_count || 0) + 1;

            if (newCount >= 5) {
              // Award $2 to the referrer and mark reward as paid
              await supabase
                .from('referrals')
                .update({
                  successful_tasks_count: newCount,
                  reward_paid: true,
                  reward_paid_at: new Date().toISOString(),
                })
                .eq('id', referral.id);

              // Add $2 to the referrer's referral balance
              const { data: referrer } = await supabase
                .from('users')
                .select('referral_balance')
                .eq('id', submittingUser.referred_by)
                .single();

              const currentBalance = Number(referrer?.referral_balance) || 0;
              await supabase
                .from('users')
                .update({ referral_balance: currentBalance + 2.0 })
                .eq('id', submittingUser.referred_by);
            } else {
              // Just increment the counter
              await supabase
                .from('referrals')
                .update({ successful_tasks_count: newCount })
                .eq('id', referral.id);
            }
          }
        }
      } catch (e) {
        // Referral tracking is non-critical; don't block the review
        console.error('Referral tracking error:', e);
      }
    }
  }

  revalidatePath('/admin/submissions');
  revalidatePath('/admin/youtube-submissions');
  revalidatePath('/admin/x-submissions');
  revalidatePath('/admin/quora-submissions');
  revalidatePath('/admin/instagram-submissions');
  revalidatePath('/admin/linkedin-submissions');
  revalidatePath('/admin/facebook-submissions');
  revalidatePath('/admin/tasks');
  revalidatePath('/admin/youtube-tasks');
  revalidatePath('/admin/x-tasks');
  revalidatePath('/admin/quora-tasks');
  revalidatePath('/admin/instagram-tasks');
  revalidatePath('/admin/linkedin-tasks');
  revalidatePath('/admin/facebook-tasks');
  revalidatePath('/worker/available-tasks');
  revalidatePath('/worker/youtube-tasks');
  revalidatePath('/worker/x-tasks');
  revalidatePath('/worker/quora-tasks');
  revalidatePath('/worker/instagram-tasks');
  revalidatePath('/worker/linkedin-tasks');
  revalidatePath('/worker/facebook-tasks');
  revalidatePath('/worker/my-tasks');
  revalidatePath('/worker/karma-farm');
  return { success: true };
}

// ADMIN: FETCH SUBMISSIONS (Ultra-fast parallel fetch with exact status counts)
export async function getAllSubmissions(platform?: 'reddit' | 'youtube' | 'x' | 'quora' | 'instagram' | 'linkedin' | 'facebook') {
  const supabase = await createClient();
  
  // Verify Admin (slim — only needs role)
  const profile = await getCurrentUserProfileSlim();
  if (profile?.role !== 'admin') return { error: 'Unauthorized' };

  const selectFields = '*, tasks!inner(*, subreddits(name)), users:user_id(email, full_name), reddit_accounts:reddit_account_id(reddit_profile_link), youtube_accounts:youtube_account_id(channel_name, email_id), x_accounts:x_account_id(username, profile_url), quora_accounts:quora_account_id(username, profile_url), instagram_accounts:instagram_account_id(username, profile_url), linkedin_accounts:linkedin_account_id(username, profile_url), facebook_accounts:facebook_account_id(username, profile_url)';

  // Build parallel queries for submitted, rejected, and recent approved + accurate counts
  // Kept tight limits on payload size to prevent massive egress spikes while keeping exact counts
  let submittedQuery = supabase
    .from('task_claims')
    .select(selectFields, { count: 'exact' })
    .eq('status', 'submitted')
    .order('submitted_at', { ascending: false, nullsFirst: false })
    .limit(250);

  let rejectedQuery = supabase
    .from('task_claims')
    .select(selectFields, { count: 'exact' })
    .eq('status', 'rejected')
    .order('submitted_at', { ascending: false, nullsFirst: false })
    .limit(60);

  let approvedQuery = supabase
    .from('task_claims')
    .select(selectFields, { count: 'exact' })
    .eq('status', 'approved')
    .order('submitted_at', { ascending: false, nullsFirst: false })
    .limit(60);

  if (platform) {
    submittedQuery = submittedQuery.eq('tasks.platform', platform);
    rejectedQuery = rejectedQuery.eq('tasks.platform', platform);
    approvedQuery = approvedQuery.eq('tasks.platform', platform);
  }

  // Execute all 3 targeted queries in parallel in ONE roundtrip
  let [
    { data: submittedData, count: submittedCount, error: err1 },
    { data: rejectedData, count: rejectedCount, error: err2 },
    { data: approvedData, count: approvedCount, error: err3 }
  ] = await Promise.all([submittedQuery, rejectedQuery, approvedQuery]);

  if (err1 && (err1.message?.includes('facebook_accounts') || err1.message?.includes('schema cache'))) {
    const fallbackFields = '*, tasks!inner(*, subreddits(name)), users:user_id(email, full_name), reddit_accounts:reddit_account_id(reddit_profile_link), youtube_accounts:youtube_account_id(channel_name, email_id), x_accounts:x_account_id(username, profile_url), quora_accounts:quora_account_id(username, profile_url), instagram_accounts:instagram_account_id(username, profile_url), linkedin_accounts:linkedin_account_id(username, profile_url)';
    let fbSubQuery = supabase.from('task_claims').select(fallbackFields, { count: 'exact' }).eq('status', 'submitted').limit(250);
    let fbRejQuery = supabase.from('task_claims').select(fallbackFields, { count: 'exact' }).eq('status', 'rejected').limit(60);
    let fbAppQuery = supabase.from('task_claims').select(fallbackFields, { count: 'exact' }).eq('status', 'approved').limit(60);
    if (platform) {
      fbSubQuery = fbSubQuery.eq('tasks.platform', platform);
      fbRejQuery = fbRejQuery.eq('tasks.platform', platform);
      fbAppQuery = fbAppQuery.eq('tasks.platform', platform);
    }
    const [r1, r2, r3] = await Promise.all([fbSubQuery, fbRejQuery, fbAppQuery]);
    submittedData = r1.data;
    submittedCount = r1.count;
    rejectedData = r2.data;
    rejectedCount = r2.count;
    approvedData = r3.data;
    approvedCount = r3.count;
    err1 = r1.error;
    err2 = r2.error;
    err3 = r3.error;
  }

  if (err1 && err2 && err3) {
    return { error: err1.message || err2?.message || err3?.message };
  }

  const submissions = [
    ...(submittedData || []),
    ...(rejectedData || []),
    ...(approvedData || [])
  ];

  const totalCounts = {
    submitted: submittedCount ?? (submittedData || []).length,
    rejected: rejectedCount ?? (rejectedData || []).length,
    approved: approvedCount ?? (approvedData || []).length,
    all: (submittedCount ?? (submittedData || []).length) + (rejectedCount ?? (rejectedData || []).length) + (approvedCount ?? (approvedData || []).length)
  };

  return { submissions, totalCounts };
}

// WORKER: FETCH AVAILABLE KARMA TASKS
export async function getAvailableKarmaTasks() {
  const supabase = await createClient()
  const profile = await getCurrentUserProfileSlim()
  
  if (!profile || !profile.active_reddit_account_id) return { tasks: [], postNextAvailableAt: null, commentNextAvailableAt: null, crosspostNextAvailableAt: null, upvoteNextAvailableAt: null }
  
  const activeAccount = profile.reddit_accounts?.find((a: any) => a.id === profile.active_reddit_account_id)
  if (!activeAccount || activeAccount.status !== 'verified') return { tasks: [], postNextAvailableAt: null, commentNextAvailableAt: null, crosspostNextAvailableAt: null, upvoteNextAvailableAt: null }

  releaseExpiredClaims(supabase).catch(() => {});
  releaseScheduledTasks(supabase).catch(() => {});

  let { data, error } = await supabase.rpc('get_available_tasks_secure', {
    p_user_id: profile.id,
    p_reddit_account_id: activeAccount.id,
    p_youtube_account_id: null,
    p_x_account_id: null,
    p_quora_account_id: null,
    p_instagram_account_id: null,
    p_linkedin_account_id: null
  });

  if (error && (error.message.includes('paused') || error.message.includes('task_status') || error.code === 'PGRST202')) {
    const { data: directTasks, error: directErr } = await supabase
      .from('tasks')
      .select('id, created_at, title, task_category, task_type, content_mode, subreddit_id, post_link, instructions, content_body, flair, image_url, payment_amount, max_claims, due_date, scheduled_for, status, task_seq_id, platform, admin_lookup_status, subreddits:subreddit_id(name), task_claims(id, status, reddit_account_id)')
      .eq('status', 'available')
      .eq('task_category', 'karma_farm');
    if (!directErr && directTasks) {
      data = directTasks.filter((t: any) => t.admin_lookup_status !== 'pending' && t.admin_lookup_status !== 'hidden').map((t: any) => {
        const activeCount = t.task_claims?.filter((c: any) => ['claimed', 'submitted', 'approved'].includes(c.status)).length || 0;
        return {
          ...t,
          subreddit_name: t.subreddits?.name || null,
          active_claims_count: activeCount,
          slots_remaining: Math.max(0, t.max_claims - activeCount)
        };
      });
      error = null;
    }
  }

  if (error) return { error: error.message }

  const availableTasks = (data || [])
    .filter((t: any) => t.task_category === 'karma_farm')
    .map((t: any) => ({
      ...t,
      subreddits: t.subreddit_name ? { name: t.subreddit_name } : null
    }));

  // Fetch all recent claims for this account in the last 24 hours to safely calculate cooldowns
  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const { data: recentClaims } = await supabase
    .from('task_claims')
    .select('claimed_at, status, tasks(task_type, task_category, platform)')
    .eq('reddit_account_id', activeAccount.id)
    .in('status', ['approved', 'submitted'])
    .gte('claimed_at', twentyFourHoursAgo.toISOString())
    .order('claimed_at', { ascending: false });

  const karmaClaims = (recentClaims || []).filter((c: any) => 
    c.tasks?.platform === 'reddit' && 
    c.tasks?.task_category === 'karma_farm'
  );

  // Karma Post: 1 per 20 hours
  const twentyHoursMs = 20 * 60 * 60 * 1000;
  const lastPostClaim = karmaClaims.find((c: any) => c.tasks?.task_type === 'post');
  let postNextAvailableAt: string | null = null;
  if (lastPostClaim) {
    const claimTime = new Date(lastPostClaim.claimed_at).getTime();
    if (Date.now() - claimTime < twentyHoursMs) {
      postNextAvailableAt = new Date(claimTime + twentyHoursMs).toISOString();
    }
  }

  // Karma Comment: 2 per 1 hour
  const oneHourMs = 60 * 60 * 1000;
  const recentCommentClaims = karmaClaims
    .filter((c: any) => c.tasks?.task_type === 'comment' && (Date.now() - new Date(c.claimed_at).getTime() < oneHourMs));

  let commentNextAvailableAt: string | null = null;
  if (recentCommentClaims.length >= 2) {
    const oldestClaimTime = new Date(recentCommentClaims[1].claimed_at).getTime();
    commentNextAvailableAt = new Date(oldestClaimTime + oneHourMs).toISOString();
  }

  return { tasks: availableTasks, postNextAvailableAt, commentNextAvailableAt, crosspostNextAvailableAt: null, upvoteNextAvailableAt: null }
}

// WORKER: FETCH MY CLAIMED KARMA TASKS
export async function getMyKarmaTasks() {
  const supabase = await createClient()
  const profile = await getCurrentUserProfileSlim()
  
  if (!profile || !profile.active_reddit_account_id) return { claims: [] }
  
  const activeAccount = profile.reddit_accounts?.find((a: any) => a.id === profile.active_reddit_account_id)
  if (!activeAccount || activeAccount.status !== 'verified') return { claims: [] }

  releaseExpiredClaims(supabase).catch(() => {});

  const { data, error } = await supabase
    .from('task_claims')
    .select(`
      *,
      tasks (
        *,
        subreddits (
          name
        )
      )
    `)
    .eq('reddit_account_id', activeAccount.id)
    .order('claimed_at', { ascending: false });

  if (error) return { error: error.message }
  const claims = (data || []).filter((c: any) => (c.tasks as any)?.task_category === 'karma_farm');
  return { claims }
}

// ADMIN: FETCH EXPIRED TASKS FOR ADMIN LOOKUP
export async function getExpiredTasksForLookup(platform: 'reddit' | 'youtube' | 'x' | 'quora' | 'instagram' | 'linkedin' | 'facebook' | 'all' = 'all') {
  const supabase = await createClient();
  const profile = await getCurrentUserProfileSlim();
  if (profile?.role !== 'admin') return { error: 'Unauthorized' };

  // Trigger lazy expiration check in background
  releaseExpiredClaims(supabase).catch(() => {});

  // Fetch all claims with status = 'expired'
  const selectQueryWithFb = `
    id,
    task_id,
    user_id,
    status,
    claimed_at,
    submitted_at,
    reddit_url,
    screenshot_url,
    users:user_id (id, email, full_name),
    reddit_accounts:reddit_account_id (id, reddit_profile_link),
    youtube_accounts:youtube_account_id (id, channel_name, email_id),
    x_accounts:x_account_id (id, username, profile_url),
    quora_accounts:quora_account_id (id, username, profile_url),
    instagram_accounts:instagram_account_id (id, username, profile_url),
    linkedin_accounts:linkedin_account_id (id, username, profile_url),
    facebook_accounts:facebook_account_id (id, username, profile_url),
    tasks:task_id (
      id,
      title,
      platform,
      task_type,
      task_category,
      content_mode,
      post_link,
      instructions,
      content_body,
      payment_amount,
      max_claims,
      status,
      created_at,
      due_date,
      task_seq_id,
      subreddits (name)
    )
  `;

  let expiredClaims: any = null;
  let claimsError: any = null;

  const initialRes = await supabase
    .from('task_claims')
    .select(selectQueryWithFb)
    .eq('status', 'expired')
    .order('claimed_at', { ascending: false });

  expiredClaims = initialRes.data;
  claimsError = initialRes.error;

  if (claimsError && (claimsError.message?.includes('facebook_accounts') || claimsError.message?.includes('schema cache'))) {
    const fallbackQuery = `
      id,
      task_id,
      user_id,
      status,
      claimed_at,
      submitted_at,
      reddit_url,
      screenshot_url,
      users:user_id (id, email, full_name),
      reddit_accounts:reddit_account_id (id, reddit_profile_link),
      youtube_accounts:youtube_account_id (id, channel_name, email_id),
      x_accounts:x_account_id (id, username, profile_url),
      quora_accounts:quora_account_id (id, username, profile_url),
      instagram_accounts:instagram_account_id (id, username, profile_url),
      linkedin_accounts:linkedin_account_id (id, username, profile_url),
      tasks:task_id (
        id,
        title,
        platform,
        task_type,
        task_category,
        content_mode,
        post_link,
        instructions,
        content_body,
        payment_amount,
        max_claims,
        status,
        created_at,
        due_date,
        task_seq_id,
        subreddits (name)
      )
    `;
    const res = await supabase
      .from('task_claims')
      .select(fallbackQuery)
      .eq('status', 'expired')
      .order('claimed_at', { ascending: false });
    expiredClaims = res.data;
    claimsError = res.error;
  }

  if (claimsError) return { error: claimsError.message };

  // Also query tasks directly to see if any have admin_lookup_status set
  const lookupStatusMap = new Map<string, { status: string; notes?: string; resolved_at?: string }>();
  try {
    const { data: tasksWithLookup } = await supabase
      .from('tasks')
      .select('id, admin_lookup_status, lookup_notes, lookup_resolved_at')
      .not('admin_lookup_status', 'is', null);

    if (tasksWithLookup) {
      tasksWithLookup.forEach((t: any) => {
        lookupStatusMap.set(t.id, {
          status: t.admin_lookup_status,
          notes: t.lookup_notes,
          resolved_at: t.lookup_resolved_at
        });
      });
    }
  } catch (e) {
    // Column might not exist yet before migration
  }

  // Group expired claims by task
  const taskMap = new Map<string, any>();

  for (const claim of (expiredClaims || [])) {
    const rawTask: any = claim.tasks;
    const task: any = Array.isArray(rawTask) ? rawTask[0] : rawTask;
    if (!task) continue;

    // Platform filtering
    if (platform && platform !== 'all') {
      const taskPlat = task.platform || 'reddit';
      if (taskPlat !== platform) continue;
    }

    if (!taskMap.has(task.id)) {
      const lookupInfo = lookupStatusMap.get(task.id);
      // Default to 'pending' unless explicitly reflected or hidden
      const adminLookupStatus = lookupInfo?.status || (task.status === 'completed' ? 'hidden' : task.status === 'available' ? 'reflected' : 'pending');

      taskMap.set(task.id, {
        ...task,
        admin_lookup_status: adminLookupStatus,
        lookup_notes: lookupInfo?.notes || null,
        lookup_resolved_at: lookupInfo?.resolved_at || null,
        expired_claims: []
      });
    }

    taskMap.get(task.id).expired_claims.push(claim);
  }

  // Also include any tasks with admin_lookup_status = 'pending' that might not have an active expired claim row
  try {
    let pendingTasksQuery = supabase
      .from('tasks')
      .select('*, subreddits(name)')
      .eq('admin_lookup_status', 'pending');

    if (platform && platform !== 'all') {
      if (platform === 'reddit') {
        pendingTasksQuery = pendingTasksQuery.or('platform.eq.reddit,platform.is.null');
      } else {
        pendingTasksQuery = pendingTasksQuery.eq('platform', platform);
      }
    }

    const { data: pendingTasks } = await pendingTasksQuery;
    if (pendingTasks) {
      for (const pt of pendingTasks) {
        if (!taskMap.has(pt.id)) {
          taskMap.set(pt.id, {
            ...pt,
            admin_lookup_status: 'pending',
            lookup_notes: pt.lookup_notes || null,
            lookup_resolved_at: pt.lookup_resolved_at || null,
            expired_claims: []
          });
        }
      }
    }
  } catch (e) {
    // Ignore if column doesn't exist
  }

  const tasksList = Array.from(taskMap.values());

  const counts = {
    total: tasksList.length,
    pending: tasksList.filter(t => t.admin_lookup_status === 'pending').length,
    reflected: tasksList.filter(t => t.admin_lookup_status === 'reflected').length,
    hidden: tasksList.filter(t => t.admin_lookup_status === 'hidden').length,
    totalExpiredClaims: expiredClaims?.length || 0
  };

  return { tasks: tasksList, counts };
}

// ADMIN: DECIDE ON EXPIRED TASK LOOKUP (Reflect to Users, Keep Hidden, or Delete)
export async function decideExpiredTaskLookup(
  taskId: string,
  action: 'reflect' | 'hide' | 'delete',
  notes?: string
) {
  const supabase = await createClient();
  const profile = await getCurrentUserProfileSlim();
  if (profile?.role !== 'admin') return { error: 'Unauthorized' };

  if (action === 'delete') {
    // 1. Delete associated task_claims first
    await supabase
      .from('task_claims')
      .delete()
      .eq('task_id', taskId);

    // 2. Delete the task
    const { error: delErr } = await supabase
      .from('tasks')
      .delete()
      .eq('id', taskId);

    if (delErr) return { error: delErr.message };

    revalidatePath('/admin/expired-tasks');
    revalidatePath('/admin/tasks');
    revalidatePath('/worker/available-tasks');
    return { success: true, deleted: true };
  }

  // 1. Try resolving via RPC if exists
  const { data: rpcData, error: rpcError } = await supabase.rpc('resolve_expired_task_lookup', {
    p_task_id: taskId,
    p_action: action,
    p_notes: notes || null,
    p_admin_user_id: profile.id
  });

  if (!rpcError && rpcData && rpcData.length > 0 && rpcData[0].success) {
    // RPC succeeded
  } else {
    // Fallback direct update
    if (action === 'reflect') {
      try {
        await supabase
          .from('tasks')
          .update({
            admin_lookup_status: 'reflected',
            lookup_notes: notes || null,
            lookup_resolved_at: new Date().toISOString(),
            status: 'available'
          })
          .eq('id', taskId);
      } catch {
        await supabase
          .from('tasks')
          .update({ status: 'available' })
          .eq('id', taskId);
      }
      await syncTaskStatus(supabase, taskId);
    } else {
      try {
        await supabase
          .from('tasks')
          .update({
            admin_lookup_status: 'hidden',
            lookup_notes: notes || null,
            lookup_resolved_at: new Date().toISOString(),
            status: 'completed'
          })
          .eq('id', taskId);
      } catch {
        await supabase
          .from('tasks')
          .update({ status: 'completed' })
          .eq('id', taskId);
      }
    }
  }

  revalidatePath('/admin/expired-tasks');
  revalidatePath('/admin/tasks');
  revalidatePath('/admin/youtube-tasks');
  revalidatePath('/admin/x-tasks');
  revalidatePath('/admin/quora-tasks');
  revalidatePath('/admin/instagram-tasks');
  revalidatePath('/admin/linkedin-tasks');
  revalidatePath('/admin/facebook-tasks');
  revalidatePath('/worker/available-tasks');
  revalidatePath('/worker/youtube-tasks');
  revalidatePath('/worker/x-tasks');
  revalidatePath('/worker/quora-tasks');
  revalidatePath('/worker/instagram-tasks');
  revalidatePath('/worker/linkedin-tasks');
  revalidatePath('/worker/facebook-tasks');
  revalidatePath('/worker/my-tasks');
  revalidatePath('/worker/karma-farm');

  return { success: true };
}

// ADMIN: BULK DECIDE ON EXPIRED TASKS (Bulk Reflect or Bulk Delete)
export async function bulkDecideExpiredTasks(
  taskIds: string[],
  action: 'reflect' | 'delete'
) {
  const supabase = await createClient();
  const profile = await getCurrentUserProfileSlim();
  if (profile?.role !== 'admin') return { error: 'Unauthorized' };
  if (!taskIds || taskIds.length === 0) return { success: true, count: 0 };

  if (action === 'delete') {
    // 1. Delete task_claims for all selected tasks
    const { error: claimsError } = await supabase
      .from('task_claims')
      .delete()
      .in('task_id', taskIds);

    if (claimsError) {
      console.error('Error bulk deleting task claims:', claimsError);
    }

    // 2. Delete the tasks themselves completely
    const { error: tasksError } = await supabase
      .from('tasks')
      .delete()
      .in('id', taskIds);

    if (tasksError) {
      return { error: tasksError.message };
    }
  } else if (action === 'reflect') {
    // Republish all selected tasks to available
    try {
      await supabase
        .from('tasks')
        .update({
          admin_lookup_status: 'reflected',
          lookup_resolved_at: new Date().toISOString(),
          status: 'available'
        })
        .in('id', taskIds);
    } catch {
      await supabase
        .from('tasks')
        .update({ status: 'available' })
        .in('id', taskIds);
    }

    // Sync task statuses
    for (const tid of taskIds) {
      await syncTaskStatus(supabase, tid).catch(() => {});
    }
  }

  revalidatePath('/admin/expired-tasks');
  revalidatePath('/admin/tasks');
  revalidatePath('/admin/youtube-tasks');
  revalidatePath('/admin/x-tasks');
  revalidatePath('/admin/quora-tasks');
  revalidatePath('/admin/instagram-tasks');
  revalidatePath('/admin/linkedin-tasks');
  revalidatePath('/admin/facebook-tasks');
  revalidatePath('/worker/available-tasks');
  revalidatePath('/worker/youtube-tasks');
  revalidatePath('/worker/x-tasks');
  revalidatePath('/worker/quora-tasks');
  revalidatePath('/worker/instagram-tasks');
  revalidatePath('/worker/linkedin-tasks');
  revalidatePath('/worker/facebook-tasks');
  revalidatePath('/worker/my-tasks');
  revalidatePath('/worker/karma-farm');

  return { success: true, count: taskIds.length };
}

