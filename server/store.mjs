export function sqlStore(db) {
 const changed=async query=>Number((await query.run()).meta.changes)>0;
 return {
  get:code=>db.prepare('SELECT version,content,touched FROM rooms WHERE code=?').bind(code).first(),
  create:(code,room,now)=>changed(db.prepare('INSERT OR IGNORE INTO rooms(code,version,content,touched) VALUES (?,1,?,?)').bind(code,JSON.stringify(room),now)),
  update:(code,version,room,now)=>changed(db.prepare('UPDATE rooms SET version=version+1,content=?,touched=? WHERE code=? AND version=?').bind(JSON.stringify(room),now,code,version)),
  expire:before=>db.prepare('DELETE FROM rooms WHERE touched<?').bind(before).run()
 };
}
