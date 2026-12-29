'use strict';
window.SiteCopy = (() => {
  const groups = window.WorkshopFields;
  const fields = groups.flatMap(group => group.fields);
  function bind(field) {
    const {selector, index} = field;
    if(selector.startsWith('pair:')) {
      const [,item,key] = selector.split(':');
      const source = window.WorkshopComparison[item];
      return {defaultValue:source[key],write(value) {
        source[key]=value;
        if(document.querySelector('[data-compare][aria-pressed=true]')?.dataset.compare===item) {
          const id = {name:'comparisonName',before:'comparisonBeforeCopy',after:'comparisonAfterCopy'}[key];
          document.getElementById(id).textContent=value;
        }
      }};
    }
    const node = document.querySelectorAll(selector.replace(/(@|#tail)$/,''))[index];
    if(!node) throw Error(selector);
    if(selector.endsWith('@')) return {defaultValue:node.placeholder,write(value){node.placeholder=value;}};
    const nodes = [...node.childNodes].filter(n=>n.nodeType===3 && /[А-Яа-яЁёA-Za-z]/.test(n.data));
    if(!nodes.length) throw Error(selector);
    const parts = selector.endsWith('#tail') ? nodes.slice(-1) :
      node.querySelector('.contact-bag') ? nodes.slice(0,1) : nodes;
    const original=parts.map(n=>n.data);
    const defaultValue=original.map(s=>s.trim()).join('\n');
    const mirror = field.key.startsWith('benefit.ticker') ? document.querySelectorAll('.ribbon-track>div:nth-child(2)>span')[index] : null;
    const breaks=[...node.children].filter(b=>b.tagName==='BR' && parts.some(n=>n.previousSibling===b));
    return {defaultValue,write(value) {
      const lines=value.split('\n');
      parts.forEach((n,i)=>{
        const line=i===parts.length-1 ? lines.slice(i).join(' ') : lines[i]||'';
        const next=value===defaultValue ? original[i] : original[i].match(/^\s*/)[0]+line+original[i].match(/\s*$/)[0];
        if(n.data!==next)n.data=next;
      });
      breaks.forEach((br,i)=>br.hidden=i>=lines.length-1);
      if(mirror) mirror.textContent=value;
    }};
  }
  for(const field of fields) {
    try{Object.assign(field,bind(field));}
    catch {console.warn('Пропущено поле',field.key);}
  }
  function apply(values={}) {
    for(const f of fields) if(f.write) f.write(typeof values[f.key]==='string' ? values[f.key] : f.defaultValue);
  }
  apply(CatalogCloud.texts);
  return {groups, fields,apply};
})();
