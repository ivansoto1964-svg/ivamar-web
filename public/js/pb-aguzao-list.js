(() => {
  const key = 'pb-aguzao-list-v1';
  let memory = [];

  function read() {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(value)) return value.filter(item=>item && typeof item.name==='string').slice(0,100);
    } catch {}
    return memory.slice();
  }

  function write(items) {
    memory = items;
    try { localStorage.setItem(key,JSON.stringify(items)); } catch {}
  }

  function addWithDetails(names, note = '') {
    const items = read();
    const result = {added:0,existing:0,overLimit:0};
    for (const raw of names) {
      const name = raw.trim().replace(/\s+/g,' ').slice(0,100);
      if (!name) continue;
      if (items.some(item=>item.name.toLowerCase()===name.toLowerCase() && item.note===note)) {
        result.existing++;
        continue;
      }
      if (items.length>=100) {
        result.overLimit++;
        continue;
      }
      items.push({name,note,checked:false});
      result.added++;
    }
    write(items);
    return result;
  }

  function add(names, note) {
    return addWithDetails(names,note).added;
  }

  window.pbAguzaoList = {read,write,add,addWithDetails,key};
})();
