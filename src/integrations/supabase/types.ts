export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      exercicios: {
        Row: {
          catalogo_id: string | null
          id: string
          nome: string
          ordem: number
          reps: string
          series: number
          tipo_execucao: string
          treino_id: string
          user_id: string
          variacoes: string | null
        }
        ComputedFields: never
        Insert: {
          catalogo_id?: string | null
          id?: string
          nome: string
          ordem: number
          reps?: string
          series?: number
          tipo_execucao?: string
          treino_id: string
          user_id: string
          variacoes?: string | null
        }
        Update: {
          catalogo_id?: string | null
          id?: string
          nome?: string
          ordem?: number
          reps?: string
          series?: number
          tipo_execucao?: string
          treino_id?: string
          user_id?: string
          variacoes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "exercicios_catalogo_id_fkey"
            columns: ["catalogo_id"]
            isOneToOne: false
            referencedRelation: "exercicios_catalogo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercicios_treino_id_fkey"
            columns: ["treino_id"]
            isOneToOne: false
            referencedRelation: "treinos"
            referencedColumns: ["id"]
          },
        ]
      }
      exercicios_catalogo: {
        Row: {
          ativo: boolean
          created_at: string
          dicas: string | null
          equipamento: string[] | null
          execucao: string | null
          grupo_muscular: string
          grupo_secundario: string | null
          id: string
          imagem_url: string | null
          local: string | null
          nivel: string
          nome: string
          ordem_listagem: number
          prompt_imagem: string | null
          termos_youtube: string | null
          tipo_esforco: string
          tipo_execucao: string
          updated_at: string
          variacoes: string | null
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          dicas?: string | null
          equipamento?: string[] | null
          execucao?: string | null
          grupo_muscular: string
          grupo_secundario?: string | null
          id: string
          imagem_url?: string | null
          local?: string | null
          nivel: string
          nome: string
          ordem_listagem?: number
          prompt_imagem?: string | null
          termos_youtube?: string | null
          tipo_esforco?: string
          tipo_execucao?: string
          updated_at?: string
          variacoes?: string | null
          video_url?: string | null
        }
        Update: {
          ativo?: boolean
          created_at?: string
          dicas?: string | null
          equipamento?: string[] | null
          execucao?: string | null
          grupo_muscular?: string
          grupo_secundario?: string | null
          id?: string
          imagem_url?: string | null
          local?: string | null
          nivel?: string
          nome?: string
          ordem_listagem?: number
          prompt_imagem?: string | null
          termos_youtube?: string | null
          tipo_esforco?: string
          tipo_execucao?: string
          updated_at?: string
          variacoes?: string | null
          video_url?: string | null
        }
        Relationships: []
      }
      memoria_treinador: {
        Row: {
          ativo: boolean
          conteudo: string
          created_at: string
          id: string
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          conteudo: string
          created_at?: string
          id?: string
          tipo?: string
          user_id: string
        }
        Update: {
          ativo?: boolean
          conteudo?: string
          created_at?: string
          id?: string
          tipo?: string
          user_id?: string
        }
        Relationships: []
      }
      pesagens: {
        Row: {
          agua: number | null
          cintura: number | null
          created_at: string
          data: string
          gordura: number | null
          id: string
          idade_metabolica: number | null
          musculo: number | null
          peso: number
          tmb: number | null
          user_id: string
          visceral: number | null
        }
        ComputedFields: never
        Insert: {
          agua?: number | null
          cintura?: number | null
          created_at?: string
          data: string
          gordura?: number | null
          id?: string
          idade_metabolica?: number | null
          musculo?: number | null
          peso: number
          tmb?: number | null
          user_id: string
          visceral?: number | null
        }
        Update: {
          agua?: number | null
          cintura?: number | null
          created_at?: string
          data?: string
          gordura?: number | null
          id?: string
          idade_metabolica?: number | null
          musculo?: number | null
          peso?: number
          tmb?: number | null
          user_id?: string
          visceral?: number | null
        }
        Relationships: []
      }
      planos_nutricionais: {
        Row: {
          cardapio: Json | null
          data_alvo: string | null
          data_inicio: string
          metas: NonNullable<Json>
          objetivo: string
          peso_inicial: number
          peso_meta: number | null
          preferencias: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cardapio?: Json | null
          data_alvo?: string | null
          data_inicio?: string
          metas: NonNullable<Json>
          objetivo: string
          peso_inicial: number
          peso_meta?: number | null
          preferencias?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          cardapio?: Json | null
          data_alvo?: string | null
          data_inicio?: string
          metas?: NonNullable<Json>
          objetivo?: string
          peso_inicial?: number
          peso_meta?: number | null
          preferencias?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      planos_usuario: {
        Row: {
          created_at: string
          criado_por: string | null
          fim: string | null
          id: string
          inicio: string
          meses_liberados: number | null
          observacao: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          tipo: string
          updated_at: string
          user_id: string
          valor_pago: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criado_por?: string | null
          fim?: string | null
          id?: string
          inicio?: string
          meses_liberados?: number | null
          observacao?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          tipo: string
          updated_at?: string
          user_id: string
          valor_pago?: number | null
        }
        Update: {
          created_at?: string
          criado_por?: string | null
          fim?: string | null
          id?: string
          inicio?: string
          meses_liberados?: number | null
          observacao?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          tipo?: string
          updated_at?: string
          user_id?: string
          valor_pago?: number | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          altura: number | null
          aprovado: boolean
          created_at: string
          email: string | null
          idade: number | null
          inicio_acompanhamento: string | null
          nivel_atividade: string | null
          nome: string | null
          objetivo: string | null
          objetivo_detalhado: string | null
          onboarding_completo: boolean
          personal_id: string | null
          peso_meta: number | null
          prazo_semanas: number | null
          quer_treinador_virtual: boolean
          sexo: string | null
          treinador_virtual_ativo: boolean
          updated_at: string
          user_id: string
          valor_plano_mensal: number | null
        }
        ComputedFields: never
        Insert: {
          altura?: number | null
          aprovado?: boolean
          created_at?: string
          email?: string | null
          idade?: number | null
          inicio_acompanhamento?: string | null
          nivel_atividade?: string | null
          nome?: string | null
          objetivo?: string | null
          objetivo_detalhado?: string | null
          onboarding_completo?: boolean
          personal_id?: string | null
          peso_meta?: number | null
          prazo_semanas?: number | null
          quer_treinador_virtual?: boolean
          sexo?: string | null
          treinador_virtual_ativo?: boolean
          updated_at?: string
          user_id: string
          valor_plano_mensal?: number | null
        }
        Update: {
          altura?: number | null
          aprovado?: boolean
          created_at?: string
          email?: string | null
          idade?: number | null
          inicio_acompanhamento?: string | null
          nivel_atividade?: string | null
          nome?: string | null
          objetivo?: string | null
          objetivo_detalhado?: string | null
          onboarding_completo?: boolean
          personal_id?: string | null
          peso_meta?: number | null
          prazo_semanas?: number | null
          quer_treinador_virtual?: boolean
          sexo?: string | null
          treinador_virtual_ativo?: boolean
          updated_at?: string
          user_id?: string
          valor_plano_mensal?: number | null
        }
        Relationships: []
      }
      rascunhos: {
        Row: {
          conteudo: NonNullable<Json>
          treino_posicao: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conteudo: NonNullable<Json>
          treino_posicao: number
          updated_at?: string
          user_id: string
        }
        Update: {
          conteudo?: NonNullable<Json>
          treino_posicao?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      sessao_series: {
        Row: {
          carga: number | null
          carga_total: number | null
          carga_unidade: string
          exercicio_nome: string
          exercicio_ordem: number | null
          feito: boolean
          feito_em: string | null
          id: string
          notas: string | null
          reps: number | null
          serie_num: number
          sessao_id: number
          user_id: string
          variacao: string | null
        }
        ComputedFields: never
        Insert: {
          carga?: number | null
          carga_total?: number | null
          carga_unidade?: string
          exercicio_nome: string
          exercicio_ordem?: number | null
          feito?: boolean
          feito_em?: string | null
          id?: string
          notas?: string | null
          reps?: number | null
          serie_num: number
          sessao_id: number
          user_id: string
          variacao?: string | null
        }
        Update: {
          carga?: number | null
          carga_total?: number | null
          carga_unidade?: string
          exercicio_nome?: string
          exercicio_ordem?: number | null
          feito?: boolean
          feito_em?: string | null
          id?: string
          notas?: string | null
          reps?: number | null
          serie_num?: number
          sessao_id?: number
          user_id?: string
          variacao?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sessao_series_sessao_id_fkey"
            columns: ["sessao_id"]
            isOneToOne: false
            referencedRelation: "sessoes"
            referencedColumns: ["id"]
          },
        ]
      }
      sessoes: {
        Row: {
          calorias_estimadas: number | null
          criado_em: string
          data: string
          descanso_medio_seg: number | null
          duracao_segundos: number | null
          finalizado_em: string | null
          id: number
          iniciado_em: string | null
          nome: string | null
          peso_no_treino: number | null
          tempo_aerobico_seg: number | null
          tempo_anaerobico_seg: number | null
          treino_id: string | null
          treino_posicao: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          calorias_estimadas?: number | null
          criado_em?: string
          data: string
          descanso_medio_seg?: number | null
          duracao_segundos?: number | null
          finalizado_em?: string | null
          id?: number
          iniciado_em?: string | null
          nome?: string | null
          peso_no_treino?: number | null
          tempo_aerobico_seg?: number | null
          tempo_anaerobico_seg?: number | null
          treino_id?: string | null
          treino_posicao?: number | null
          user_id: string
        }
        Update: {
          calorias_estimadas?: number | null
          criado_em?: string
          data?: string
          descanso_medio_seg?: number | null
          duracao_segundos?: number | null
          finalizado_em?: string | null
          id?: number
          iniciado_em?: string | null
          nome?: string | null
          peso_no_treino?: number | null
          tempo_aerobico_seg?: number | null
          tempo_anaerobico_seg?: number | null
          treino_id?: string | null
          treino_posicao?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessoes_treino_id_fkey"
            columns: ["treino_id"]
            isOneToOne: false
            referencedRelation: "treinos"
            referencedColumns: ["id"]
          },
        ]
      }
      treinos: {
        Row: {
          created_at: string
          id: string
          nome: string
          posicao: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nome: string
          posicao: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          posicao?: number
          user_id?: string
        }
        Relationships: []
      }
      treinos_catalogo: {
        Row: {
          ativo: boolean
          created_at: string
          descricao: string | null
          duracao_estimada_min: number | null
          duracao_minutos: number | null
          grupo_foco: string
          id: string
          local: string | null
          nivel: string
          nome: string
          objetivo: string | null
          programa: string | null
          sequencia_ordem: number | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          descricao?: string | null
          duracao_estimada_min?: number | null
          duracao_minutos?: number | null
          grupo_foco: string
          id: string
          local?: string | null
          nivel: string
          nome: string
          objetivo?: string | null
          programa?: string | null
          sequencia_ordem?: number | null
        }
        Update: {
          ativo?: boolean
          created_at?: string
          descricao?: string | null
          duracao_estimada_min?: number | null
          duracao_minutos?: number | null
          grupo_foco?: string
          id?: string
          local?: string | null
          nivel?: string
          nome?: string
          objetivo?: string | null
          programa?: string | null
          sequencia_ordem?: number | null
        }
        Relationships: []
      }
      treinos_catalogo_exercicios: {
        Row: {
          descanso: string | null
          exercicio_catalogo_id: string
          id: number
          observacao: string | null
          ordem: number
          reps: string | null
          series: string | null
          treino_catalogo_id: string
        }
        ComputedFields: never
        Insert: {
          descanso?: string | null
          exercicio_catalogo_id: string
          id?: number
          observacao?: string | null
          ordem: number
          reps?: string | null
          series?: string | null
          treino_catalogo_id: string
        }
        Update: {
          descanso?: string | null
          exercicio_catalogo_id?: string
          id?: number
          observacao?: string | null
          ordem?: number
          reps?: string | null
          series?: string | null
          treino_catalogo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "treinos_catalogo_exercicios_exercicio_catalogo_id_fkey"
            columns: ["exercicio_catalogo_id"]
            isOneToOne: false
            referencedRelation: "exercicios_catalogo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treinos_catalogo_exercicios_treino_catalogo_id_fkey"
            columns: ["treino_catalogo_id"]
            isOneToOne: false
            referencedRelation: "treinos_catalogo"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_get_planos_sensitive: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          observacao: string
          stripe_customer_id: string
          stripe_subscription_id: string
          user_id: string
          valor_pago: number
        }[]
      }
      admin_get_profile_financials: {
        Args: Record<PropertyKey, never>
        Returns: {
          user_id: string
          valor_plano_mensal: number
        }[]
      }
      e_personal_de: { Args: { _aluno_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      normalizar_nome_exercicio: { Args: { nome: string }; Returns: string }
      set_personal_role: {
        Args: { _grant: boolean; _target_user_id: string }
        Returns: undefined
      }
      tem_plano_ativo: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "user" | "personal"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user", "personal"],
    },
  },
} as const
