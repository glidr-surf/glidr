create table board_videos (
  board_id uuid not null references boards (id) on delete cascade,
  youtube text not null check (youtube ~ '^[A-Za-z0-9_-]{11}$'),
  critic text not null,
  about text not null,
  minutes int not null check (minutes > 0),
  primary key (board_id, youtube)
);
alter table board_videos enable row level security;
create policy "board_videos: anyone reads" on board_videos for select using (true);

create or replace function board_page(p_board_id uuid) returns jsonb
language sql stable set search_path = public
as $$
  select jsonb_build_object(
    'board', to_jsonb(b),
    'facts', board_facts(b.id),
    'opinions', (
      select coalesce(jsonb_agg(to_jsonb(c) order by c.is_mine desc, c.is_my_size desc, c.is_followed desc, c.votes desc, c.created_at desc, c.id), '[]')
      from opinion_cards(p_board_id => b.id) c
    ),
    'videos', (
      select coalesce(jsonb_agg(jsonb_build_object('youtube', v.youtube, 'critic', v.critic, 'about', v.about, 'minutes', v.minutes) order by v.critic, v.youtube), '[]')
      from board_videos v where v.board_id = b.id
    )
  ) from board_list b where b.id = p_board_id
$$;
