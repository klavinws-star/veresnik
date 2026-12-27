import {getStore as openStore} from '@netlify/blobs';
export const base='https://veresnik.netlify.app';
// Warm functions can outlive the request-scoped Blobs credentials.
export function getStore(options){
 const methods=['get','set','setJSON','getWithMetadata','delete','list'];
 return Object.fromEntries(methods.map(method=>[method,(...args)=>openStore(options)[method](...args)]));
}
