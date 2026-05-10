/**
 * 🖼️ ShenCaiYiYi Photo Upload Script
 * 
 * Uploads images from local folder to Cloudflare R2 bucket
 * and generates photo_manifest for the frontend.
 * 
 * Usage:
 *   node scripts/upload-images.js <local-folder>
 * 
 * Example:
 *   node scripts/upload-images.js F:/Webimg/shencaiyiyi
 * 
 * The script will:
 * 1. Upload each image to R2 bucket
 * 2. Generate/update photo_manifest in KV
 * 3. Output the R2 public URLs
 */

import { S3Client, PutObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { readFileSync, readdirSync, statSync, existsSync } from 'fs';
import { join, extname, basename } from 'path';
import { createHash } from 'crypto';

// Configuration (set these via environment variables or update here)
const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID || '';
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID || '';
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY || '';
const R2_BUCKET_NAME = process.env.R2_BUCKET_NAME || 'shencaiyiyi-photos';
const R2_PUBLIC_URL = process.env.R2_PUBLIC_URL || 'https://pub-xxxxxxxxxxxxxxxxxxxx.r2.dev';

// Cloudflare API token for KV updates
const CF_API_TOKEN = process.env.CF_API_TOKEN || '';
const CF_ACCOUNT_ID = 'aa42436ad09a92ec856aa353ae06b31e';

// Supported image extensions
const IMAGE_EXTENSIONS = new Set([
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.tiff', '.tif'
]);

function getImageFiles(folder) {
  if (!existsSync(folder)) {
    console.error(`❌ 文件夹不存在: ${folder}`);
    process.exit(1);
  }

  const files = readdirSync(folder);
  const images = [];

  for (const file of files) {
    const ext = extname(file).toLowerCase();
    if (IMAGE_EXTENSIONS.has(ext)) {
      const filePath = join(folder, file);
      const stats = statSync(filePath);
      if (stats.isFile()) {
        images.push({
          fileName: file,
          filePath: filePath,
          size: stats.size,
          ext: ext,
        });
      }
    }
  }

  return images;
}

function generatePhotoId(fileName) {
  // Create a stable ID from the filename
  const base = basename(fileName, extname(fileName))
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  
  const hash = createHash('md5').update(fileName).digest('hex').substring(0, 8);
  return `${base}-${hash}`;
}

function generatePhotoName(fileName) {
  const base = basename(fileName, extname(fileName));
  // Use filename as display name, replacing underscores/dashes with spaces
  return base.replace(/[_-]/g, ' ').trim();
}

async function uploadToR2(s3Client, photo, folder) {
  const fileContent = readFileSync(photo.filePath);
  
  // Determine content type
  const mimeTypes = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.bmp': 'image/bmp',
    '.tiff': 'image/tiff',
    '.tif': 'image/tiff',
  };

  const contentType = mimeTypes[photo.ext] || 'application/octet-stream';

  // Upload the file directly (no subfolder)
  const key = photo.fileName;

  try {
    await s3Client.send(new PutObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: key,
      Body: fileContent,
      ContentType: contentType,
    }));
    console.log(`  ✅ 已上传: ${key} (${(photo.size / 1024).toFixed(1)} KB)`);
    return key;
  } catch (err) {
    console.error(`  ❌ 上传失败: ${photo.fileName}`, err.message);
    return null;
  }
}

async function updateKVManifest(manifest) {
  console.log('\n📤 更新 KV photo_manifest...');
  
  const url = `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/storage/kv/namespaces`;
  
  // First, list KV namespaces to find our namespace
  try {
    const listRes = await fetch(url, {
      headers: { Authorization: `Bearer ${CF_API_TOKEN}` },
    });
    const listData = await listRes.json();
    
    const ns = listData.result?.find(n => n.title === 'shencaiyiyi-photo-album' || 
                                          n.title.includes('SHENCAIYIYI'));
    
    if (!ns) {
      console.error('❌ KV namespace not found. Please create it via wrangler first.');
      return false;
    }
    
    // Update the manifest
    const updateUrl = `${url}/${ns.id}/values/photo_manifest`;
    const updateRes = await fetch(updateUrl, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${CF_API_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(manifest),
    });
    
    const updateData = await updateRes.json();
    if (updateData.success) {
      console.log(`  ✅ photo_manifest 已更新 (${manifest.length} 张照片)`);
      return true;
    } else {
      console.error('❌ KV 更新失败:', updateData.errors);
      return false;
    }
  } catch (err) {
    console.error('❌ KV API 错误:', err.message);
    return false;
  }
}

async function main() {
  const folder = process.argv[2] || 'F:/Webimg/shencaiyiyi';

  console.log(`
╔══════════════════════════════════════╗
║   🎮 ShenCaiYiYi 图片上传工具        ║
╚══════════════════════════════════════╝
`);
  console.log(`📂 扫描文件夹: ${folder}`);

  // Find images
  const images = getImageFiles(folder);
  if (images.length === 0) {
    console.log('❌ 未找到图片文件');
    process.exit(0);
  }
  console.log(`📸 找到 ${images.length} 张图片`);

  // Initialize S3 client for R2
  const s3Client = new S3Client({
    region: 'auto',
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: R2_ACCESS_KEY_ID,
      secretAccessKey: R2_SECRET_ACCESS_KEY,
    },
  });

  // Upload each image
  console.log('\n⬆️  开始上传到 R2...');
  const manifest = [];
  
  for (let i = 0; i < images.length; i++) {
    const photo = images[i];
    console.log(`\n[${i + 1}/${images.length}] ${photo.fileName}`);
    
    const key = await uploadToR2(s3Client, photo, folder);
    if (key) {
      const photoId = generatePhotoId(photo.fileName);
      manifest.push({
        id: photoId,
        file: key,
        name: generatePhotoName(photo.fileName),
        description: '',
        tags: [],
        created_at: new Date().toISOString(),
      });
    }
  }

  console.log(`\n📊 上传完成: ${manifest.length}/${images.length} 张成功`);

  // Update KV manifest
  if (manifest.length > 0 && CF_API_TOKEN) {
    await updateKVManifest(manifest);
  } else {
    console.log('\n⚠️  请手动更新 KV photo_manifest:');
    console.log(JSON.stringify(manifest, null, 2));
  }

  // Output R2 URLs
  console.log('\n🔗 R2 图片地址:');
  manifest.forEach(p => {
    console.log(`  ${R2_PUBLIC_URL}/${p.file}  (ID: ${p.id})`);
  });

  console.log('\n✨ 完成!');
}

main().catch(console.error);
