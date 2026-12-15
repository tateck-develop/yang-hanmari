import {defaults,readSettings} from '../core/night/session.ts'

export const settingsKey=(lab:boolean)=>lab?'sheep.validation.settings.v1':'sheep.settings.v1'

export function loadSettings(storage:Pick<Storage,'getItem'|'setItem'>,lab=false){
  const key=settingsKey(lab)
  const value=storage.getItem(key)
  if(value===null){
    if(!lab)storage.setItem(key,JSON.stringify(defaults))
    return {...defaults}
  }
  let parsed:unknown
  try{parsed=JSON.parse(value)}catch{return {...defaults}}
  return readSettings(parsed)
}
