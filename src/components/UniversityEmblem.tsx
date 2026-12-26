interface UniversityEmblemProps {
  size?: number;
  className?: string;
}

export function UniversityEmblem({ size = 44, className = '' }: UniversityEmblemProps) {
  return (
    <img
      src="./logo-nahrain.jpg"
      alt="شعار جامعة النهرين"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`rounded-full object-contain bg-white p-0.5 shrink-0 select-none ${className}`}
    />
  );
}
