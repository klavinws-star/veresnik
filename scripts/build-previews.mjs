import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

// Generate delivery copies only. Never change the photos used for the detail view.
export async function buildPreviews(root) {
  const assets = path.join(root, 'assets');
  const output = path.join(assets, 'previews');
  await fs.rm(output, {recursive:true,force:true});
  await fs.mkdir(output, {recursive:true});
  const cards = {}, display = {};
  const read = file => fs.readFile(path.join(root,file),'utf8');
  const write = (file,data) => fs.writeFile(path.join(root,file),data);
  const names = await fs.readdir(assets);
  const image = (data,width,height,quality) => sharp(data).autoOrient()
    .resize({width,height,fit:'inside',withoutEnlargement:true})
    .webp({quality,alphaQuality:96,effort:4,smartSubsample:true}).toBuffer();

  for (const name of names) {
    if (!/^[\w.-]+\.(webp|jpg|jpeg|png|svg)$/i.test(name)) continue;
    const source = path.join(assets,name);
    if ((await fs.stat(source)).size < 48000) continue;
    const bytes = await fs.readFile(source);
    if (name.endsWith('.svg')) {
      // Retain the original viewBox, clip paths and transparency.
      let svg = bytes.toString('utf8');
      const embedded = /data:image\/(?:png|webp);base64,[A-Za-z0-9+/=]+/g;
      for (const src of new Set(svg.match(embedded) || [])) {
        const original = Buffer.from(src.split(',')[1],'base64');
        // A wooden shelf only displays the bottom strip of its source photo.
        // Keep the full coordinate system and discard pixels outside the SVG viewport.
        const strip = name.startsWith('wood-') && svg.match(/<image width="(\d+)" height="(\d+)" href=/);
        let bitmap;
        if (strip) {
          const width = Number(strip[1]), height = Number(strip[2]);
          const top = Math.max(0, Math.min(...Array.from(svg.matchAll(/viewBox="0 (\d+) /g), m=>Number(m[1])).filter(y=>y>0),height)-1);
          const meta = await sharp(original).metadata();
          if (width !== meta.width || height !== meta.height || !top || top>=height-1) throw Error('Unexpected texture: '+name);
          bitmap = await sharp(original).extract({left:0,top,width,height:height-top}).webp({quality:87}).toBuffer();
          svg = svg.replaceAll(strip[0], '<image y="'+top+'" width="'+width+'" height="'+(height-top)+'" href=');
        } else {
          const edge = name.includes('stage') ? 612 : 512;
          bitmap = await image(original,edge,edge*2,83);
        }
        if (strip || bitmap.length < original.length) {
          svg = svg.replaceAll(src,'data:image/webp;base64,'+bitmap.toString('base64'));
        }
      }
      if (Buffer.byteLength(svg) < bytes.length) {
        cards[name] = display[name] = 'previews/'+name;
        await fs.writeFile(path.join(output,name),svg);
      }
      continue;
    }
    const card = /^(v2-|new-|idea-atelier|dolphin|clip-|poster-|[a-z-]+-poster)/.test(name);
    if (card) {
      const small = await image(bytes,480,680,82);
      if (small.length < bytes.length) {
        cards[name]='previews/card-'+name.replace(/\.webp$/, '')+'.webp';
        await fs.writeFile(path.join(assets,cards[name]),small);
      }
    }
    if (!/^(v2-(42|29|16|21|06|10|12)\.|story-|compare-|ildar-approved|approved-emblem|idea-atelier|juniper-cutout|forest-|juniper-grove|texture|glade|sun\.|mist\.|panteleev-signature)/.test(name)) continue;
    const wide = /^(forest-|texture|glade|sun\.|mist\.)/.test(name);
    const large = await image(bytes,wide ? 1500 : 800,wide ? 1550 : 1100,wide ? 78 : 82);
    if (large.length < bytes.length) {
      display[name]='previews/display-'+name.replace(/\.webp$/, '')+'.webp';
      await fs.writeFile(path.join(assets,display[name]),large);
    }
  }

  for (const file of (await fs.readdir(root)).filter(f=>f.endsWith('.css')||['index.html','mini-shop.html'].includes(f))) {
    const input=await read(file);
    const result=input.replace(/assets\/([\w.-]+\.(?:png|webp|jpe?g|svg))\b/g,
      (match,name)=> display[name] ? 'assets/'+display[name] : match);
    if (input!==result) await write(file,result);
  }
  for(const file of ['site.js','mini-shop.js']){
    const js=await read(file);
    const placeholder='const previewFiles = {};';
    if (!js.includes(placeholder)) throw Error('Missing image manifest in '+file);
    await write(file,js.replace(placeholder,'const previewFiles = '+JSON.stringify({...display,...cards})+';'));
  }
}
