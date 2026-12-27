import {botWebhook,botDraft,miniCheckout,miniProfile,miniWorkshop} from '../../server/bot-runtime.mjs';
const routes=new Map(Object.entries({webhook:botWebhook,draft:botDraft,checkout:miniCheckout,profile:miniProfile,workshop:miniWorkshop}));
export default (req,ctx)=>{const fn=routes.get(ctx.params.action);return fn?fn(req,ctx):new Response(null,{status:404})};
export const config={path:'/api/telegram/:action'};