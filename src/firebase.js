import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

// Firebase config kau
const firebaseConfig = {
  apiKey: "AIzaSyAT7cLeVBgBLMM_jROuows5xBsIJ1srA0",
  authDomain: "web-app-1bf48.firebaseapp.com",
  projectId: "web-app-1bf48",
  storageBucket: "web-app-1bf48.appspot.com",
  messagingSenderId: "830327545982",
  appId: "1:830327545982:web:a97db32870ad36a595382f"
};

// Init Firebase
const app = initializeApp(firebaseConfig);

// Firestore DB (INI YANG PENTING)
export const db = getFirestore(app);