export const statuses={new:'Новая',accepted:'Обсуждение',agreed:'Согласована',working:'Изготовление',ready:'Готова',done:'Завершена',cancelled:'Отменена'};
export const transitions={new:['accepted','cancelled'],accepted:['agreed','working','cancelled'],agreed:['working','accepted','cancelled'],working:['ready','done','accepted','cancelled'],ready:['done','working','cancelled'],done:[],cancelled:['accepted']};
export const fail=(status,message)=>Object.assign(Error(message),{status});
export const orderId=v=>typeof v==='string'&&/^[a-f0-9]{16}$/.test(v);
export function checkedText(v,max){if(typeof v!=='string'||v.length>max)throw fail(400,'Проверьте длину поля.');return v.trim()}
export function validatePatch(b,o){
 const p={};if(!b||typeof b!=='object'||Array.isArray(b))throw fail(400,'Некорректные изменения.');
 if(Object.keys(b).some(k=>!['status','agreedPrice','dueDate','masterNote','masterArchived'].includes(k)))throw fail(400,'Неизвестное поле.');
 if('status'in b){if(b.status!==o.status&&!transitions[o.status]?.includes(b.status))throw fail(409,'Этот переход недоступен. Обновите заявку.');p.status=b.status}
 if('agreedPrice'in b){if(b.agreedPrice!==null&&(!Number.isSafeInteger(b.agreedPrice)||b.agreedPrice<0||b.agreedPrice>100000000))throw fail(400,'Укажите стоимость в целых рублях.');p.agreedPrice=b.agreedPrice}
 if('dueDate'in b){const v=checkedText(b.dueDate,10);if(v&&(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v))throw fail(400,'Проверьте дату.');p.dueDate=v}
 if('masterNote'in b)p.masterNote=checkedText(b.masterNote,2000);
 if('masterArchived'in b){if(typeof b.masterArchived!=='boolean')throw fail(400,'Некорректное действие.');p.masterArchived=b.masterArchived;if(p.masterArchived&&!['done','cancelled'].includes(o.status))p.status='cancelled'}return p
}
