import { z } from "zod";

/** Identificador de entidade de domínio (imóvel, medidor, regra, alerta). Formato livre e não vazio. */
export const Identificador = z.string().trim().min(1);

/** Instante em ISO-8601 com fuso (ex.: `2026-11-17T14:00:00.000Z`). */
export const DataHora = z.iso.datetime({ offset: true });
