import {useState,useRef} from 'react'
import type {Settings} from '../../core/night/session'
import {Dialog} from './Dialog'
import {SettingsForm} from './SettingsForm'
import {NightIcon} from './NightIcon'

const categories={sleep:'나의 수면 시간',sound:'소리',display:'화면 및 효과',data:'데이터 관리'} as const
type Category=keyof typeof categories
export function Preferences({settings:s,save,close}:{settings:Settings;save:(s:Settings)=>void;close:()=>void}){
  const [page,setPage]=useState<Category>('sleep'),[detail,setDetail]=useState(false)
  const heading=useRef<HTMLHeadingElement>(null),nav=useRef<HTMLElement>(null)
  function select(k:Category){setPage(k);setDetail(true);requestAnimationFrame(()=>heading.current?.focus())}
  return <Dialog title="환경 설정" close={close}>
    <div className={'preferences '+(detail?'show-detail':'')}>
      <nav aria-label="설정 카테고리" ref={nav}><div className="pref-art" aria-hidden="true"/>
        {(Object.keys(categories) as Category[]).map(k=><button key={k} aria-current={page===k?'page':undefined} onClick={()=>select(k)}>
          <NightIcon name={k}/>{categories[k]}<span aria-hidden="true">›</span></button>)}</nav>
      <section className="pref-detail">
        <button className="pref-back" onClick={()=>{setDetail(false);requestAnimationFrame(()=>nav.current?.querySelector<HTMLElement>('[aria-current]')?.focus())}}>‹ 카테고리</button>
        <h3 ref={heading} tabIndex={-1}><NightIcon name={page}/>{categories[page]}</h3>
        {page==='sleep' && <SettingsForm initial={s} submit={save} auto/>}
        {page==='sound' && (['bgm','sfx'] as const).map(key=>{
          const vol=key==='bgm'?'bgmVolume':'sfxVolume',label=key==='bgm'?'배경음':'효과음'
          return <fieldset key={key}><legend>{label}</legend>
            <label>{label} 재생<input type="checkbox" checked={s[key]} onChange={e=>save({...s,[key]:e.target.checked})}/></label>
            <label>{label} 볼륨 <input type="range" min="0" max="100" disabled={!s[key]} value={s[vol]} onChange={e=>save({...s,[vol]:Number(e.target.value)})}/><output>{s[vol]}%</output></label></fieldset>
        })}
        {page==='display' && <fieldset><legend>들판 효과</legend><label>모션 효과<select value={s.minimal?'minimal':'normal'} onChange={e=>save({...s,minimal:e.target.value==='minimal'})}>
          <option value="normal">기본</option><option value="minimal">최소화</option></select></label>
          <label>별똥별 효과<input type="checkbox" checked={s.meteors} onChange={e=>save({...s,meteors:e.target.checked})}/></label></fieldset>}
        {page==='data' && <fieldset><legend>기기에 저장한 기록</legend>{['데이터 백업','데이터 복원','전체 데이터 초기화'].map(label=><button disabled key={label}>{label} · 개발 예정</button>)}</fieldset>}
      </section>
    </div>
  </Dialog>
}
