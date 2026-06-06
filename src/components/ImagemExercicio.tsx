import { cn } from "@/lib/utils";

export function ImagemExercicio({
  src,
  alt,
  className,
  imgClassName,
  showDisclaimer = true,
}: {
  src?: string | null;
  alt?: string;
  className?: string;
  imgClassName?: string;
  showDisclaimer?: boolean;
}) {
  if (!src) return null;
  return (
    <div className={cn("relative overflow-hidden", className)}>
      <img
        src={src}
        alt={alt}
        className={cn("w-full h-full object-cover", imgClassName)}
        loading="lazy"
        decoding="async"
      />
      {showDisclaimer && (
        <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[9px] px-2 py-0.5 text-center backdrop-blur-sm leading-tight">
          Gerada por IA · Referência apenas · Pode conter erros
        </div>
      )}
    </div>
  );
}
