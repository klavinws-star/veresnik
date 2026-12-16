import {S3Client,GetObjectCommand,PutObjectCommand} from '@aws-sdk/client-s3';
const {bucket:c,passwordHash,session,origin}=JSON.parse(process.env.VERESNIK_CONFIG);
process.env.VERESNIK_PASSWORD_HASH=passwordHash;
process.env.VERESNIK_SESSION_SECRET=session;
export const base=origin;
const client=new S3Client({endpoint:c.endpoint,region:c.region,credentials:{accessKeyId:c.accessKeyId,secretAccessKey:c.secretAccessKey},requestChecksumCalculation:'WHEN_REQUIRED',responseChecksumValidation:'WHEN_REQUIRED',maxAttempts:3});
const cache=new Map();
export function getStore({name}){
 const ref=k=>({Bucket:c.bucketName,Key:name+'/'+k});
 const read=async(k,{type,fresh=false}={})=>{
  const key=name+'/'+k,hit=cache.get(key);
  if(!fresh&&hit&&hit.until>Date.now())return hit.value;
  try{
   const data=await client.send(new GetObjectCommand(ref(k)),{abortSignal:AbortSignal.timeout(15000)});
   const buf=await data.Body.transformToByteArray();
   const value={data:type==='json'?JSON.parse(Buffer.from(buf).toString()):buf,etag:data.ETag};
   if(k==='current'||k==='contacts')cache.set(key,{until:Date.now()+30000,value});
   return value;
  }catch(e){
   if(e.name==='NoSuchKey'||e.$metadata?.httpStatusCode===404){
    if(k==='current'||k==='contacts')cache.set(key,{until:Date.now()+30000,value:null});
    return null;
   }
   throw e;
  }
 };
 const put=async(k,v,opts={})=>{
  const body=Buffer.from(v);
  const key=name+'/'+k;
  try{
   let out=await client.send(new PutObjectCommand({...ref(k),Body:body,ContentLength:body.length,...opts.onlyIfNew?{IfNoneMatch:'*'}:{},...opts.onlyIfMatch?{IfMatch:opts.onlyIfMatch}:{}}),{abortSignal:AbortSignal.timeout(25000)});
   return {modified:true,etag:out.ETag}
  }catch(e){if([409,412].includes(e.$metadata?.httpStatusCode))return {modified:false};throw e}
  finally{cache.delete(key)}
 };
 return {getWithMetadata:(k,o={})=>read(k,{...o,fresh:true}),get:async(...a)=>(await read(...a))?.data??null,set:put,setJSON:(k,v,o)=>put(k,JSON.stringify(v),o)}
}