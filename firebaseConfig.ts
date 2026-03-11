import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyAx2pvBNlqKn2YoJDPBD4kcO182HW6j8w4",
  authDomain: "sashan-1730060718.firebaseapp.com",
  projectId: "sashan-1730060718",
  storageBucket: "sashan-1730060718.firebasestorage.app",
  messagingSenderId: "255351593271",
  appId: "1:255351593271:web:f721a0614f699667a8e2b2",
  measurementId: "G-H0EPJS223C",
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
