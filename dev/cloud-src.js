// Thin wrapper over Firebase. Bundled into site/cloud.js (see README).
import {initializeApp} from 'firebase/app';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendPasswordResetEmail,signOut,connectAuthEmulator} from 'firebase/auth';
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,doc,collection,getDoc,getDocs,setDoc,deleteDoc,onSnapshot,terminate,clearIndexedDbPersistence,connectFirestoreEmulator} from 'firebase/firestore';
import {firebaseConfig,emulator} from './config.js';
const app=initializeApp(firebaseConfig),auth=getAuth(app);
const db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
if(emulator){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(db,'127.0.0.1',8085)}
export const onUser=f=>onAuthStateChanged(auth,f);
export const signIn=(e,p)=>signInWithEmailAndPassword(auth,e,p);
export const signUp=(e,p)=>createUserWithEmailAndPassword(auth,e,p);
export const reset=e=>sendPasswordResetEmail(auth,e);
export const read=async p=>{const s=await getDoc(doc(db,p));return s.exists()?s.data():null};
export const list=async p=>(await getDocs(collection(db,p))).docs.map(d=>({id:d.id,...d.data()}));
export const create=(p,d)=>setDoc(doc(db,p),d);
export const write=(p,d)=>setDoc(doc(db,p),d,{merge:true});
export const remove=p=>deleteDoc(doc(db,p));
export const watch=(p,next,err)=>onSnapshot(doc(db,p),{includeMetadataChanges:true},s=>next(s.data(),s.metadata.fromCache),err);
// Signing out also clears the copy kept on this device.
export const leave=async()=>{await signOut(auth);await terminate(db);await clearIndexedDbPersistence(db).catch(()=>{})};
