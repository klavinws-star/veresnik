import {getStore} from '../store.mjs';
import {createEditorAccess} from './editor-access.mjs';
export const editorAccess=createEditorAccess({store:getStore({name:'veresnik-bot-v1'}),token:process.env.BOT_TOKEN||''});
