export {initializeApp} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
export {getAuth, onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, sendPasswordResetEmail, signOut, deleteUser, EmailAuthProvider,
  reauthenticateWithCredential, reauthenticateWithPopup} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
export {initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, setDoc, deleteDoc,
  getDocs, getDocsFromServer, onSnapshot, writeBatch, waitForPendingWrites, terminate,
  clearIndexedDbPersistence} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
