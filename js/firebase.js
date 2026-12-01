// ==============================
// IMPORTAR SERVICIOS DE FIREBASE
// ==============================

import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

import {
    getAuth,
    setPersistence,
    inMemoryPersistence
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";


// ==============================
// CONFIGURACIÓN DE FIREBASE
// ==============================

const firebaseConfig = {
    apiKey: "AIzaSyBrVHbDN7AOhz15FzNxEM8EAqD59pE62Mc",
    authDomain: "amigo-secreto-marambio.firebaseapp.com",
    projectId: "amigo-secreto-marambio",
    storageBucket: "amigo-secreto-marambio.firebasestorage.app",
    messagingSenderId: "944446909982",
    appId: "1:944446909982:web:6cd8f84273a66d9be9c80f"
};


// ==============================
// APLICACIÓN PRINCIPAL
// ==============================

const app = initializeApp(firebaseConfig);

const db = getFirestore(app);

const auth = getAuth(app);


// ==============================
// APLICACIÓN SECUNDARIA
// ==============================

const appSecundaria = initializeApp(
    firebaseConfig,
    "registroParticipantes"
);

const authSecundaria = getAuth(appSecundaria);

// Evitar que la sesión secundaria quede guardada

await setPersistence(
    authSecundaria,
    inMemoryPersistence
);


// ==============================
// EXPORTAR SERVICIOS
// ==============================

export {
    app,
    db,
    auth,
    authSecundaria
};

console.log("Firebase inicializado correctamente.");