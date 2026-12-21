import { deflateSync } from 'node:zlib';
import { writeFile } from 'node:fs/promises';

// Draw the Aurex mark into PNG icons without requiring an image tool.
const lines=[
  [[125,340],[200,196]],[[200,196],[265,292]],[[265,292],[331,165]],
  [[331,165],[385,340]],[[130,389],[380,389]]
];
function distance(x,y,a,b) {
  const dx=b[0]-a[0], dy=b[1]-a[1];
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));
  return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);
}
function crc32(bytes) {
  let crc=0xffffffff;
  for (const byte of bytes) {
    crc^=byte;
    for (let k=0;k<8;k++) crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  return (crc^0xffffffff)>>>0;
}
function chunk(type,data) {
  const name=Buffer.from(type), size=Buffer.alloc(4), crc=Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  crc.writeUInt32BE(crc32(Buffer.concat([name,data])));
  return Buffer.concat([size,name,data,crc]);
}
for (const size of [192,512]) {
  const raw=Buffer.alloc(size*(1+size*3));
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    let coverage=0;
    for (const oy of [.25,.75]) for (const ox of [.25,.75]) {
      const px=(x+ox)*512/size, py=(y+oy)*512/size;
      if (lines.some(([a,b])=>distance(px,py,a,b)<=16)) coverage+=.25;
    }
    const i=y*(size*3+1)+1+x*3;
    [234,182,43].forEach((c,j)=>raw[i+j]=Math.round(c*(1-coverage)+[40,32,20][j]*coverage));
  }
  const header=Buffer.alloc(13);
  header.writeUInt32BE(size,0); header.writeUInt32BE(size,4); header[8]=8; header[9]=2;
  const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),
    chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
  await writeFile(new URL('../public/icon-'+size+'.png',import.meta.url),png);
}
