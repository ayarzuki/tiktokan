import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { loadData, updateData, RENDERS_DIR, uid } from './store.js';

// In-memory PKCE state map for OAuth 2.0 flow
const pendingOauthStates = new Map();

function base64Url(buf) {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function startTikTokOAuth() {
  const data = loadData();
  const { tiktokClientKey, tiktokRedirectUri } = data.settings;
  if (!tiktokClientKey) {
    throw new Error('Add your TikTok Developer Client Key & Client Secret in Settings first, or add a Simulated Account for local testing.');
  }

  const state = crypto.randomBytes(16).toString('hex');
  const codeVerifier = base64Url(crypto.randomBytes(32));
  const codeChallenge = base64Url(crypto.createHash('sha256').update(codeVerifier).digest());

  pendingOauthStates.set(state, {
    codeVerifier,
    createdAt: Date.now(),
  });

  const redirectUri = tiktokRedirectUri || 'http://127.0.0.1:41741/api/tiktok/oauth/callback';
  const params = new URLSearchParams({
    client_key: tiktokClientKey,
    response_type: 'code',
    scope: 'user.info.basic,video.publish,video.upload',
    redirect_uri: redirectUri,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  });

  return {
    authUrl: `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}`,
    state,
  };
}

export async function completeTikTokOAuth({ code, state }) {
  const entry = pendingOauthStates.get(state);
  if (!entry) {
    throw new Error('Invalid or expired OAuth state. Please start connecting again.');
  }
  pendingOauthStates.delete(state);

  const data = loadData();
  const { tiktokClientKey, tiktokClientSecret, tiktokRedirectUri } = data.settings;
  const redirectUri = tiktokRedirectUri || 'http://127.0.0.1:41741/api/tiktok/oauth/callback';

  const tokenRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_key: tiktokClientKey,
      client_secret: tiktokClientSecret,
      code,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
      code_verifier: entry.codeVerifier,
    }),
  });

  const tokenJson = await tokenRes.json();
  if (!tokenRes.ok || tokenJson.error) {
    throw new Error(tokenJson.error_description || tokenJson.error || 'TikTok token exchange failed');
  }

  const accessToken = tokenJson.access_token;
  const refreshToken = tokenJson.refresh_token || '';
  const openId = tokenJson.open_id || '';

  // Fetch basic user profile
  let displayName = 'TikTok Account';
  let avatarUrl = '';
  try {
    const userRes = await fetch('https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,avatar_url', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (userRes.ok) {
      const userJson = await userRes.json();
      displayName = userJson.data?.user?.display_name || displayName;
      avatarUrl = userJson.data?.user?.avatar_url || '';
    }
  } catch {}

  const handle = `@${displayName.toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 20) || 'creator'}`;
  const account = updateData((d) => {
    const existing = d.accounts.find((a) => a.openId && a.openId === openId);
    if (existing) {
      existing.accessToken = accessToken;
      existing.refreshToken = refreshToken;
      existing.displayName = displayName;
      existing.avatarUrl = avatarUrl || existing.avatarUrl;
      existing.mode = 'oauth';
      return existing;
    }
    const created = {
      id: uid('acc'),
      handle,
      displayName,
      productId: d.products[0]?.id || '',
      mode: 'oauth',
      avatarUrl,
      dailyLimit: 5,
      postsToday: 0,
      connectedAt: new Date().toISOString(),
      accessToken,
      refreshToken,
      openId,
    };
    d.accounts.push(created);
    return created;
  });

  return account;
}

function appendLog(postId, level, message) {
  updateData((d) => {
    const p = d.scheduledPosts.find((x) => x.id === postId);
    if (!p) return;
    if (!Array.isArray(p.logs)) p.logs = [];
    p.logs.push({ time: new Date().toISOString(), level, message });
  });
}

function getRenderedFilesForSlideshow(slideshowId) {
  const dir = path.join(RENDERS_DIR, slideshowId);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
    .sort();
}

export async function publishScheduledPost(postId, { basePublicUrl = '' } = {}) {
  const data = loadData();
  const post = data.scheduledPosts.find((p) => p.id === postId);
  if (!post) throw new Error('Post not found');

  const account = data.accounts.find((a) => a.id === post.accountId);
  if (!account) throw new Error('Connected TikTok account not found');

  const slideshow = data.slideshows.find((s) => s.id === post.slideshowId);
  if (!slideshow) throw new Error('Slideshow not found');

  // Quota check (5/day default, auto-fallback direct -> inbox draft like slideshow.sh)
  let effectiveDestination = post.destination || 'inbox';
  if ((account.postsToday || 0) >= (account.dailyLimit || 5)) {
    if (effectiveDestination === 'direct') {
      effectiveDestination = 'inbox';
      appendLog(
        postId,
        'warn',
        `Daily direct post limit (${account.dailyLimit}/day) reached for ${account.handle}. Falling back to TikTok Inbox Drafts.`
      );
    } else {
      appendLog(
        postId,
        'error',
        `Daily posting quota (${account.dailyLimit}/day) reached for ${account.handle}. Try again tomorrow or adjust account quota.`
      );
      updateData((d) => {
        const p = d.scheduledPosts.find((x) => x.id === postId);
        if (p) p.status = 'failed';
      });
      return loadData().scheduledPosts.find((p) => p.id === postId);
    }
  }

  updateData((d) => {
    const p = d.scheduledPosts.find((x) => x.id === postId);
    if (p) p.status = 'publishing';
  });

  const renderedFiles = getRenderedFilesForSlideshow(slideshow.id);
  const slideCount = Math.max(renderedFiles.length, slideshow.slides?.length || 0);

  appendLog(
    postId,
    'info',
    `Prepared ${slideCount} slide(s) ${renderedFiles.length ? `(${renderedFiles.length} high-res JPEGs in workspace-data/renders/${slideshow.id})` : '(using live slide assets)'}.`
  );

  // REAL TIKTOK CONTENT POSTING API v2 PATH
  if (account.mode === 'oauth' && account.accessToken) {
    try {
      const photoUrls =
        renderedFiles.length > 0 && basePublicUrl
          ? renderedFiles.map((f) => `${basePublicUrl.replace(/\/$/, '')}/workspace-files/renders/${slideshow.id}/${f}`)
          : slideshow.slides.map((s) => s.imageUrl).filter((u) => /^https?:\/\//i.test(u));

      if (photoUrls.length === 0) {
        throw new Error('TikTok Content Posting API requires publicly accessible HTTPS photo URLs (verified domain in TikTok Developer Portal).');
      }

      const payload = {
        post_info: {
          title: (post.title || slideshow.title || '').slice(0, 90),
          description: (post.caption || slideshow.caption || '').slice(0, 4000),
          privacy_level: post.privacy || 'PUBLIC_TO_EVERYONE',
          disable_comment: false,
          auto_add_music: true,
        },
        source_info: {
          source: 'PULL_FROM_URL',
          photo_cover_index: 0,
          photo_images: photoUrls,
        },
        post_mode: effectiveDestination === 'direct' ? 'DIRECT_POST' : 'MEDIA_UPLOAD',
        media_type: 'PHOTO',
      };

      appendLog(postId, 'info', `Uploading ${photoUrls.length} slides to TikTok Content Posting API (${payload.post_mode})...`);

      const res = await fetch('https://open.tiktokapis.com/v2/post/publish/content/init/', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${account.accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || (json.error && json.error.code && json.error.code !== 'ok')) {
        const msg = json.error?.message || json.message || `TikTok API HTTP ${res.status}`;
        appendLog(postId, 'error', `TikTok refused post: ${msg} (code: ${json.error?.code || res.status})`);
        updateData((d) => {
          const p = d.scheduledPosts.find((x) => x.id === postId);
          if (p) p.status = 'failed';
        });
        return loadData().scheduledPosts.find((p) => p.id === postId);
      }

      const publishId = json.data?.publish_id || '';
      const finalStatus = effectiveDestination === 'direct' ? 'posted' : 'sent_to_drafts';
      appendLog(postId, 'info', `Sent to TikTok (publish_id: ${publishId || 'accepted'}).`);
      appendLog(
        postId,
        'success',
        effectiveDestination === 'direct'
          ? `Live on ${account.handle}!`
          : `Sent to ${account.handle}'s TikTok Inbox — open the TikTok app to pick trending audio & post.`
      );

      updateData((d) => {
        const p = d.scheduledPosts.find((x) => x.id === postId);
        if (p) {
          p.status = finalStatus;
          p.publishId = publishId;
          p.publishedAt = new Date().toISOString();
        }
        const a = d.accounts.find((x) => x.id === account.id);
        if (a) a.postsToday = (a.postsToday || 0) + 1;
        const ss = d.slideshows.find((x) => x.id === slideshow.id);
        if (ss) ss.status = finalStatus;
      });

      return loadData().scheduledPosts.find((p) => p.id === postId);
    } catch (err) {
      appendLog(postId, 'error', `TikTok API error: ${err.message}`);
      updateData((d) => {
        const p = d.scheduledPosts.find((x) => x.id === postId);
        if (p) p.status = 'failed';
      });
      return loadData().scheduledPosts.find((p) => p.id === postId);
    }
  }

  // LOCAL SIMULATION MODE (Realistic end-to-end pipeline until TikTok Developer OAuth credentials are configured)
  const simPublishId = `sim_photo_${crypto.randomBytes(5).toString('hex')}`;
  appendLog(postId, 'info', `[Local Simulation] Uploading ${slideCount} slides to /v2/post/publish/content/init/ (mode: ${effectiveDestination === 'direct' ? 'DIRECT_POST' : 'MEDIA_UPLOAD'})...`);
  await new Promise((r) => setTimeout(r, 350));
  appendLog(postId, 'info', `[Local Simulation] Sent to TikTok · publish_id=${simPublishId} · audience=${post.privacy || 'PUBLIC_TO_EVERYONE'}`);
  await new Promise((r) => setTimeout(r, 350));
  appendLog(postId, 'info', '[Local Simulation] TikTok is processing photo carousel...');
  await new Promise((r) => setTimeout(r, 300));

  const finalStatus = effectiveDestination === 'direct' ? 'posted' : 'sent_to_drafts';
  appendLog(
    postId,
    'success',
    effectiveDestination === 'direct'
      ? `[Simulated] Live on ${account.handle}! (Add TikTok Client Key/Secret in Settings for live publishing.)`
      : `[Simulated] Delivered to ${account.handle}'s TikTok Inbox Drafts. (Add TikTok Client Key/Secret in Settings for live publishing.)`
  );

  updateData((d) => {
    const p = d.scheduledPosts.find((x) => x.id === postId);
    if (p) {
      p.status = finalStatus;
      p.publishId = simPublishId;
      p.publishedAt = new Date().toISOString();
    }
    const a = d.accounts.find((x) => x.id === account.id);
    if (a) a.postsToday = (a.postsToday || 0) + 1;
    const ss = d.slideshows.find((x) => x.id === slideshow.id);
    if (ss) ss.status = finalStatus;
  });

  return loadData().scheduledPosts.find((p) => p.id === postId);
}

let schedulerInterval = null;

export function startSchedulerWorker() {
  if (schedulerInterval) return;
  schedulerInterval = setInterval(async () => {
    try {
      const data = loadData();
      const now = Date.now();
      const due = data.scheduledPosts.filter(
        (p) => p.status === 'scheduled' && p.scheduledFor && new Date(p.scheduledFor).getTime() <= now
      );
      for (const post of due) {
        console.log(`[Scheduler] Publishing due post ${post.id} (${post.title})...`);
        await publishScheduledPost(post.id);
      }
    } catch (err) {
      console.error('[Scheduler] Error checking due posts:', err);
    }
  }, 15000);
}
