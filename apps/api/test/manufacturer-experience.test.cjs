const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {experience,checkExperience,projectExperience}=require('../dist/modules/vehicles/manufacturer-experience');
const {externalResource}=require('../dist/modules/website/manufacturer-documents');
const id=randomUUID(),photo=randomUUID(),variantId=randomUUID(),evidence='https://example.org/technical';
const model={id,name:'Model',slug:'model',universe:'velo',years:[2026],variants:[{id:variantId,year:2026,label:'A'}],photo};
function fixture(){
  return experience.parse({history:'',historyUrl:null,philosophy:'',philosophyUrl:null,photo,historyPhoto:null,crop:true,cards:[],articles:[],intro:'Intro',
    technologies:[{id:randomUUID(),universe:'velo',name:'Frame',category:'Material',position:1,summary:'Summary',explanation:'Explanation',
      principle:'Principle',benefits:'Benefits',limitations:'Limits',source:evidence,edition:'2026',checked:'2026-01-01',state:'published',
      photo,alt:'Model',focus:'frame',diagram:null,caption:'',links:[{modelId:id,year:2026,variantId,evidence,condition:'A',state:'published'}]}]});
}
test('published technology requires exact live catalogue references and excludes evidence',()=>{
  const data=fixture();
  checkExperience(data,[model],['velo']);
  const view=projectExperience(data,[model],'velo');
  assert.equal(view.technologies[0].models[0].configuration,'A');
  assert.ok(!JSON.stringify(view).includes(evidence));
  assert.equal(projectExperience(data,[],'velo').technologies[0].models.length,0);
  assert.equal(projectExperience(data,[],'velo').photo,undefined);
  assert.equal(projectExperience(data,[model],'snow').technologies.length,0);
  data.technologies[0].links[0].year=2025;
  assert.throws(()=>checkExperience(data,[model],['velo']));
  assert.equal(projectExperience(data,[model],'velo').technologies[0].models.length,0);
});
test('draft, incomplete and duplicate claims cannot reach public cards',()=>{
  const data=fixture(),t=data.technologies[0];
  t.links.push({...t.links[0]});
  assert.throws(()=>checkExperience(data,[model],['velo']));
  t.links.pop();
  t.links[0].state='draft';
  assert.equal(projectExperience(data,[model],'velo').technologies[0].models.length,0);
  for(const state of ['draft','verified','published']){
    t.state=state;t.source=null;
    assert.equal(projectExperience(data,[model],'velo').technologies.length,0);
  }
  assert.throws(()=>checkExperience(data,[model],['velo']));
});
test('public external documents reject unsafe URLs',()=>{
  for(const input of [null,'javascript:alert(1)','http://example.com','https://user@example.org','https://127.0.0.1/','https://[::1]','https://dev.local'])assert.equal(externalResource(input),undefined);
  assert.equal(externalResource(evidence),evidence);
});
