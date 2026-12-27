import {retryDelivery} from '../../server/bot-runtime.mjs';
export default async()=>{await retryDelivery();return new Response(null,{status:204})};
export const config={schedule:'*/10 * * * *'};
