const firebaseConfig = {
  apiKey: "AIzaSyBCuBC-orUcZ5iFHoF3sz9WhNRbKVxWoAM",
  authDomain: "https://firebaseapp.com",
  projectId: "smart-archive-32662",
  storageBucket: "smart-archive-32662.firebasestorage.app",
  messagingSenderId: "353622969889",
  appId: "1:353622969889:web:2785e53395be86fa651d60"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
