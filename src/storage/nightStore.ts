import type { Night } from '../core/night/session'
import type { Friend } from '../core/sheep/population'
import type {Memo,MemoChange} from '../core/night/memo'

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
    memos:()=>all<Memo>('memos'),
    async saveDraft(n:Night){
      const drafts={...n.drafts},activity=n.lastActivity
      const tx=db.transaction('activeSession','readwrite')
      const table=tx.objectStore('activeSession'),request=table.get('current')
      request.onsuccess=()=>{
        const saved:Night|undefined=request.result
        if(saved?.id!==n.id || saved.phase!=='active'){tx.abort();return}
        table.put({...saved,drafts,lastActivity:activity},'current')
      }
      return new Promise<void>((resolve,reject)=>{
        tx.oncomplete=()=>resolve()
        tx.onabort=()=>reject(tx.error??Error('초안 저장 중단'))
      })
    },
    async save(n:Night,change?:MemoChange,archive?:Night) {
      const tables=['activeSession','nights','sheep','encounters']
      if(change)tables.push('memos')
      const tx=db.transaction(tables,'readwrite')
      const done=new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error??Error('기록 저장 중단'))})
      try {
        tx.objectStore('activeSession').put(n,'current')
        if(n.ending)tx.objectStore('nights').put(n,n.id)
        else if(archive)tx.objectStore('nights').put(archive,n.id)
        if(change){
          const memos=tx.objectStore('memos')
          if(change.memo)memos.put(change.memo,change.id)
          else memos.delete(change.id)
        }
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
