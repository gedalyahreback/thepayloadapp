import {readFileSync} from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
import test from "node:test";
const source = readFileSync(process.env.PAYLOAD_CLIENT_FILE || "public/tracker/payload-directory.js","utf8");
const extract=(start,end)=>{const a=source.indexOf(start),b=source.indexOf(end,a);assert(a>=0&&b>a);return source.slice(a,b)};
const validator=extract("function validDirectory(","function directoryStatus(");
const countries=extract("const countryCodes = [","const countries = ");
const refresh=extract("async function refreshDirectory()","window.refreshPayloadDirectory");
const company={id:"attis-aviation",name:"Attis Aviation",country:"IL",category:"Drones",origin:"",summary:"",ownership:"",website:"",coverage:"",funding:null,employees:null,investors:[],founders:[],customers:[],offices:[],products:[],sources:[]};
const feed={schemaVersion:1,revision:37,companies:[company]};
function harness(data=feed,{offline=false,quota=false}={}){
 let writes=0,applied=36,status="",requests=0;
 const context=vm.createContext({console:{info(){},warn(){}}, navigator:{onLine:!offline},location:{hostname:"appassets.androidplatform.net",hash:""},window:{dispatchEvent(){}},Event:class{},AbortController,setTimeout,clearTimeout,Date,JSON,Error,directoryRevision:36,directoryBusy:false,directoryChecked:"",directoryCacheKey:"test",directoryFeed:"/api/directory",$:()=>({disabled:false}),directoryStatus:s=>status=s,applyDirectory:f=>{applied=f.revision;context.directoryRevision=f.revision},localStorage:{setItem(){if(quota)throw new Error("quota");writes++}},fetch:async()=>{requests++;return {ok:true,text:async()=>JSON.stringify(data)}}});
 vm.runInContext(countries+validator+refresh,context);
 return {context,run:()=>vm.runInContext("refreshDirectory()",context),results:()=>({writes,applied,status,requests})};
}
test("valid feed and duplicate rejection",()=>{const h=harness();assert(h.context.validDirectory(feed));assert(!h.context.validDirectory({...feed,companies:[company,company]}));assert(!h.context.validDirectory({...feed,revision:0}));});
test("valid new revision applies and persists",async()=>{const h=harness();await h.run();assert.equal(h.results().applied,37);assert.equal(h.results().writes,1)});
test("storage failure cannot prevent valid online update",async()=>{const h=harness(feed,{quota:true});await h.run();assert.equal(h.results().applied,37);assert.equal(h.results().writes,0);assert.match(h.results().status,/offline cache unavailable/)});
test("stale and invalid updates preserve current revision",async()=>{for(const data of [{...feed,revision:35},{...feed,companies:[company,company]}]){const h=harness(data);await h.run();assert.equal(h.results().applied,36);assert.equal(h.results().writes,0);assert.match(h.results().status,/Update unavailable/)}});
test("offline does not fetch or replace cache",async()=>{const h=harness(feed,{offline:true});await h.run();assert.equal(h.results().requests,0);assert.equal(h.results().applied,36)});
test("canonical feed contract", {skip:!process.env.PAYLOAD_FEED_FILE},()=>{const path=process.env.PAYLOAD_FEED_FILE;const d=JSON.parse(readFileSync(path,"utf8"));assert(harness().context.validDirectory(d));assert(d.revision>=37);assert(d.companies.some(c=>c.id==="attis-aviation"));const ids=new Set(d.companies.map(c=>c.id));for(const c of d.companies)if(c.parentCompanyId)assert(ids.has(c.parentCompanyId),"dangling parent: "+c.id)});
