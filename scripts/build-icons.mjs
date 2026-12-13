import {createRequire} from 'node:module';
import {readFileSync, writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const require=createRequire(import.meta.url);
const sharp=require('sharp');
const manifest=require('../extension/manifest.json');
const master=readFileSync(new URL('../brand/clearbrowse.svg',import.meta.url));
const check=process.argv.includes('--check');
const icons={...manifest.icons,...manifest.action.default_icon};

// Render once at 8x, then downsample each PNG directly from the master.
const source=await sharp(master,{density:576}).png().toBuffer();
for (const [key,file] of Object.entries(icons)) {
  const size=Number(key);
  const image=sharp(source);
  // Drop the 2-unit outer margin on small toolbar icons.
  if (size<=24) image.trim({threshold:0});
  const png=await image.resize(size,size).png({compressionLevel:9}).toBuffer();
  const path=new URL('../extension/'+file,import.meta.url);
  if (check) assert(readFileSync(path).equals(png),file+' differs from the SVG');
  else writeFileSync(path,png);
}
console.log(check?'Checked':'Generated',Object.values(icons).join(', '));
