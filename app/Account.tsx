'use client'
import {createContext,Fragment,useContext,useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react'
import {CircleUserRound,X} from 'lucide-react'
import {client} from '../lib/cloud'
import type {User} from '@supabase/supabase-js'

const Auth=createContext<User|null>(null)
export const useAuth=()=>useContext(Auth)
export function Session({children}:{children:ReactNode}){
 const [user,setUser]=useState<User|null>(null)
 useEffect(()=>{
   if(!client)return
   const {data}=client.auth.onAuthStateChange((_,session)=>setUser(session?.user&&!session.user.is_anonymous?session.user:null))
   return ()=>data.subscription.unsubscribe()
 },[])
 return <Auth.Provider value={user}><Fragment key={user?.id??'guest'}>{children}</Fragment></Auth.Provider>
}
export default function Account(){
 const user=useAuth(),ref=useRef<HTMLDialogElement>(null)
 const [register,toggle]=useState(false),[busy,wait]=useState(false),[message,note]=useState('')
 async function submit(e:FormEvent<HTMLFormElement>){
   e.preventDefault()
   if(!client||busy)return
   const form=e.currentTarget,inputs=new FormData(form)
   wait(true);note('')
   try{
     if(user){
       const {error}=await client.auth.signOut({scope:'local'})
       if(error)throw error
     }else{
       const credentials={email:String(inputs.get('email')).trim(),password:String(inputs.get('password'))}
       const {error,data}=register?await client.auth.signUp({...credentials,options:{emailRedirectTo:location.origin}}):await client.auth.signInWithPassword(credentials)
       if(error)throw error
       if(!data.session){
         form.reset();toggle(false);note('Check your email for a confirmation link, then log in.')
       }
     }
   }catch(err){note(err instanceof Error?err.message:'Cannot reach account service. Try again.')}
   finally{wait(false)}
 }
 const title=user?'My account':register?'Create account':'Log in'
 return <>
 <button className="accountButton" aria-label={user?'My account':'Log in'} onClick={()=>{note('');toggle(false);ref.current?.showModal()}}><CircleUserRound size={19}/><span>{user?'Account':'Log in'}</span></button>
 <dialog className="accountPanel" ref={ref} aria-labelledby="authHeading" onClose={()=>ref.current?.querySelector('form')?.reset()}>
 <button className="closeAuth" aria-label="Close account" onClick={()=>ref.current?.close()}><X size={19}/></button>
 <h2 id="authHeading">{title}</h2>
 <form onSubmit={submit}>
 {user?<><strong>{user.email}</strong><p>Saved plans and lab runs are private to this account. Save your plan before logging out.</p></>:<>
 <p>Access saved plans and research runs across devices. Guest work stays on this device. Save before switching.</p>
 {!client&&<p role="status">Cloud accounts are awaiting Supabase setup. You can still use the planner as a guest.</p>}
 <label>Email<input name="email" type="email" required autoComplete="email" disabled={!client}/></label>
 <label>Password<input name="password" type="password" minLength={register?8:1} placeholder={register?'8 or more characters':''} required autoComplete={register?'new-password':'current-password'} disabled={!client}/></label>
 </>}
 {message&&<p role="status">{message}</p>}
 <button type="submit" disabled={busy||!client}>{busy?'Please wait…':user?'Log out':title}</button>
 {!user&&<button type="button" disabled={busy} onClick={()=>{toggle(!register);note('')}}>{register?'Back to login':'Register'}</button>}
 </form></dialog></>
}
