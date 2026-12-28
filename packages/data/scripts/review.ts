import { execFileSync } from 'node:child_process';

const [action, kind, id, ...extra] = process.argv.slice(2);
const target = process.env.STAGING === '1' ? 'rkndwincilhkdryqanyr' : 'htnmwqaedizexicqvnos';
const queue = `select 'report' as queue, kind, target_id as id, created_at, username, reason, opinion, photo from report_queue
  union all select 'listing', kind, id, created_at, null, maker, name, null from listing_review_queue order by created_at`;

function decision() {
  const listing = ['approve', 'reject'].includes(action);
  const valid = kind === 'surfer' ? ['suspend', 'reinstate', 'dismiss'] : ['approve', 'reject', 'hide', 'restore', 'dismiss'];
  if (!valid.includes(action) || !['board', 'fin', 'surfer'].includes(kind) || extra.length ||
      !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)) {
    throw new Error('Use review [approve|reject|hide|restore|suspend|reinstate|dismiss board|fin|surfer ID]');
  }
  return listing ? `select verify_listing('${kind}', '${id}', ${action === 'approve'})` : `select moderate_report('${kind}', '${id}', '${action}')`;
}

const rows = JSON.parse(execFileSync('supabase', ['db', 'query', `--remote=${target}`, action ? '--yes' : '--read-only', '-o', 'json', action ? decision() : queue], { encoding: 'utf8' })).rows;
if (action) console.log('Decision submitted. Run review again to check the queue.');
else if (!rows.length) console.log('Nothing waiting for review.');
else for (const row of rows) console.log(JSON.stringify(row));
