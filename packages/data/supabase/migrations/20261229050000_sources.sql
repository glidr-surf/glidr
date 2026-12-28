update boards
set source_url = regexp_replace(source_url, '^http:', 'https:')
where source_url ~ '^http://www\.(sakalsurfboards\.com|torq-surfboards\.com|tylerwarrenshapes\.com)/';

update boards b
set source_url = listing.url
from shapers s, (values
  ('Christenson', 'flat tracker', 'https://mollusksurfshop.com/products/70-christenson-flat-tracker-1'),
  ('CJ Nelson Designs', 'sprout', 'https://www.realwatersports.com/collections/cj-nelson-designs-sprout')
) as listing(shaper, model, url)
where b.shaper_id = s.id and s.name = listing.shaper and lower(b.name) = listing.model and b.source_url is null;

update boards b
set source_url = 'https://www.noosalongboards.com/products/66-vouch-mid-vish-tapered-cedar-stringer-dark-green-tint-deck-and-bottom-white-glass-on-keels'
from shapers s
where s.id = b.shaper_id and s.name = 'Vouch' and lower(b.name) = 'mid vish'
  and b.source_url = 'https://www.carvemag.com/vouch-retro-boards-2019';
