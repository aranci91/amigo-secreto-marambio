// ==============================
// IMPORTACIONES DE FIREBASE
// ==============================

import { authSecundaria } from "./firebase.js";

import {
    signInWithEmailAndPassword,
    signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
    getFirestore,
    doc,
    getDocFromServer,
    updateDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const dbParticipante = getFirestore(authSecundaria.app);


// ==============================
// ELEMENTOS DEL HTML
// ==============================

const canvas = document.getElementById("ruleta");
const ctx = canvas.getContext("2d");

const botonGirar = document.getElementById("girar");
const inputNombre = document.getElementById("nombre");
const inputCodigo = document.getElementById("codigoAcceso");
const mensaje = document.getElementById("mensaje");

// Ventana de resultado

const modal = document.getElementById("modalResultado");
const saludo = document.getElementById("saludo");
const amigoSecreto = document.getElementById("amigoSecreto");
const cerrarModal = document.getElementById("cerrarModal");

const cajaRegalo = document.getElementById("cajaRegalo");
const contenidoResultado = document.getElementById("contenidoResultado");
const contenedorConfeti = document.getElementById("confeti");

// Ventana de alertas

const modalAlerta = document.getElementById("modalAlerta");
const iconoAlerta = document.getElementById("iconoAlerta");
const tituloAlerta = document.getElementById("tituloAlerta");
const mensajeAlerta = document.getElementById("mensajeAlerta");
const cerrarAlerta = document.getElementById("cerrarAlerta");


// ==============================
// VARIABLES DE CONTROL
// ==============================

let rotacionActual = 0;
let girando = false;

let audioContext;
let intervaloSonido;
let tiempoConfeti;

let campoEnfoqueAlerta = null;


// ==============================
// COLORES DE LA RULETA
// ==============================

const colores = [
    "#a30d26",
    "#075c39",
    "#c49422",
    "#7b1024",
    "#a30d26",
    "#075c39",
    "#c49422",
    "#075c39"
];


// ==============================
// MOSTRAR VENTANA DE ALERTA
// ==============================

function mostrarAlerta(
    tipo,
    titulo,
    texto,
    campoEnfoque = null
) {

    const iconos = {
        advertencia: "⚠️",
        error: "❌",
        informacion: "🎄",
        exito: "🎁"
    };

    modalAlerta.dataset.tipo = tipo;

    iconoAlerta.textContent =
        iconos[tipo] || "ℹ️";

    tituloAlerta.textContent = titulo;

    mensajeAlerta.textContent = texto;

    campoEnfoqueAlerta = campoEnfoque;

    if (!modalAlerta.open) {

        modalAlerta.showModal();

    }

}


// ==============================
// DIBUJAR RULETA
// ==============================

function dibujarRuleta(cantidadSegmentos = 8) {

    const centro = canvas.width / 2;
    const radio = centro - 2;

    const angulo = (2 * Math.PI) / cantidadSegmentos;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let indice = 0; indice < cantidadSegmentos; indice++) {

        const inicio = indice * angulo;
        const fin = inicio + angulo;

        ctx.beginPath();

        ctx.moveTo(centro, centro);

        ctx.arc(
            centro,
            centro,
            radio,
            inicio,
            fin
        );

        ctx.closePath();

        const degradado = ctx.createRadialGradient(
            centro,
            centro,
            40,
            centro,
            centro,
            radio
        );

        degradado.addColorStop(0, "#291008");

        degradado.addColorStop(
            1,
            colores[indice % colores.length]
        );

        ctx.fillStyle = degradado;

        ctx.fill();

        // Bordes dorados

        ctx.strokeStyle = "#f5ce68";

        ctx.lineWidth = 3;

        ctx.stroke();

        // Mostrar interrogaciones

        ctx.save();

        ctx.translate(centro, centro);

        ctx.rotate(inicio + angulo / 2);

        ctx.textAlign = "center";

        ctx.textBaseline = "middle";

        ctx.fillStyle = "#fff0a3";

        ctx.font = "bold 65px Georgia";

        ctx.shadowColor = "#ffd700";

        ctx.shadowBlur = 15;

        ctx.fillText("?", radio * 0.65, 0);

        ctx.restore();

    }

}


// ==============================
// CREAR LUCES DORADAS
// ==============================

function crearLuces() {

    const contenedorLuces =
        document.getElementById("luces");

    const cantidadLuces = 40;

    for (let i = 0; i < cantidadLuces; i++) {

        const luz = document.createElement("span");

        luz.classList.add("luz");

        const angulo =
            (i / cantidadLuces) * Math.PI * 2;

        const x = 50 + 47.5 * Math.cos(angulo);

        const y = 50 + 47.5 * Math.sin(angulo);

        luz.style.left = `${x}%`;

        luz.style.top = `${y}%`;

        luz.style.animationDelay = `${i * 0.08}s`;

        contenedorLuces.appendChild(luz);

    }

}


// ==============================
// CREAR NIEVE
// ==============================

function crearNieve() {

    const contenedorNieve =
        document.getElementById("nieve");

    for (let i = 0; i < 45; i++) {

        const copo = document.createElement("span");

        copo.classList.add("copo");

        copo.textContent = "❄";

        copo.style.left =
            `${Math.random() * 100}%`;

        copo.style.fontSize =
            `${Math.random() * 15 + 8}px`;

        copo.style.animationDuration =
            `${Math.random() * 8 + 5}s`;

        copo.style.animationDelay =
            `${Math.random() * -10}s`;

        contenedorNieve.appendChild(copo);

    }

}


// ==============================
// NORMALIZAR NOMBRES
// ==============================

function normalizarNombre(nombre) {

    return nombre
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s+/g, " ");

}


// ==============================
// GENERAR CORREO TÉCNICO
// ==============================

async function generarCorreoParticipante(nombre) {

    const nombreNormalizado =
        normalizarNombre(nombre);

    const datos = new TextEncoder().encode(
        nombreNormalizado
    );

    const hash = await crypto.subtle.digest(
        "SHA-256",
        datos
    );

    const identificador = Array.from(
        new Uint8Array(hash)
    )
        .map(valor =>
            valor.toString(16).padStart(2, "0")
        )
        .join("");

    return `${identificador}@marambio.example`;

}


// ==============================
// BLOQUEAR CONTROLES
// ==============================

function bloquearControles(bloqueado) {

    botonGirar.disabled = bloqueado;

    inputNombre.disabled = bloqueado;

    inputCodigo.disabled = bloqueado;

}


// ==============================
// INICIALIZAR AUDIO
// ==============================

function iniciarAudio() {

    try {

        const AudioContextDisponible =
            window.AudioContext ||
            window.webkitAudioContext;

        if (!AudioContextDisponible) {

            return;

        }

        if (!audioContext) {

            audioContext =
                new AudioContextDisponible();

        }

        if (audioContext.state === "suspended") {

            audioContext.resume().catch(() => {});

        }

    } catch (error) {

        console.warn(
            "No se pudo iniciar el audio.",
            error
        );

    }

}


// ==============================
// GENERAR SONIDO
// ==============================

function reproducirSonido(
    frecuencia,
    duracion = 0.1,
    tipo = "sine",
    volumen = 0.08
) {

    if (
        !audioContext ||
        audioContext.state !== "running"
    ) {

        return;

    }

    const oscilador =
        audioContext.createOscillator();

    const ganancia =
        audioContext.createGain();

    const ahora =
        audioContext.currentTime;

    oscilador.type = tipo;

    oscilador.frequency.value = frecuencia;

    ganancia.gain.setValueAtTime(
        volumen,
        ahora
    );

    ganancia.gain.exponentialRampToValueAtTime(
        0.001,
        ahora + duracion
    );

    oscilador.connect(ganancia);

    ganancia.connect(audioContext.destination);

    oscilador.start(ahora);

    oscilador.stop(ahora + duracion);

    oscilador.onended = () => {

        oscilador.disconnect();

        ganancia.disconnect();

    };

}


// ==============================
// INICIAR SONIDO DE RULETA
// ==============================

function iniciarSonidoRuleta() {

    detenerSonidoRuleta();

    intervaloSonido = setInterval(() => {

        reproducirSonido(
            650,
            0.05,
            "triangle",
            0.04
        );

    }, 100);

}


// ==============================
// DETENER SONIDO DE RULETA
// ==============================

function detenerSonidoRuleta() {

    clearInterval(intervaloSonido);

    intervaloSonido = null;

}


// ==============================
// MELODÍA DE CELEBRACIÓN
// ==============================

function sonidoCelebracion() {

    const notas = [
        523.25,
        659.25,
        783.99,
        1046.50,
        1318.51
    ];

    notas.forEach((nota, indice) => {

        setTimeout(() => {

            reproducirSonido(
                nota,
                0.5,
                "sine",
                0.12
            );

        }, indice * 150);

    });

}


// ==============================
// GENERAR CONFETI NAVIDEÑO
// ==============================

function lanzarConfeti() {

    clearTimeout(tiempoConfeti);

    contenedorConfeti.replaceChildren();

    const coloresConfeti = [
        "#ffd700",
        "#fff0a3",
        "#ffffff",
        "#d4af37",
        "#c41e3a",
        "#16834b"
    ];

    for (let i = 0; i < 150; i++) {

        const particula =
            document.createElement("span");

        particula.classList.add(
            "particula-confeti"
        );

        particula.style.left =
            `${Math.random() * 100}%`;

        particula.style.background =
            coloresConfeti[
                Math.floor(
                    Math.random() *
                    coloresConfeti.length
                )
            ];

        particula.style.animationDuration =
            `${Math.random() * 3 + 2}s`;

        particula.style.animationDelay =
            `${Math.random() * 0.8}s`;

        particula.style.setProperty(
            "--desplazamiento",
            `${Math.random() * 300 - 150}px`
        );

        contenedorConfeti.appendChild(particula);

    }

    tiempoConfeti = setTimeout(() => {

        contenedorConfeti.replaceChildren();

    }, 6000);

}


// ==============================
// REVELAR AMIGO SECRETO
// ==============================

function revelarAmigoSecreto(
    participante,
    ganador,
    resultadoRecuperado = false
) {

    saludo.textContent = resultadoRecuperado
        ? `¡Hola nuevamente, ${participante}!`
        : `¡Felicidades, ${participante}!`;

    amigoSecreto.textContent = "";

    contenidoResultado.classList.remove(
        "resultado-visible"
    );

    contenidoResultado.classList.add(
        "resultado-oculto"
    );

    cajaRegalo.classList.remove(
        "abierta",
        "temblando"
    );

    modal.showModal();

    // Recuperar resultado anterior

    if (resultadoRecuperado) {

        cajaRegalo.classList.add("abierta");

        amigoSecreto.textContent = ganador;

        contenidoResultado.classList.remove(
            "resultado-oculto"
        );

        contenidoResultado.classList.add(
            "resultado-visible"
        );

        return;

    }

    // Animación de caja de regalo

    cajaRegalo.classList.add("temblando");

    setTimeout(() => {

        cajaRegalo.classList.remove("temblando");

        cajaRegalo.classList.add("abierta");

        setTimeout(() => {

            amigoSecreto.textContent = ganador;

            contenidoResultado.classList.remove(
                "resultado-oculto"
            );

            contenidoResultado.classList.add(
                "resultado-visible"
            );

            sonidoCelebracion();

            lanzarConfeti();

        }, 800);

    }, 1800);

}


// ==============================
// ANIMAR RULETA
// ==============================

function animarRuleta(
    participante,
    ganador,
    cantidadSegmentos
) {

    dibujarRuleta(cantidadSegmentos);

    const indiceVisual = Math.floor(
        Math.random() * cantidadSegmentos
    );

    const gradosPorSegmento =
        360 / cantidadSegmentos;

    const centroSegmento =
        indiceVisual * gradosPorSegmento +
        gradosPorSegmento / 2;

    const destino =
        ((270 - centroSegmento) % 360 + 360) % 360;

    const posicionActual =
        ((rotacionActual % 360) + 360) % 360;

    const diferencia =
        (destino - posicionActual + 360) % 360;

    // Dar seis vueltas completas

    rotacionActual += 360 * 6 + diferencia;

    iniciarSonidoRuleta();

    mensaje.textContent =
        "¡La magia navideña está eligiendo tu amigo secreto!";

    let giroFinalizado = false;

    function finalizarGiro(event) {

        if (
            event &&
            (
                event.target !== canvas ||
                event.propertyName !== "transform"
            )
        ) {

            return;

        }

        if (giroFinalizado) {

            return;

        }

        giroFinalizado = true;

        clearTimeout(tiempoRespaldo);

        canvas.removeEventListener(
            "transitionend",
            finalizarGiro
        );

        detenerSonidoRuleta();

        mensaje.textContent =
            "¡Tu amigo secreto ha sido seleccionado!";

        revelarAmigoSecreto(
            participante,
            ganador
        );

    }

    const tiempoRespaldo = setTimeout(
        finalizarGiro,
        5500
    );

    canvas.addEventListener(
        "transitionend",
        finalizarGiro
    );

    canvas.style.transform =
        `rotate(${rotacionActual}deg)`;

}


// ==============================
// AUTENTICAR Y GIRAR RULETA
// ==============================

async function girarRuleta() {

    if (
        girando ||
        modalAlerta.open ||
        modal.open
    ) {

        return;

    }

    const nombreIngresado = inputNombre.value
        .trim()
        .replace(/\s+/g, " ");

    const codigoIngresado = inputCodigo.value
        .trim()
        .toUpperCase();

    // Validar nombre obligatorio

    if (!nombreIngresado) {

        mostrarAlerta(
            "advertencia",
            "¡Falta tu nombre!",
            "Primero debes escribir tu nombre para participar.",
            inputNombre
        );

        return;

    }

    // Validar código obligatorio

    if (!codigoIngresado) {

        mostrarAlerta(
            "advertencia",
            "¡Falta tu código!",
            "Debes ingresar el código secreto que recibiste en tu invitación.",
            inputCodigo
        );

        return;

    }

    // Validar formato del código

    if (!/^[A-HJ-NP-Z2-9]{12}$/.test(codigoIngresado)) {

        mostrarAlerta(
            "advertencia",
            "Código no válido",
            "Revisa tu código secreto. Debe contener 12 caracteres válidos.",
            inputCodigo
        );

        return;

    }

    girando = true;

    bloquearControles(true);

    iniciarAudio();

    mensaje.textContent =
        "Validando tus datos...";

    try {

        // Generar correo técnico

        const correoTecnico =
            await generarCorreoParticipante(
                nombreIngresado
            );

        // Autenticar participante

        const credencial =
            await signInWithEmailAndPassword(
                authSecundaria,
                correoTecnico,
                codigoIngresado
            );

        const usuario = credencial.user;

        // Consultar configuración del sorteo

        const referenciaSorteo = doc(
            dbParticipante,
            "configuracion",
            "sorteo"
        );

        const documentoSorteo =
            await getDocFromServer(
                referenciaSorteo
            );

        if (
            !documentoSorteo.exists() ||
            documentoSorteo.data().iniciado !== true
        ) {

            throw new Error("SORTEO_NO_INICIADO");

        }

        const configuracion =
            documentoSorteo.data();

        // Referencias individuales

        const idParticipante = encodeURIComponent(
            normalizarNombre(nombreIngresado)
        );

        const referenciaParticipante = doc(
            dbParticipante,
            "participantes",
            idParticipante
        );

        const referenciaAsignacion = doc(
            dbParticipante,
            "asignaciones",
            usuario.uid
        );

        let documentoAsignacion;

        let resultadoRecuperado = false;

        // Comprobar participación anterior

        try {

            documentoAsignacion =
                await getDocFromServer(
                    referenciaAsignacion
                );

            resultadoRecuperado =
                documentoAsignacion.exists();

        } catch (error) {

            if (error.code !== "permission-denied") {

                throw error;

            }

        }

        // Registrar primera participación

        if (!resultadoRecuperado) {

            try {

                await updateDoc(
                    referenciaParticipante,
                    {

                        realizado: true,

                        fechaRealizacion:
                            serverTimestamp()

                    }
                );

            } catch (error) {

                if (error.code !== "permission-denied") {

                    throw error;

                }

                documentoAsignacion =
                    await getDocFromServer(
                        referenciaAsignacion
                    );

                if (!documentoAsignacion.exists()) {

                    throw error;

                }

                resultadoRecuperado = true;

            }

        }

        // Obtener asignación individual

        documentoAsignacion =
            await getDocFromServer(
                referenciaAsignacion
            );

        if (!documentoAsignacion.exists()) {

            throw new Error("ASIGNACION_NO_EXISTE");

        }

        const asignacion =
            documentoAsignacion.data();

        const ganador =
            asignacion.amigoSecretoNombre;

        // Validar asignación

        if (
            typeof ganador !== "string" ||
            !ganador.trim()
        ) {

            throw new Error("ASIGNACION_INVALIDA");

        }

        if (
            normalizarNombre(ganador) ===
            normalizarNombre(nombreIngresado)
        ) {

            throw new Error("ASIGNACION_INVALIDA");

        }

        // Cerrar sesión del participante

        await signOut(authSecundaria);

        inputCodigo.value = "";

        // Recuperar resultado anterior

        if (resultadoRecuperado) {

            mensaje.textContent =
                "Recuperamos tu amigo secreto.";

            revelarAmigoSecreto(
                nombreIngresado,
                ganador,
                true
            );

            return;

        }

        // Definir segmentos visuales

        const cantidadSegmentos = Math.max(
            2,
            Math.min(
                24,
                (configuracion.totalParticipantes || 8) - 1
            )
        );

        // Iniciar animación

        animarRuleta(
            nombreIngresado,
            ganador,
            cantidadSegmentos
        );

    } catch (error) {

        console.error(
            "Error durante el sorteo:",
            error.code || error.message
        );

        detenerSonidoRuleta();

        // Cerrar sesión y desbloquear controles

        await signOut(authSecundaria).catch(() => {});

        inputCodigo.value = "";

        girando = false;

        bloquearControles(false);

        mensaje.textContent =
            "Escribe tu nombre y código secreto para girar la ruleta.";

        // Mostrar alerta según el error

        switch (error.message) {

            case "SORTEO_NO_INICIADO":

                mostrarAlerta(
                    "informacion",
                    "¡Aún no es momento!",
                    "El sorteo todavía no ha comenzado. ¡Espera un poquito!"
                );

                break;

            case "ASIGNACION_NO_EXISTE":

                mostrarAlerta(
                    "error",
                    "Asignación no encontrada",
                    "No encontramos tu amigo secreto. Contacta a la administradora del sorteo."
                );

                break;

            case "ASIGNACION_INVALIDA":

                mostrarAlerta(
                    "error",
                    "Problema con tu asignación",
                    "Tu asignación presenta un problema. Contacta a la administradora del sorteo."
                );

                break;

            default:

                if (
                    error.code === "auth/invalid-credential" ||
                    error.code === "auth/wrong-password" ||
                    error.code === "auth/user-not-found" ||
                    error.code === "auth/invalid-email"
                ) {

                    mostrarAlerta(
                        "error",
                        "Credenciales incorrectas",
                        "Revisa tu nombre y código secreto e inténtalo nuevamente.",
                        inputNombre
                    );

                } else if (
                    error.code === "auth/too-many-requests"
                ) {

                    mostrarAlerta(
                        "advertencia",
                        "Demasiados intentos",
                        "Espera unos minutos antes de volver a intentarlo."
                    );

                } else if (
                    error.code === "permission-denied"
                ) {

                    mostrarAlerta(
                        "error",
                        "Acceso no autorizado",
                        "No fue posible acceder a tu asignación. Contacta a la administradora del sorteo."
                    );

                } else if (
                    error.code === "auth/network-request-failed" ||
                    error.code === "unavailable"
                ) {

                    mostrarAlerta(
                        "error",
                        "Problema de conexión",
                        "Revisa tu conexión a Internet e inténtalo nuevamente."
                    );

                } else {

                    mostrarAlerta(
                        "error",
                        "¡Ups! Algo salió mal",
                        "Ocurrió un problema inesperado. Inténtalo nuevamente."
                    );

                }

                break;

        }

    }

}


// ==============================
// EVENTOS DE LA RULETA
// ==============================

botonGirar.addEventListener(
    "click",
    girarRuleta
);


// Presionar Enter desde el nombre

inputNombre.addEventListener("keydown", (event) => {

    if (
        event.key === "Enter" &&
        !botonGirar.disabled
    ) {

        girarRuleta();

    }

});


// Presionar Enter desde el código

inputCodigo.addEventListener("keydown", (event) => {

    if (
        event.key === "Enter" &&
        !botonGirar.disabled
    ) {

        girarRuleta();

    }

});


// ==============================
// CERRAR VENTANA DE ALERTA
// ==============================

cerrarAlerta.addEventListener("click", () => {

    modalAlerta.close();

});


// Restaurar enfoque al cerrar la alerta

modalAlerta.addEventListener("close", () => {

    if (campoEnfoqueAlerta) {

        campoEnfoqueAlerta.focus();

    }

    campoEnfoqueAlerta = null;

});


// ==============================
// CERRAR VENTANA DE RESULTADO
// ==============================

cerrarModal.addEventListener("click", () => {

    modal.close();

    clearTimeout(tiempoConfeti);

    contenedorConfeti.replaceChildren();

    amigoSecreto.textContent = "";

    saludo.textContent = "";

    inputNombre.value = "";

    inputCodigo.value = "";

    cajaRegalo.classList.remove(
        "abierta",
        "temblando"
    );

    contenidoResultado.classList.remove(
        "resultado-visible"
    );

    contenidoResultado.classList.add(
        "resultado-oculto"
    );

    mensaje.textContent =
        "¡Gracias por participar! Recuerda guardar tu secreto.";

    girando = false;

    bloquearControles(false);

    inputNombre.focus();

});


// ==============================
// EVITAR CIERRE ACCIDENTAL
// DEL RESULTADO
// ==============================

modal.addEventListener("cancel", (event) => {

    event.preventDefault();

});


// ==============================
// INICIALIZAR PÁGINA
// ==============================

modal.appendChild(contenedorConfeti);

dibujarRuleta(8);

crearLuces();

crearNieve();