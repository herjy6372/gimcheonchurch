// 앨범 사진 암호화 도구 — 교인 전용 앨범 사진을 저장소에 올리기 전에 암호화합니다.
//
// 사용법 (저장소 폴더에서):
//   node tools/encrypt-album.mjs [원본폴더]
//     원본폴더 기본값: images
//     결과: album-enc/<원본폴더 안의 경로>.bin  (예: album-enc/history/001/01.jpg.bin)
//
// - 열쇠 파일: 홈 폴더의 gimcheonchurch-album-key.txt (없으면 새로 만듦).
//   이 열쇠는 절대 저장소에 올리지 마세요. Firebase 콘솔의 Firestore
//   albumKeys/current 문서 key 필드에 같은 값을 넣어야 앨범이 열립니다.
//   다른 곳에 두려면 환경변수 ALBUM_KEY_FILE=경로 로 지정합니다.
// - 공개 이미지(icons, app, pastors 폴더와 images 바로 아래 파일)는 건너뜁니다.
// - 이미 암호화한 사진은 원본이 바뀌지 않았으면 다시 하지 않습니다.
//   열쇠를 바꾸면(파일을 지우고 다시 실행) 모든 사진을 새 열쇠로 다시 암호화합니다.
//
// 파일 형식: [IV 12바이트][AES-256-GCM 암호문 + 인증 태그 16바이트]
// (브라우저의 album-loader.js 가 WebCrypto 로 같은 방식으로 풉니다)
// Node.js 18 이상, 추가 설치 없이 동작합니다.

import { createCipheriv, createDecipheriv, randomBytes, createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { join, relative, dirname, resolve, sep } from "node:path";
import { homedir } from "node:os";

const PUBLIC_DIRS = new Set(["icons", "app", "pastors"]);
const repoRoot = resolve(dirname(new URL(import.meta.url).pathname), "..");
const srcDir = resolve(process.argv[2] || join(repoRoot, "images"));
const outDir = join(repoRoot, "album-enc");
const keyFile = process.env.ALBUM_KEY_FILE || join(homedir(), "gimcheonchurch-album-key.txt");

if (!existsSync(srcDir)) { console.error("원본 폴더가 없습니다: " + srcDir); process.exit(1); }

// 1. 열쇠 읽기 또는 만들기
if (resolve(keyFile).startsWith(repoRoot + sep)) {
  console.error("열쇠 파일이 저장소 안에 있습니다. 저장소 밖의 경로를 ALBUM_KEY_FILE 로 지정한 뒤 다시 실행하세요.");
  process.exit(1);
}
let key;
if (existsSync(keyFile)) {
  key = Buffer.from(readFileSync(keyFile, "utf8").trim(), "base64");
  if (key.length !== 32) { console.error("열쇠 파일 형식이 잘못됐습니다: " + keyFile); process.exit(1); }
} else {
  key = randomBytes(32);
  writeFileSync(keyFile, key.toString("base64") + "\n", { mode: 0o600 });
  console.log("새 열쇠를 만들었습니다: " + keyFile);
  console.log("→ 이 파일 안의 글자 전체를 Firestore albumKeys/current 문서의 key 필드에 붙여 넣으세요.\n");
}
const keyId = createHash("sha256").update(key).digest("hex").slice(0, 16);
const keyIdFile = join(outDir, ".keyid");
const rotate = existsSync(keyIdFile) && readFileSync(keyIdFile, "utf8").trim() !== keyId;
if (rotate) console.log("열쇠가 바뀌어 모든 사진을 다시 암호화합니다.");

// 2. 대상 파일 찾기
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name.startsWith(".")) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
const files = walk(srcDir).filter((p) => {
  const rel = relative(srcDir, p).split(sep);
  return rel.length > 1 && !PUBLIC_DIRS.has(rel[0]) && /\.(jpe?g|png|webp|gif)$/i.test(p);
});

// 3. 암호화
let done = 0, skipped = 0;
for (const p of files) {
  const rel = relative(srcDir, p).split(sep).join("/");
  const out = join(outDir, rel + ".bin");
  if (!rotate && existsSync(out) && statSync(out).mtimeMs >= statSync(p).mtimeMs) { skipped++; continue; }
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([c.update(readFileSync(p)), c.final()]);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, Buffer.concat([iv, enc, c.getAuthTag()]));
  done++;
}
mkdirSync(outDir, { recursive: true });
writeFileSync(keyIdFile, keyId + "\n");

// 4. 무작위로 하나 풀어서 확인
if (files.length) {
  const p = files[Math.floor(Math.random() * files.length)];
  const rel = relative(srcDir, p).split(sep).join("/");
  const buf = readFileSync(join(outDir, rel + ".bin"));
  const d = createDecipheriv("aes-256-gcm", key, buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(buf.length - 16));
  const plain = Buffer.concat([d.update(buf.subarray(12, buf.length - 16)), d.final()]);
  if (!plain.equals(readFileSync(p))) { console.error("확인 실패: " + rel); process.exit(1); }
}
console.log(`완료: 새로 암호화 ${done}개, 그대로 ${skipped}개 (전체 ${files.length}개) → ${relative(repoRoot, outDir)}/`);
