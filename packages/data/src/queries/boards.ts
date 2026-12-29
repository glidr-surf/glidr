import { type Client } from '../client.ts';
import type { Board, BoardType, Ink, StockSize } from '../types.ts';

const COLUMNS =
  'id,name,shaper_id,shaper,type,length,width,thickness,volume,stock_sizes,constructions,source_url,verdict,' +
  'avg_rating,opinion_count,buy_again_percent,image_id,image_path,image_ink,image_by,image_by_name,controversy,pending';
const ORDER = {
  talked: 'opinion_count.desc,avg_rating.desc.nullslast,image_ink.asc.nullslast,name,id',
  rated: 'avg_rating.desc.nullslast,opinion_count.desc,name,id',
  controversial: 'controversy.desc.nullslast,opinion_count.desc,name,id',
};
const LIST_LIMIT = 60;

export interface BoardRow {
  id: string;
  pending?: boolean;
  name: string;
  shaper_id: string;
  shaper: string;
  type: BoardType;
  length: number | null;
  width: number | null;
  thickness: number | null;
  volume: number | null;
  stock_sizes: StockSize[] | null;
  constructions?: string[] | null;
  source_url: string | null;
  verdict: string | null;
  avg_rating: number | null;
  opinion_count: number;
  buy_again_percent: number | null;
  image_id: string | null;
  image_path: string | null;
  image_ink: Ink | null;
  image_by: string | null;
  image_by_name: string | null;
  controversy: number | null;
}

export type BoardSort = keyof typeof ORDER;

export type Measure = 'length' | 'width' | 'thickness' | 'volume';
export interface Span { from?: number; to?: number }
export type Sizes = Partial<Record<Measure, Span>>;

export interface BoardFilter {
  type?: BoardType;
  sizes?: Sizes;
  shaperId?: string;
  ids?: string[];
  search?: string;
  sort?: BoardSort;
  limit?: number;
  offset?: number;
}

export function toBoard(client: Client, row: BoardRow): Board {
  return {
    id: row.id,
    pending: row.pending,
    name: row.name,
    shaper: row.shaper,
    shaperId: row.shaper_id,
    type: row.type,
    photo: row.image_path && row.image_ink ? {
      url: `${client.fileUrl(row.image_path)}?v=${row.image_id}`,
      ink: row.image_ink,
      by: row.image_by ? { id: row.image_by, username: row.image_by_name ?? 'a surfer' } : undefined,
    } : undefined,
    length: row.length ?? undefined,
    width: row.width ?? undefined,
    thickness: row.thickness ?? undefined,
    volume: row.volume ?? undefined,
    stockSizes: row.stock_sizes ?? undefined,
    constructions: row.constructions ?? undefined,
    sourceUrl: row.source_url ?? undefined,
    rating: row.avg_rating ?? 0,
    opinionCount: row.opinion_count,
    buyAgainPercent: row.buy_again_percent ?? 0,
    controversy: row.controversy ?? 0,
    verdict: row.verdict ?? undefined,
  };
}

const between = (span?: Span): string | undefined => span && `[${span.from ?? ''},${span.to ?? ''}]`;

export async function getBoards(client: Client, filter: BoardFilter = {}): Promise<Board[]> {
  if (filter.ids?.length === 0) return [];
  const { length, width, thickness, volume } = filter.sizes ?? {};
  const rows = await client.read<BoardRow[]>('find_boards', {
    p_search: filter.search || undefined,
    p_length: between(length),
    p_width: between(width),
    p_thickness: between(thickness),
    p_volume: between(volume),
    select: COLUMNS,
    type: filter.type && `eq.${filter.type}`,
    shaper_id: filter.shaperId && `eq.${filter.shaperId}`,
    id: filter.ids && `in.(${filter.ids.join(',')})`,
    order: ORDER[filter.sort ?? 'talked'],
    limit: filter.limit ?? filter.ids?.length ?? LIST_LIMIT,
    offset: filter.offset,
  });
  return rows.map((row) => toBoard(client, row));
}

export async function getBoard(client: Client, boardId: string): Promise<Board | null> {
  return (await getBoards(client, { ids: [boardId] }))[0] ?? null;
}

export function addBoard(client: Client, { name, shaper, type }: { name: string; shaper: string; type: BoardType }): Promise<string> {
  return client.rpc<string>('add_board', { p_name: name, p_shaper: shaper, p_type: type });
}
