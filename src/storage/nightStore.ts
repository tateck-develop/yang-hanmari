import type { Night } from '../core/night/session'
import type { Friend } from '../core/sheep/population'

function result<T>(req:IDBRequest<T>):Promise<T>{
  return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})
}
export async function openNightStore(name:string) {
  const request=indexedDB.open(name,1)
  request.onupgradeneeded=()=>{
    for(const table of ['activeSession','nights','sheep','encounters','memos'])
      request.result.createObjectStore(table)
  }
  const db=await result(request)
  function read<T>(table:string,key:IDBValidKey){return result<T>(db.transaction(table).objectStore(table).get(key))}
  function all<T>(table:string){return result<T[]>(db.transaction(table).objectStore(table).getAll())}
  return {
    active:()=>read<Night|undefined>('activeSession','current'), nights:()=>all<Night>('nights'), friends:()=>all<Friend>('sheep'),
    async save(n:Night) {
      const tx=db.transaction(['activeSession','nights','sheep','encounters'],'readwrite')
      const done=new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error??Error('기록 저장 중단'))})
      try {
        tx.objectStore('activeSession').put(n,'current')
        if(n.ending)tx.objectStore('nights').put(n,n.id)
        function encounter(s:Night['population']['animals'][number], countedAt:number|null) {
          tx.objectStore('encounters').put({night:n.id,sheep:s,countedAt},s.encounter)
          if(s.friend)tx.objectStore('sheep').put(s.friend,s.id)
        }
        n.population.animals.forEach(s=>encounter(s,null))
        n.population.counted.forEach(({sheep,countedAt})=>encounter(sheep,countedAt))
      } catch(error) {tx.abort();return done.catch(()=>{throw error})}
      return done
    },
    close:()=>db.close(),
  }
}
