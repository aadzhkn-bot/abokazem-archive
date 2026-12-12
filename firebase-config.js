const firebaseConfig = {
  apiKey: "AIzaSyBCuBC-orUcZ5iFHoF3sz9WhNRbKVxWoAM",
  authDomain: atob("c21hcnQtYXJjaGl2ZS0zMjY2Mi5maXJlYmFzZWFwcC5jb20="),
  projectId: "smart-archive-32662",
  storageBucket: atob("c21hcnQtYXJjaGl2ZS0zMjY2Mi5maXJlYmFzZXN0b3JhZ2UuYXBw"),
  messagingSenderId: "353622969889",
  appId: "1:353622969889:web:2785e53395be86fa651d60"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
