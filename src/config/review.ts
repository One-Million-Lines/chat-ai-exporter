export const FEEDBACK_API_URL = 'https://api.onemillionlines.com/api/extension-feedback';

/** In-product review prompt configuration (local usage-gated star rating). */
export const REVIEW = {
  extensionId: 'saveaichat',
  chromeStoreReviewUrl:
    'https://chromewebstore.google.com/detail/oefpbcjdfdhkjgdcaopdpfphcpehdkhg/reviews',
  promptAfterUses: 3,
  feedbackEndpoint: FEEDBACK_API_URL,
} as const;

