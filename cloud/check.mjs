import fs from "node:fs";
const base = "https://api.supabase.com/v1/projects/uwyffutwnujutjndbpmo/";
export async function sql(query) {
  const r = await fetch(base + "database/query", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.KOBIRA_BACKEND_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
  });
  if (!r.ok) {
    const e = await r.json();
    throw Error(r.status + " " + e.message?.split("\n")[0].slice(0, 160));
  }
  return r.json();
}
if (process.argv[2] === "check")
  console.log(
    await sql(
      fs.readFileSync(new URL("./db-test.sql", import.meta.url), "utf8"),
    ),
  );
