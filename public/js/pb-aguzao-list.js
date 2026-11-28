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

  function add(names, note = '') {
    const items = read();
    let count = 0;
    for (const raw of names) {
      const name = raw.trim().replace(/\s+/g,' ').slice(0,100);
      if (!name || items.length>=100) continue;
      if (items.some(item=>item.name.toLowerCase()===name.toLowerCase() && item.note===note)) continue;
      items.push({name,note,checked:false});
      count++;
    }
    write(items);
    return count;
  }

  window.pbAguzaoList = {read,write,add,key};
})();
