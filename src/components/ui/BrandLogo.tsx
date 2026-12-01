export interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'h-9 w-9 rounded-xl',
  md: 'h-12 w-12 rounded-2xl',
  lg: 'h-16 w-16 rounded-2xl',
};

export function BrandLogo({ size = 'sm', className = '' }: BrandLogoProps) {
  return (
    <img
      src="/icon-192.png"
      alt="JuhasMed"
      className={`shrink-0 object-cover border border-teal-400/25 shadow-lg shadow-teal-500/15 ${SIZE_CLASSES[size]} ${className}`}
    />
  );
}
