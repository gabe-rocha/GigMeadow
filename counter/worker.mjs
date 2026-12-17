export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin")
    const deny = () => new Response(null, {status: 404})
    if (request.method !== "POST" || new URL(request.url).pathname !== "/api/counts" ||
        !["https://gigmeadow.com","https://www.gigmeadow.com"].includes(origin) ||
        !request.headers.get("Content-Type")?.startsWith("text/plain") ||
        !(Number(request.headers.get("Content-Length")) > 0 && Number(request.headers.get("Content-Length")) <= 80)) return deny()
    const data = (await request.text()).split("|")
    const [event, channel, post, page] = data
    if (data.length !== 4 ||
        !["view","opentrain","aitraining","directory","terac"].includes(event) ||
        !["direct","linkedin","facebook","reddit","discord","telegram","search","internal","other","qa"].includes(channel) ||
        !["none","welcome","founder","unreal","blender","gpu","media","code","roundup","brazil","porting","portingbr"].includes(post) ||
        !["board","unreal","blender","gpu","media","code","brazil","porting","portingbr"].includes(page) ||
        (event === "terac" && !["porting","portingbr"].includes(page))) return deny()
    const headers = {"Access-Control-Allow-Origin":origin,"Vary":"Origin","Cache-Control":"no-store"}
    try {
      const sql = "INSERT INTO hits(day,event,channel,post,page,n) VALUES(date('now'),?,?,?,?,1) ON CONFLICT(day,event,channel,post,page) DO UPDATE SET n=n+1"
      const count = () => env.DB.prepare(sql).bind(...data).run()
      try { await count() }
      catch (error) {
        if (!String(error).includes("no such table")) throw error
        await env.DB.prepare("CREATE TABLE IF NOT EXISTS hits (day TEXT, event TEXT, channel TEXT, post TEXT, page TEXT, n INTEGER NOT NULL, PRIMARY KEY(day,event,channel,post,page)) WITHOUT ROWID").run()
        await count()
      }
      return new Response(null, {status:204,headers})
    } catch { return new Response(null, {status:503,headers}) }
  }
}
