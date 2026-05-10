/**
 * 🖼️ Generate Photo List (Windows Batch Helper)
 * 
 * Generates a JSON manifest from photos already in R2.
 * Use this to rebuild the photo_manifest if you didn't save it during upload.
 * 
 * Usage:
 *   node scripts/generate-photo-list.mjs
 */

// This is a lightweight alternative to the full upload script.
// It produces a blank manifest that you can manually edit.

import { readdirSync, existsSync, writeFileSync } from 'fs';
import { extname, basename } from 'path';
import { createHash } from 'crypto';

const IMAGE_EXTENSIONS = new Set([
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.tiff', '.tif'
]);

function main() {
  const folder = process.argv[2] || 'F:/Webimg/shencaiyiyi';
  
  if (!existsSync(folder)) {
    console.error(`❌ 文件夹不存在: ${folder}`);
    process.exit(1);
  }

  const files = readdirSync(folder);
  const images = files.filter(f => IMAGE_EXTENSIONS.has(extname(f).toLowerCase()));

  console.log(`📸 找到 ${images.length} 张图片`);

  const manifest = images.map(fileName => {
    const base = basename(fileName, extname(fileName));
    const id = base
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fff_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') + '-' +
      createHash('md5').update(fileName).digest('hex').substring(0, 8);

    return {
      id,
      file: fileName,
      name: base.replace(/[_-]/g, ' ').trim(),
      description: '',
      tags: [],
      created_at: new Date().toISOString(),
    };
  });

  const outputFile = 'photo_manifest.json';
  writeFileSync(outputFile, JSON.stringify(manifest, null, 2), 'utf-8');
  console.log(`✅ 已生成 ${outputFile} (${manifest.length} 条记录)`);
  
  // Also print a command to upload to KV
  console.log('\n📋 将以下 JSON 上传到 KV namespace 的 photo_manifest key:');
  console.log(JSON.stringify(manifest));
}

main();
