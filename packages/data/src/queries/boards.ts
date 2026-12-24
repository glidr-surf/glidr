import { RequestError, sameNameAnyCase, type Client } from '../client.ts';
import type { Board, BoardType, Ink, StockSize, SubmitBoardInput, VibeTag } from '../types.ts';

const COLUMNS =
  'id,name,shaper_id,shaper,type,length,width,thickness,volume,stock_sizes,source_url,verdict,' +
  'avg_rating,opinion_count,buy_again_percent,top_vibe_tag,image_id,image_path,image_ink,image_by,image_by_name';
const ORDER = {
  talked: 'opinion_count.desc,avg_rating.desc.nullslast,image_ink.asc.nullslast,name,id',
  rated: 'avg_rating.desc.nullslast,opinion_count.desc,name,id',
  length: 'length.asc.nullslast,name,id',
};
const LIST_LIMIT = 60;

interface BoardRow {
  id: string;
  name: string;
  shaper_id: string;
  shaper: string;
  type: BoardType;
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
  top_vibe_tag: VibeTag | null;
  image_id: string | null;
  image_path: string | null;
  image_ink: Ink | null;
  image_by: string | null;
  image_by_name: string | null;
}

export type BoardSort = keyof typeof ORDER;

export interface BoardFilter {
  type?: BoardType;
  shaperId?: string;
  ids?: string[];
  search?: string;
  sort?: BoardSort;
  limit?: number;
  offset?: number;
}

function searchWords(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[-/]/g, ' ')
    .replace(/[^a-z0-9 ]/g, '')
    .split(' ')
    .filter(Boolean);
}

export async function getBoards(client: Client, filter: BoardFilter = {}): Promise<Board[]> {
  if (filter.ids?.length === 0) return [];
  const words = searchWords(filter.search ?? '');
  const rows = await client.select<BoardRow>('board_list', {
    select: COLUMNS,
    type: filter.type && `eq.${filter.type}`,
    shaper_id: filter.shaperId && `eq.${filter.shaperId}`,
    id: filter.ids && `in.(${filter.ids.join(',')})`,
    and: words.length ? `(${words.map((word) => `search.like.*${word}*`).join(',')})` : undefined,
    order: ORDER[filter.sort ?? 'talked'],
    limit: filter.limit ?? filter.ids?.length ?? LIST_LIMIT,
    offset: filter.offset,
  });

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    shaper: row.shaper,
    shaperId: row.shaper_id,
    type: row.type,
    photo: row.image_path && row.image_ink ? {
      url: `${client.fileUrl(row.image_path)}?v=${row.image_id}`,
      ink: row.image_ink,
      by: row.image_by && row.image_by_name ? { id: row.image_by, username: row.image_by_name } : undefined,
    } : undefined,
    length: row.length ?? undefined,
    width: row.width ?? undefined,
    thickness: row.thickness ?? undefined,
    volume: row.volume ?? undefined,
    stockSizes: row.stock_sizes ?? undefined,
    sourceUrl: row.source_url ?? undefined,
    rating: row.avg_rating ?? 0,
    opinionCount: row.opinion_count,
    buyAgainPercent: row.buy_again_percent ?? 0,
    topVibeTag: row.top_vibe_tag ?? undefined,
    verdict: row.verdict ?? undefined,
  }));
}

export async function getBoard(client: Client, boardId: string): Promise<Board | null> {
  return (await getBoards(client, { ids: [boardId] }))[0] ?? null;
}

export async function submitBoard(client: Client, { name, shaperId, type, length, width, thickness, volume }: SubmitBoardInput): Promise<string> {
  try {
    const row = {
      name, shaper_id: shaperId, type, status: 'approved',
      length: length ?? null, width: width ?? null, thickness: thickness ?? null, volume: volume ?? null,
    };
    return (await client.insert<{ id: string }>('boards', row, 'id')).id;
  } catch (error) {
    if (!(error instanceof RequestError && error.code === '23505')) throw error;
    const [existing] = await client.select<{ id: string }>('boards', {
      select: 'id', shaper_id: `eq.${shaperId}`, name: `imatch.${sameNameAnyCase(name)}`,
    });
    if (!existing) throw error;
    return existing.id;
  }
}
