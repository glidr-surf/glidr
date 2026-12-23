import type { SupabaseClient } from '@supabase/supabase-js';
import { sameNameAnyCase } from '../client';
import type { Board, BoardType, StockSize, VibeTag, SubmitBoardInput } from '../types';
import { imagePublicUrl } from './images';

const COLUMNS =
  'id, name, shaper_id, shaper, type, length, width, thickness, volume, stock_sizes, source_url, verdict, ' +
  'avg_rating, opinion_count, buy_again_percent, top_vibe_tag, image_id, image_path';

interface BoardListRow {
  id: string;
  name: string;
  shaper_id: string;
  shaper: string;
  type: string;
  length: number | null;
  width: number | null;
  thickness: number | null;
  volume: number | null;
  stock_sizes: StockSize[] | null;
  source_url: string | null;
  verdict: string | null;
  avg_rating: number | null;
  opinion_count: number;
  buy_again_percent: number | null;
  top_vibe_tag: string | null;
  image_id: string | null;
  image_path: string | null;
}

export interface BoardFilter {
  type?: BoardType;
  shaperId?: string;
  /** Only these boards, for example the ones a surfer has rated. */
  ids?: string[];
  /** Words from the model or shaper name, in any order. */
  search?: string;
  /** Defaults to 60: the catalogue is far too big to load whole. */
  limit?: number;
}

/** Same clean-up as search_text() in the database. */
export function searchWords(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[-/]/g, ' ')
    .replace(/[^a-z0-9 ]/g, '')
    .split(' ')
    .filter(Boolean);
}

/** Most talked about first, then boards with a photo, then by name. */
export async function getBoards(client: SupabaseClient, filter: BoardFilter = {}): Promise<Board[]> {
  if (filter.ids?.length === 0) return [];
  let query = client.from('board_list').select(COLUMNS);
  if (filter.type) query = query.eq('type', filter.type);
  if (filter.shaperId) query = query.eq('shaper_id', filter.shaperId);
  if (filter.ids) query = query.in('id', filter.ids);
  for (const word of searchWords(filter.search ?? '')) query = query.ilike('search', `%${word}%`);

  const { data, error } = await query
    .order('opinion_count', { ascending: false })
    .order('avg_rating', { ascending: false, nullsFirst: false })
    .order('image_id', { ascending: true, nullsFirst: false })
    .order('name')
    .limit(filter.limit ?? filter.ids?.length ?? 60)
    .returns<BoardListRow[]>();
  if (error) throw error;
  return data.map((row) => mapBoard(client, row));
}

export async function getBoard(client: SupabaseClient, boardId: string): Promise<Board | null> {
  const [board] = await getBoards(client, { ids: [boardId] });
  return board ?? null;
}

export async function submitBoard(
  client: SupabaseClient,
  input: SubmitBoardInput
): Promise<string> {
  const { data, error } = await client
    .from('boards')
    .insert({
      name: input.name,
      shaper_id: input.shaperId,
      type: input.type,
      length: input.length ?? null,
      width: input.width ?? null,
      thickness: input.thickness ?? null,
      volume: input.volume ?? null,
      // Added boards/shapers are public immediately (no admin approval).
      status: 'approved',
    })
    .select('id')
    .single();

  if (error?.code === '23505') {
    const existing = await client
      .from('boards')
      .select('id')
      .eq('shaper_id', input.shaperId)
      .filter('name', 'imatch', sameNameAnyCase(input.name))
      .single();
    if (existing.error) throw existing.error;
    return existing.data.id;
  }
  if (error) throw error;
  return data.id;
}

function mapBoard(client: SupabaseClient, row: BoardListRow): Board {
  return {
    id: row.id,
    name: row.name,
    shaper: row.shaper,
    shaperId: row.shaper_id,
    type: row.type as BoardType,
    imageUrl: row.image_path && row.image_id ? imagePublicUrl(client, row.image_path, row.image_id) : undefined,
    length: row.length ?? undefined,
    width: row.width ?? undefined,
    thickness: row.thickness ?? undefined,
    volume: row.volume ?? undefined,
    stockSizes: row.stock_sizes ?? undefined,
    sourceUrl: row.source_url ?? undefined,
    rating: row.avg_rating ?? 0,
    opinionCount: row.opinion_count,
    buyAgainPercent: row.buy_again_percent ?? 0,
    topVibeTag: (row.top_vibe_tag as VibeTag) ?? undefined,
    verdict: row.verdict ?? undefined,
  };
}
