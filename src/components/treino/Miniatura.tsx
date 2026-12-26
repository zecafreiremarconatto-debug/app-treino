import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dumbbell } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fotoDoExercicio } from "@/lib/midia-exercicios";
import { ImagemExercicio } from "@/components/ImagemExercicio";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

function useImagensCatalogo() {
  return useQuery({
    queryKey: ["imagens-catalogo"],
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.from("exercicios_catalogo").select("id, imagem_url").limit(1000);
      if (error) throw error;
      return Object.fromEntries(data.map((c) => [c.id, fotoDoExercicio(c.id, c.imagem_url)]));
    },
  });
}

/** Foto pequena do exercício; um toque amplia. */
export function Miniatura({ catalogoId, nome }: { catalogoId?: string | null; nome: string }) {
  const { data } = useImagensCatalogo();
  const [aberta, setAberta] = useState(false);
  const src = catalogoId ? data?.[catalogoId] : undefined;

  if (!src) {
    return (
      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-muted">
        <Dumbbell className="h-5 w-5 text-muted-foreground" />
      </div>
    );
  }
  return (
    <>
      <button type="button" onClick={() => setAberta(true)} aria-label={`Ver como fazer ${nome}`} className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-muted">
        <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
      </button>
      <Dialog open={aberta} onOpenChange={setAberta}>
        <DialogContent className="max-w-sm">
          <DialogTitle className="font-display">{nome}</DialogTitle>
          <ImagemExercicio src={src} alt={nome} className="rounded-xl" comVideo />
        </DialogContent>
      </Dialog>
    </>
  );
}
