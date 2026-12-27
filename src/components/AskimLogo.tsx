interface AskimLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showArabic?: boolean;
}

export function AskimLogo({ size = 'md', showArabic = false }: AskimLogoProps) {
  const iconSize = size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-14 w-14' : 'h-11 w-11';
  const titleSize =
    size === 'sm' ? 'text-lg leading-[0.88]' : size === 'lg' ? 'text-3xl leading-[0.88]' : 'text-xl leading-[0.88]';

  return (
    <span dir="ltr" className="inline-flex items-center gap-2.5 select-none shrink-0 whitespace-nowrap">
      {/* Faithful recreation of Askim Food's yellow heart + fork/spoon emblem */}
      <svg
        viewBox="0 0 64 60"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconSize} shrink-0`}
        aria-hidden="true"
      >
        {/* Outer bold yellow heart outline */}
        <path
          d="M32 54.5C31.1 54.5 30.2 54.1 29.5 53.5C15.8 42.1 6 33.4 6 21.8C6 12.6 13.1 6 21.6 6C26.4 6 30.1 8.4 32 11.4C33.9 8.4 37.6 6 42.4 6C50.9 6 58 12.6 58 21.8C58 33.4 48.2 42.1 34.5 53.5C33.8 54.1 32.9 54.5 32 54.5Z"
          stroke="#F7E300"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        {/* Left stylized fork teardrop */}
        <path
          d="M27.6 38.8L18.2 26.2C14.8 21.6 16.3 15.2 21.4 13.4C25.3 12 29.5 14.3 30.6 18.4L33.5 29.4L27.6 38.8Z"
          fill="#F7E300"
        />
        {/* Fork tine cutouts */}
        <path
          d="M20.2 17.5L23.5 22.8M22.8 15.9L26.1 21.2M25.4 14.3L28.7 19.6"
          stroke="#0A0A0A"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        {/* Right stylized spoon teardrop */}
        <path
          d="M32 45.2C32 45.2 29.1 39.2 31.8 31.8L35.2 19.5C36.6 14.7 41.3 12.2 45.8 14.2C49.9 16 51.4 21 48.6 25.1L35.4 44.3C34.5 45.6 32.8 46.1 32 45.2Z"
          fill="#F7E300"
        />
        {/* Spoon bowl cutout */}
        <ellipse
          cx="42.5"
          cy="20.4"
          rx="4.2"
          ry="5.8"
          transform="rotate(28 42.5 20.4)"
          fill="#0A0A0A"
        />
      </svg>

      <span className="flex flex-col text-left font-latin">
        <span className={`${titleSize} font-extrabold tracking-tight text-white`}>
          Askim
        </span>
        <span className={`${titleSize} font-bold tracking-tight text-white`}>
          food
        </span>
      </span>

      {showArabic && (
        <span dir="rtl" className="text-sm font-bold text-[#f7e300] pr-2 border-r border-white/15">
          أشكيم فود
        </span>
      )}
    </span>
  );
}
