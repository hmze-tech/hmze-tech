// Creates small local copies of the episode covers.
//
// The feed supplies covers as 1400 px PNGs of up to 1 MB, shown at 350 px or
// less. For every cover_image in _posts/ this writes, to assets/img/covers/:
//
//   <key>-360.webp, <key>-720.webp   for the pages (_includes/cover-src.html)
//   <key>-share.jpg                  1200 x 630, for link previews (head.html)
//
// <key> is the file name of the original. Existing files are kept, so a run
// only downloads new covers. If a cover fails, the site keeps using the
// original and the next run tries again.
//
//   node scripts/generate-covers.js

const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const POSTS_DIR = path.join(process.cwd(), "_posts");
const COVERS_DIR = path.join(process.cwd(), "assets", "img", "covers");
const WIDTHS = [360, 720];
const PAGE_BACKGROUND = "#f9f9f6"; // --color-bg-page, also the covers' background

function coverUrls() {
  const urls = new Set();
  for (const name of fs.readdirSync(POSTS_DIR)) {
    const content = fs.readFileSync(path.join(POSTS_DIR, name), "utf8");
    const match = content.match(/^cover_image:\s*"?(https:\/\/[^"\s]+)"?\s*$/m);
    if (match) urls.add(match[1]);
  }
  return [...urls];
}

// Has to match the key computed in _includes/cover-src.html and head.html.
function coverKey(url) {
  return url.split("/").pop().split(".")[0];
}

function outputs(url) {
  const base = path.join(COVERS_DIR, coverKey(url));
  return {
    pages: WIDTHS.map((width) => ({ width, file: `${base}-${width}.webp` })),
    share: `${base}-share.jpg`,
  };
}

async function generate(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  const original = Buffer.from(await response.arrayBuffer());
  const { pages, share } = outputs(url);

  await sharp(original)
    .resize(1200, 630, { fit: "contain", background: PAGE_BACKGROUND })
    .flatten({ background: PAGE_BACKGROUND })
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(share);

  // The page checks for the smallest file, so it is written last.
  for (const { width, file } of [...pages].reverse()) {
    await sharp(original).resize(width, width, { fit: "cover" }).webp({ quality: 80 }).toFile(file);
  }
}

async function main() {
  fs.mkdirSync(COVERS_DIR, { recursive: true });
  const missing = coverUrls().filter((url) => {
    const { pages, share } = outputs(url);
    return ![share, ...pages.map(({ file }) => file)].every((file) => fs.existsSync(file));
  });

  let created = 0;
  for (const url of missing) {
    try {
      await generate(url);
      created += 1;
    } catch (error) {
      console.warn(`Cover skipped: ${url} (${error.message})`);
    }
  }
  console.log(`Covers created: ${created}, skipped: ${missing.length - created}.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
