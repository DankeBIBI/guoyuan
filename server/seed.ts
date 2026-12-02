import "dotenv/config";
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const examples = [
  {
    content: "周末的快乐，是不用赶时间。带上相机去逛逛，遇见一场刚刚好的日落。🌅",
    mediaUrl: "/images/sunset.svg",
    mediaType: "image",
  },
  { content: "最近迷上了手冲咖啡。慢下来，闻闻咖啡的香气，好像连普通的早晨也变得特别了。☕", mediaUrl: null, mediaType: null },
  {
    content: "把春天装进相册里，等忙完了再慢慢回看。🌿",
    mediaUrl: "/images/forest.svg",
    mediaType: "image",
  },
];

async function main() {
  const { rowCount } = await pool.query('SELECT 1 FROM "Post" LIMIT 1');
  if (rowCount) return;
  for (const post of examples) {
    await pool.query(
      'INSERT INTO "Post" ("id", "content", "mediaUrl", "mediaType") VALUES ($1, $2, $3, $4)',
      [crypto.randomUUID(), post.content, post.mediaUrl, post.mediaType],
    );
  }
}

main()
  .catch((error: unknown) => {
    console.error("Seeding failed", error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
