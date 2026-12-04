import type { Night } from '../../core/night/session'
import type { Population } from '../../core/sheep/population'

export interface NightField {
  record:Night
  world:Population
  now():number
  enabled():boolean
  name(id:string):void
  openMemo(id:string):void
  hold(id:string):void
  meteors():boolean
  greet():void
}
