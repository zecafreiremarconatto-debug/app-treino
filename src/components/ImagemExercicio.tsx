import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Image as ImageIcon, Play } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

/** Mapa foto → vídeo do catálogo. video_url pode ser link completo ou caminho dentro de /public. */
function useVideoDaImagem(src?: string | null, ativo = false) {
  const { data } = useQuery({
    queryKey: ["videos-catalogo"],
    staleTime: 60 * 60 * 1000,
    enabled: ativo,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exercicios_catalogo")
        .select("imagem_url, video_url")
        .not("video_url", "is", null)
        .limit(1000);
      if (error) throw error;
      const mapa: Record<string, string> = {};
      for (const c of data) {
        if (!c.imagem_url || !c.video_url) continue;
        mapa[c.imagem_url] = /^https?:/.test(c.video_url) ? c.video_url : import.meta.env.BASE_URL + c.video_url;
      }
      return mapa;
    },
  });
  return ativo && src ? data?.[src] : undefined;
}

export function ImagemExercicio({
  src,
  alt,
  className,
  imgClassName,
  showDisclaimer = true,
  comVideo = false,
}: {
  src?: string | null;
  alt?: string;
  className?: string;
  imgClassName?: string;
  showDisclaimer?: boolean;
  /** Nas telas ampliadas: toca o vídeo do exercício, com botão para ver a foto. */
  comVideo?: boolean;
}) {
  const video = useVideoDaImagem(src, comVideo);
  const [verFoto, setVerFoto] = useState(false);
  const [falhou, setFalhou] = useState<string | null>(null);
  if (!src) return null;
  const temVideo = !!video && falhou !== video;
  const mostraVideo = temVideo && !verFoto;
  return (
    <div className={cn("relative overflow-hidden", className, mostraVideo && "bg-[#1c1f20]")}>
      {mostraVideo ? (
        <video
          key={video}
          src={video}
          aria-label={`Vídeo de ${alt ?? "exercício"}`}
          className="mx-auto aspect-square max-h-[50vh] w-full object-contain"
          autoPlay
          loop
          muted
          playsInline
          onError={() => setFalhou(video)}
        />
      ) : (
        <img
          src={src}
          alt={alt}
          className={cn("w-full h-full object-cover", imgClassName)}
          loading="lazy"
          decoding="async"
        />
      )}
      {temVideo && (
        <button
          type="button"
          onClick={() => setVerFoto((v) => !v)}
          className="absolute right-2 top-2 flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-2 text-xs font-semibold text-white backdrop-blur-sm"
        >
          {mostraVideo ? <ImageIcon className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {mostraVideo ? "Ver foto" : "Ver vídeo"}
        </button>
      )}
      {showDisclaimer && (
        <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[9px] px-2 py-0.5 text-center backdrop-blur-sm leading-tight">
          Gerado por IA · Referência apenas · Pode conter erros
        </div>
      )}
    </div>
  );
}
