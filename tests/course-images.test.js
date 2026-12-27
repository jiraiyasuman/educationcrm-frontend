import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {API_ORIGIN} from '../js/config.js';
import {imageUrl,courseFallbackUrl,courseImageSources} from '../js/course-images.js';
const asset=(url,file)=>assert(new URL(url).pathname.endsWith('/assets/'+file),url);
test('production uploads, relative URLs, and legacy loopback remap to configured backend',()=>{
  for(const value of ['/uploads/abc-123.png','uploads/abc-123.png',API_ORIGIN+'/uploads/abc-123.png','http://localhost:8081/uploads/abc-123.png','http://127.0.0.1:8081/uploads/abc-123.png']){
    assert.equal(imageUrl(value),API_ORIGIN+'/uploads/abc-123.png');
  }
  asset(imageUrl('corejava.jpg'),'uploads/corejava.jpg');
  asset(imageUrl('../assets/uploads/android.png'),'uploads/android.png');
});
test('outdated UUID and missing image use course title, then generic image',()=>{
  const names=[
    ['advance java','advancejava.jpg'],['Android','android.png'],['Core Java','corejava.jpg'],
    ['DSA Java','arraycollections.jpg'],['python','python.png'],
    ['Springboot and microservices','springboot.jpg']
  ];
  for(const [name,file] of names){
    const sources=courseImageSources('/uploads/abc-123.png',name);
    assert.equal(sources[0],API_ORIGIN+'/uploads/abc-123.png');
    asset(sources[1],'uploads/'+file);
    asset(courseImageSources(null,name)[0],'uploads/'+file);
    assert(existsSync(fileURLToPath(courseFallbackUrl(name))));
  }
  const unknown=courseImageSources('', 'Unknown course');
  assert.equal(unknown.length,1);
  asset(unknown[0],'images/banner.jpg');
  assert(existsSync(fileURLToPath(unknown[0])));
});
test('filename fallback preserves existing course-specific bundled photo',()=>{
  const sources=courseImageSources('/uploads/android.png','Android');
  assert.equal(sources.length,3);
  asset(sources[1],'uploads/android.png');
  assert.equal(new Set(sources).size,sources.length);
});
test('untrusted URL, scripts, encoded path and query do not become remote image requests',()=>{
  for(const value of ['https://other.example/uploads/a.png','javascript:alert(1)','//other.example/uploads/a.png','/uploads/a.png?token=bad','/uploads/a%2Fb.png','/uploads/a.svg','http://localhost:5500/uploads/a.png']){
    assert.equal(imageUrl(value),'',value);
    asset(courseImageSources(value,'Python')[0],'uploads/python.png');
  }
});
test('shared image renderer advances on errors and preserves successful custom upload',async()=>{
  const {img}=await import('../js/ui.js');
  // Minimal DOM double: enough to exercise the actual shared renderer and its handlers.
  class Element {
    constructor(tag){this.tagName=tag;this.listeners={};this.attrs={};this.children=[];}
    setAttribute(k,v){this.attrs[k]=v;}
    addEventListener(k,fn){this.listeners[k]=fn;}
    append(child){this.children.push(child);}
    replaceWith(node){this.replacement=node;}
    fail(){this.listeners.error();}
  }
  const oldDoc=globalThis.document, oldNode=globalThis.Node;
  globalThis.Node=Element;
  globalThis.document={createElement:t=>new Element(t),createTextNode:s=>s};
  try{
    const picture=img('/uploads/custom-uuid.png','Core Java');
    assert.equal(picture.src,API_ORIGIN+'/uploads/custom-uuid.png');
    assert.equal(picture.replacement,undefined);
    picture.fail();
    asset(picture.src,'uploads/corejava.jpg');
    picture.fail();
    asset(picture.src,'images/banner.jpg');
    picture.fail();
    assert.equal(picture.replacement.tagName,'div');
    const missing=img(null,'Android');
    asset(missing.src,'uploads/android.png');
  }finally{globalThis.document=oldDoc;globalThis.Node=oldNode;}
});
