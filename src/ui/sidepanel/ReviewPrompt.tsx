import { useEffect, useRef, useState } from 'preact/hooks';
import { REVIEW } from '../../config/review';
import { t } from '../../core/i18n';
import {
  completeReviewPrompt,
  dismissReviewPrompt,
  submitReviewFeedback,
} from '../../shared/review';

interface ReviewPromptProps {
  productName: string;
  version: string;
  onClose: () => void;
}

export function ReviewPrompt({ productName, version, onClose }: ReviewPromptProps) {
  const [chosen, setChosen] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [showComment, setShowComment] = useState(false);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [thanks, setThanks] = useState(false);
  const commentRef = useRef<HTMLTextAreaElement>(null);
  const activeStars = hovered || chosen;

  useEffect(() => {
    if (showComment) commentRef.current?.focus();
  }, [showComment]);

  const dismiss = () => {
    void dismissReviewPrompt();
    onClose();
  };

  const pickStars = (stars: number) => {
    setChosen(stars);
    if (stars >= 4) {
      void completeReviewPrompt();
      openStoreReviewPage();
      onClose();
      return;
    }
    setShowComment(true);
  };

  const submit = () => {
    setSubmitting(true);
    void submitReviewFeedback(chosen, comment.trim(), version)
      .catch(() => undefined)
      .finally(() => {
        void completeReviewPrompt();
        setShowComment(false);
        setThanks(true);
        setSubmitting(false);
        window.setTimeout(onClose, 2200);
      });
  };

  return (
    <div class="feedback-modal" role="presentation" onClick={(e) => { if (e.currentTarget === e.target) dismiss(); }}>
      <div class="feedback-card review-card" role="dialog" aria-label={t('reviewDialogLabel')}>
        <div class="row between">
          <div>
            <div class="brand-name">{t('reviewPromptQuestion', productName)}</div>
            <div class="muted small">{t('reviewPromptPrivacy')}</div>
          </div>
          <button type="button" class="ghost sm review-close" aria-label={t('reviewDismiss')} onClick={dismiss}>
            ×
          </button>
        </div>

        {thanks ? (
          <div class="note">{t('reviewThanks')}</div>
        ) : (
          <>
            <div class="review-stars" role="radiogroup" aria-label={t('reviewStarsLabel')}>
              {[1, 2, 3, 4, 5].map((stars) => (
                <button
                  key={stars}
                  type="button"
                  class={`review-star ${activeStars >= stars ? 'on' : ''}`}
                  aria-label={t('reviewStarLabel', String(stars))}
                  aria-checked={chosen === stars}
                  role="radio"
                  onMouseEnter={() => setHovered(stars)}
                  onMouseLeave={() => setHovered(0)}
                  onClick={() => pickStars(stars)}
                >
                  ★
                </button>
              ))}
            </div>

            {showComment && (
              <div class="review-comment">
                <div class="muted small">{t('reviewLowPrompt')}</div>
                <textarea
                  ref={commentRef}
                  class="feedback-textarea"
                  rows={3}
                  placeholder={t('reviewCommentPlaceholder')}
                  maxLength={2000}
                  value={comment}
                  onInput={(e) => setComment((e.target as HTMLTextAreaElement).value)}
                />
                <div class="row gap feedback-actions">
                  <button type="button" class="primary" onClick={submit} disabled={submitting}>
                    {submitting ? t('sending') : t('sendFeedback')}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function openStoreReviewPage(): void {
  try {
    if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
      chrome.tabs.create({ url: REVIEW.chromeStoreReviewUrl });
      return;
    }
  } catch {
    /* fall back to window.open */
  }
  window.open(REVIEW.chromeStoreReviewUrl, '_blank', 'noopener');
}

