import { REVIEW } from '../config/review';
import { storageGet, storageSet } from '../core/storage';

const USAGE_KEY = 'review:usageCount';
const STATE_KEY = 'review:state';

export type ReviewState = 'pending' | 'dismissed' | 'done';

export async function recordReviewUsage(): Promise<number> {
  const current = (await storageGet<number>(USAGE_KEY)) ?? 0;
  const next = current + 1;
  await storageSet(USAGE_KEY, next);
  return next;
}

export async function shouldPromptForReview(): Promise<boolean> {
  if ((await getReviewState()) !== 'pending') return false;
  const uses = (await storageGet<number>(USAGE_KEY)) ?? 0;
  return uses >= REVIEW.promptAfterUses;
}

export async function dismissReviewPrompt(): Promise<void> {
  await setReviewState('dismissed');
}

export async function completeReviewPrompt(): Promise<void> {
  await setReviewState('done');
}

export async function submitReviewFeedback(
  stars: number,
  description: string,
  version: string,
): Promise<void> {
  await fetch(REVIEW.feedbackEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      extension: REVIEW.extensionId,
      version,
      type: 'review',
      stars,
      description,
      honeypot: '',
      timestamp: new Date().toISOString(),
    }),
  });
}

async function getReviewState(): Promise<ReviewState> {
  return (await storageGet<ReviewState>(STATE_KEY)) ?? 'pending';
}

async function setReviewState(state: ReviewState): Promise<void> {
  await storageSet(STATE_KEY, state);
}

