// Felles innlogging og lagring for appene. Hver bruker har sine egne data under users/<uid>/<samling>.
import config from './firebase-config.js';

export const aktiv = !!config;
const SAMLINGER = ['dart', 'prosjekter', 'ol'];

/** Gir {bruker, lager(samling), …} når det er avklart om noen er logget inn. Er innlogging ikke satt opp: null. */
export const klar = aktiv ? start() : Promise.resolve(null);
klar.catch(() => {});

async function start(){
  const tidsfrist = new Promise((_, nei) => setTimeout(() => nei(new Error('tidsavbrudd')), 12000));
  const f = await Promise.race([import('./sdk.js'), tidsfrist]);
  const app = f.initializeApp(config);
  const auth = f.getAuth(app);
  auth.languageCode = 'no';
  const db = f.initializeFirestore(app, {localCache: f.persistentLocalCache({tabManager: f.persistentMultipleTabManager()})});

  let egen = false;                        // vi endrer innloggingen selv, så siden skal ikke lastes på nytt
  let uid;
  await Promise.race([tidsfrist, new Promise(ok => f.onAuthStateChanged(auth, u => {
    if (uid === undefined) { uid = u?.uid ?? null; ok(); }
    else if (!egen && (u?.uid ?? null) !== uid) location.reload();   // byttet bruker i en annen fane
  }))]);

  const samling = navn => f.collection(db, 'users', auth.currentUser.uid, navn);
  async function rydd(id){
    for (const k of Object.keys(localStorage)) if (k.endsWith('.' + id)) localStorage.removeItem(k);
    try { await f.terminate(db); await f.clearIndexedDbPersistence(db); } catch(e){}   // går ikke hvis en annen fane er åpen
  }
  const utenReload = async fn => { egen = true; try { return await fn(); } catch(e){ egen = false; throw e; } };

  return {
    get bruker(){ return auth.currentUser; },
    lager(navn){
      const s = samling(navn);
      return {
        lagre: (id, data) => f.setDoc(f.doc(s, id), JSON.parse(JSON.stringify(data))),
        slett: id => f.deleteDoc(f.doc(s, id)),
        alle: async () => Object.fromEntries((await f.getDocs(s)).docs.map(d => [d.id, d.data()])),
        folg: (vis, feil) => f.onSnapshot(s, {includeMetadataChanges: true}, vis, feil)
      };
    },
    google: () => utenReload(() => f.signInWithPopup(auth, new f.GoogleAuthProvider())),
    loggInn: (epost, passord) => utenReload(() => f.signInWithEmailAndPassword(auth, epost, passord)),
    lagBruker: (epost, passord) => utenReload(() => f.createUserWithEmailAndPassword(auth, epost, passord)),
    glemt: epost => f.sendPasswordResetEmail(auth, epost),
    /** Sant når alt er lagret hos Firebase. Usant hvis noe fortsatt venter, for eksempel uten nett. */
    altSendt: () => Promise.race([f.waitForPendingWrites(db).then(() => true), new Promise(ok => setTimeout(ok, 4000, false))]),
    loggUt: () => utenReload(async () => { const id = auth.currentUser.uid; await f.signOut(auth); await rydd(id); }),
    harPassord: () => auth.currentUser.providerData.some(p => p.providerId === 'password'),
    /** Sletter først alle dataene og så selve brukeren. */
    slettKonto: passord => utenReload(async () => {
      const u = auth.currentUser;
      if (passord != null) await f.reauthenticateWithCredential(u, f.EmailAuthProvider.credential(u.email, passord));
      else await f.reauthenticateWithPopup(u, new f.GoogleAuthProvider());
      for (const navn of SAMLINGER) {
        let docs;
        try { docs = (await f.getDocsFromServer(samling(navn))).docs; }
        catch(e){ if (navn === 'ol' && e?.code === 'permission-denied') continue; throw e; }   // reglene er ikke åpnet for øl ennå, så der ligger det ingenting
        for (let i = 0; i < docs.length; i += 400) {
          const b = f.writeBatch(db);
          docs.slice(i, i + 400).forEach(d => b.delete(d.ref));
          await b.commit();
        }
      }
      const id = u.uid;
      await f.deleteUser(u);
      await rydd(id);
    })
  };
}
