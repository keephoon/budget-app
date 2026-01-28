import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

// 🔥 여기에 아까 복사한 firebaseConfig 붙여넣기!
const firebaseConfig = {
  apiKey: "AIzaSyAJMAk2ZFWgWgBeRWaG7DfOriG9uire4x4",
  authDomain: "bud-proj.firebaseapp.com",
  projectId: "bud-proj",
  storageBucket: "bud-proj.firebasestorage.app",
  messagingSenderId: "322384493585",
  appId: "1:322384493585:web:b844d38bcf71055a3d05b0",
  measurementId: "G-TY04X9EM2G"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
