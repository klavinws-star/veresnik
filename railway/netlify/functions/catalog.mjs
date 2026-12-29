import {editorAccess} from '../../server/editor-access-live.mjs';
import {getStore} from '../../store.mjs';
import seed from '../../server/seed.json' with {type:'json'};
import {json,fail,guard,body,publish} from '../../server/core.mjs';
export default async(req)=>{try{const store=getStore({name:'veresnik-catalog-v1',consistency:'strong'});
 if(req.method==='GET'){return json(await store.get('current',{type:'json'})||seed);}
 if(req.method!=='PUT')return fail('Метод не поддерживается.',405);
 const denied=await editorAccess.protect(req);if(denied)return denied;const input=await body(req);const result=await publish(store,seed,input.products,input.revision,input.texts);
 if(result.conflict)return fail('Каталог уже изменён на другом устройстве. Скачайте свой черновик, затем загрузите актуальную версию.',409);
 return json(result.catalog);
 }catch(e){console.error('catalog',e.message);return fail('Не удалось сохранить или загрузить каталог. '+(e.message?.startsWith('Проверьте')?e.message:'Повторите попытку; ваши правки остаются в форме.'),500);}};
export const config={path:'/api/catalog'};
