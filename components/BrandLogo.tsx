import { cn } from "@/lib/utils";

type BrandLogoProps = {
  className?: string;
  iconClassName?: string;
  textClassName?: string;
};

export default function BrandLogo({
  className,
  iconClassName,
  textClassName,
}: BrandLogoProps) {
  return (
    <span
      aria-label="Margin.os"
      className={cn(
        "inline-flex items-center gap-2.5 font-bold leading-none tracking-tight",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#1E3A8A]",
          iconClassName,
        )}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
        >
          <rect x="5" y="13" width="3" height="6" rx="1" fill="white" />
          <rect x="10.5" y="9" width="3" height="10" rx="1" fill="white" />
          <rect x="16" y="5" width="3" height="14" rx="1" fill="white" />
        </svg>
      </span>
      <span aria-hidden="true" className={cn("text-slate-900 dark:text-white", textClassName)}>
        Margin<span className="text-[#1E3A8A] dark:text-[#60A5FA]">.os</span>
      </span>
    </span>
  );
}
