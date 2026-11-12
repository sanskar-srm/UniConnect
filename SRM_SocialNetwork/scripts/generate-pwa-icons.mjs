import { generateImageAsync } from '@expo/image-utils';
import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();
const srcIcon = path.resolve(projectRoot, 'assets/images/UniConnectIcon.png');
const outputDir = path.resolve(projectRoot, 'public/icons');

async function main() {
  if (!fs.existsSync(srcIcon)) {
    throw new Error(`Source icon not found at ${srcIcon}`);
  }

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  console.log(`Generating PWA icons from: ${srcIcon}`);

  // 192x192 standard icon
  const icon192 = await generateImageAsync({ projectRoot }, {
    src: srcIcon,
    width: 192,
    height: 192,
  });
  fs.writeFileSync(path.join(outputDir, 'icon-192.png'), icon192.source);
  console.log('Created: public/icons/icon-192.png (192x192)');

  // 512x512 standard icon
  const icon512 = await generateImageAsync({ projectRoot }, {
    src: srcIcon,
    width: 512,
    height: 512,
  });
  fs.writeFileSync(path.join(outputDir, 'icon-512.png'), icon512.source);
  console.log('Created: public/icons/icon-512.png (512x512)');

  // 180x180 Apple Touch Icon
  const appleIcon = await generateImageAsync({ projectRoot }, {
    src: srcIcon,
    width: 180,
    height: 180,
  });
  fs.writeFileSync(path.join(outputDir, 'apple-touch-icon.png'), appleIcon.source);
  console.log('Created: public/icons/apple-touch-icon.png (180x180)');

  // 192x192 Maskable icon
  const maskable192 = await generateImageAsync({ projectRoot }, {
    src: srcIcon,
    width: 192,
    height: 192,
    resizeMode: 'contain',
    backgroundColor: '#FFFFFF',
  });
  fs.writeFileSync(path.join(outputDir, 'icon-maskable-192.png'), maskable192.source);
  console.log('Created: public/icons/icon-maskable-192.png (192x192)');

  // 512x512 Maskable icon
  const maskable512 = await generateImageAsync({ projectRoot }, {
    src: srcIcon,
    width: 512,
    height: 512,
    resizeMode: 'contain',
    backgroundColor: '#FFFFFF',
  });
  fs.writeFileSync(path.join(outputDir, 'icon-maskable-512.png'), maskable512.source);
  console.log('Created: public/icons/icon-maskable-512.png (512x512)');

  console.log('All PWA icons generated successfully.');
}

main().catch((err) => {
  console.error('Failed to generate PWA icons:', err);
  process.exit(1);
});
