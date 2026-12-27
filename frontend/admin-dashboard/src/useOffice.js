import {useEffect,useState} from 'react'
import api from './api'

// Keep the last successful snapshot while refreshing. Never expose another tab's records.
export default function useOffice(view,revision){
  const [data,setData] = useState(null)
  const [failure,setFailure] = useState(false)
  useEffect(()=>{
    function check(event){
      if (event.persisted || event.key==='srgec.session') location.replace('/')
    }
    window.addEventListener('storage',check)
    window.addEventListener('pageshow',check)
    const control = new AbortController()
    let timer,expiry,verified=false
    async function load(){
      try {
        if(!verified){
          const session = await api('auth/session',null,control.signal)
          if(control.signal.aborted) return
          if(session?.role!=='admin') return location.replace('/')
          verified=true
        }
        const start = Date.now()
        const [fleet,records] = await Promise.all(['fleet','admin/records?view='+view].map(p=>api(p,null,control.signal)))
        if(control.signal.aborted) return
        if(fleet.role!=='admin') return location.replace('/')
        clearTimeout(expiry)
        function update(){
          const elapsed = Date.now()-start
          let next = Infinity
          const buses = fleet.buses.map(b=>{
            if(!b.location) return b
            if(b.remainingMs<=elapsed) return {...b,status:'Offline',location:null}
            next = Math.min(next,b.remainingMs-elapsed)
            return b
          })
          setData({...fleet,buses,records,view})
          if(Number.isFinite(next)) expiry = setTimeout(update,next)
        }
        update()
        setFailure(false)
      } catch {
        if(control.signal.aborted) return
        setFailure(true)
      }
      timer = setTimeout(load,5000)
    }
    load()
    return ()=>{
      control.abort()
      clearTimeout(timer)
      clearTimeout(expiry)
      window.removeEventListener('storage',check)
      window.removeEventListener('pageshow',check)
    }
  },[revision,view])
  return {data:data?.view===view ? data : null, failure}
}
