import type { MouseEvent } from 'react';
import { Heart } from 'lucide-react';
import { toggleWishlistSlug, useWishlist } from '../lib/wishlist';

interface WishlistButtonProps {
  productSlug: string;
  productName?: string;
  variant?: 'icon' | 'pill';
  className?: string;
}

export default function WishlistButton({
  productSlug,
  productName = 'sneaker',
  variant = 'icon',
  className = '',
}: WishlistButtonProps) {
  const { has } = useWishlist();
  const saved = has(productSlug);

  function handleClick(e: MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    void toggleWishlistSlug(productSlug);
  }

  if (variant === 'pill') {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={saved}
        aria-label={saved ? `Remove ${productName} from wishlist` : `Save ${productName} to wishlist`}
        className={`inline-flex items-center justify-center gap-2 rounded-full border px-5 py-3.5 text-xs font-semibold transition ${
          saved
            ? 'border-[var(--color-primary)] bg-red-50 text-[var(--color-primary)]'
            : 'border-[var(--color-border)] bg-white text-[var(--color-ink-strong)] hover:border-[var(--color-ink-strong)]'
        } ${className}`}
      >
        <Heart className={`h-4 w-4 ${saved ? 'fill-[var(--color-primary)] text-[var(--color-primary)]' : ''}`} />
        {saved ? 'Saved in Wishlist' : 'Save to Wishlist'}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${productName} from wishlist` : `Add ${productName} to wishlist`}
      title={saved ? 'Remove from wishlist' : 'Add to wishlist'}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-full border bg-white/95 shadow-sm backdrop-blur transition hover:scale-105 ${
        saved
          ? 'border-[var(--color-primary)] text-[var(--color-primary)]'
          : 'border-[var(--color-border)] text-[var(--color-ink-strong)] hover:border-[var(--color-ink-strong)]'
      } ${className}`}
    >
      <Heart className={`h-4 w-4 ${saved ? 'fill-[var(--color-primary)]' : ''}`} />
    </button>
  );
}
