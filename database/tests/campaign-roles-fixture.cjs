// Gives campaign roles in test fixtures the way the database requires since 0038 (#9): in one transaction, each
// Co-Master or Observer with its 'add' row in campaign_role_changes, written by the campaign's Master (in the list or
// already in the campaign). Before 0038 (suites that apply migrations in steps) it only inserts the roles.
module.exports.addRoles=async function addRoles(sql,campaign,entries){
 const [{recorded}]=await sql`select to_regclass('public.campaign_role_changes') is not null as recorded`;
 await sql.begin(async t=>{
  for(const [id,role] of entries)await t`INSERT INTO campaign_members(campaign_id,profile_id,role) VALUES(${campaign},${id},${role})`;
  const staff=entries.filter(([,role])=>role!=='master');
  if(!recorded||!staff.length)return;
  const [master]=await t`select profile_id from campaign_members where campaign_id=${campaign} and role='master' limit 1`;
  if(!master)throw new Error('addRoles: the campaign has no Master to record the roles');
  for(const [id,role] of staff)await t`INSERT INTO campaign_role_changes(campaign_id,actor_id,profile_id,role,operation) VALUES(${campaign},${master.profile_id},${id},${role},'add')`;
 });
};
