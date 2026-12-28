import type { Client } from '../client.ts';
import type { Board, Fin, FinOpinion, FinPage, FinSetup } from '../types.ts';
import { toBoard, type BoardRow } from './boards.ts';

const COLUMNS = 'id,maker,name,setups,systems,sizes,source_url,avg_rating,opinion_count,rider_count,image_id,image_path,pending';
const LIST_LIMIT = 60;

export interface FinRow {
  id: string;
  pending?: boolean;
  maker: string;
  name: string;
  setups: FinSetup[];
  systems: string[];
  sizes: string[];
  source_url: string | null;
  avg_rating: number | null;
  opinion_count: number;
  rider_count: number;
  image_id: string | null;
  image_path: string | null;
}

export interface FinFilter { search?: string; setup?: FinSetup; limit?: number; offset?: number }

export function toFin(client: Client, row: FinRow): Fin {
  return {
    id: row.id,
    pending: row.pending,
    maker: row.maker,
    name: row.name,
    setups: row.setups,
    systems: row.systems,
    sizes: row.sizes,
    sourceUrl: row.source_url ?? undefined,
    rating: row.avg_rating ?? 0,
    opinionCount: row.opinion_count,
    riderCount: row.rider_count,
    photo: row.image_path ? `${client.fileUrl(row.image_path)}?v=${row.image_id}` : undefined,
  };
}

export async function getFins(client: Client, { search, setup, limit = LIST_LIMIT, offset }: FinFilter = {}): Promise<Fin[]> {
  const rows = await client.read<FinRow[]>('find_fins', {
    p_search: search || undefined,
    select: COLUMNS,
    setups: setup && `cs.{"${setup}"}`,
    order: 'opinion_count.desc,rider_count.desc,avg_rating.desc.nullslast,id',
    limit,
    offset,
  });
  return rows.map((row) => toFin(client, row));
}

type FinOpinionRow = Omit<FinOpinion, 'userId' | 'isMine' | 'height' | 'weight' | 'text'>
  & { user_id: string; is_mine: boolean; height: string | null; weight: string | null; text: string | null };

export async function getFinPage(client: Client, finId: string): Promise<FinPage | null> {
  const page = await client.read<{ fin: FinRow; opinions: FinOpinionRow[]; boards: BoardRow[] } | null>('fin_page', { p_fin_id: finId });
  return page && {
    fin: toFin(client, page.fin),
    opinions: page.opinions.map(({ user_id, is_mine, height, weight, text, ...rest }): FinOpinion =>
      ({ ...rest, userId: user_id, isMine: is_mine, height: height || undefined, weight: weight || undefined, text: text ?? undefined })),
    boards: page.boards.map((row): Board => toBoard(client, row)),
  };
}

export function addFin(client: Client, { maker, name }: { maker: string; name: string }): Promise<string> {
  return client.rpc<string>('add_fin', { p_maker: maker, p_name: name });
}

export function rateFin(client: Client, userId: string, { finId, rating, text, keepText }: {
  finId: string; rating: number; text?: string; keepText?: boolean;
}): Promise<void> {
  const opinion = { fin_id: finId, user_id: userId, rating, ...((text || !keepText) && { text: text || null }) };
  return client.upsert('fin_opinions', opinion, { onConflict: 'fin_id,user_id' });
}

export function deleteFinOpinion(client: Client, opinionId: string): Promise<void> {
  return client.delete('fin_opinions', { id: `eq.${opinionId}` });
}
