interface AskimHeartIconProps {
  className?: string;
  active?: boolean;
}

/**
 * Compact version of the signature Askim Food yellow heart + fork/spoon emblem,
 * used for the owner's special "logo heart" reaction on customer comments and replies.
 */
export function AskimHeartIcon({ className = 'h-5 w-5', active = true }: AskimHeartIconProps) {
  const stroke = active ? '#F7E300' : '#737373';
  const fill = active ? '#F7E300' : '#525252';
  const cut = active ? '#0A0A0A' : '#1A1A1A';

  return (
    <svg
      viewBox="0 0 64 60"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M32 54.5C31.1 54.5 30.2 54.1 29.5 53.5C15.8 42.1 6 33.4 6 21.8C6 12.6 13.1 6 21.6 6C26.4 6 30.1 8.4 32 11.4C33.9 8.4 37.6 6 42.4 6C50.9 6 58 12.6 58 21.8C58 33.4 48.2 42.1 34.5 53.5C33.8 54.1 32.9 54.5 32 54.5Z"
        stroke={stroke}
        strokeWidth="5.2"
        strokeLinejoin="round"
        fill={active ? 'rgba(247, 227, 0, 0.14)' : 'none'}
      />
      <path
        d="M27.6 38.8L18.2 26.2C14.8 21.6 16.3 15.2 21.4 13.4C25.3 12 29.5 14.3 30.6 18.4L33.5 29.4L27.6 38.8Z"
        fill={fill}
      />
      <path
        d="M20.2 17.5L23.5 22.8M22.8 15.9L26.1 21.2M25.4 14.3L28.7 19.6"
        stroke={cut}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M32 45.2C32 45.2 29.1 39.2 31.8 31.8L35.2 19.5C36.6 14.7 41.3 12.2 45.8 14.2C49.9 16 51.4 21 48.6 25.1L35.4 44.3C34.5 45.6 32.8 46.1 32 45.2Z"
        fill={fill}
      />
      <ellipse
        cx="42.5"
        cy="20.4"
        rx="4.2"
        ry="5.8"
        transform="rotate(28 42.5 20.4)"
        fill={cut}
      />
    </svg>
  );
}
