import assert from "node:assert/strict";
import { test } from "node:test";

const base=process.env.SHOWROOM_WEB_TEST_URL;
test("Trek gallery loads the public showroom originals without a transformation service",{skip:!base},async()=>{
  const response=await fetch(new URL("/vehicule/trek/precaliber-20-7sp?univers=velo&moneda=RON",base));
  assert.equal(response.status,200);
  const html=(await response.text()).split('class="vd-gallery"')[1]?.split('class="shop-gallery-dialog"')[0];
  assert.ok(html);
  const images=[...html.matchAll(/<img\b[^>]*?\bsrc="([^"]+)"/g)].map(match=>match[1]);
  assert.ok(images.length>=4);
  assert.doesNotMatch(html,/_next\/image\?url=%2Fassets%2Fshowroom/i);
  const originals=new Set(images.filter(src=>src.startsWith("/assets/showroom/")));
  assert.ok(originals.size>=3);
  for(const src of originals){
    const image=await fetch(new URL(src,base));
    assert.equal(image.status,200,src);
    assert.match(image.headers.get("content-type"),/^image\//);
    assert.ok((await image.arrayBuffer()).byteLength>0);
  }
});

test("Web serves images directly outside the showroom too", { skip: !base }, async () => {
  const response = await fetch(new URL("/", base));
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<img\b/);
  assert.doesNotMatch(html, /\/_next\/image\?/i);
});
