// ==============================
// IMPORTACIONES
// ==============================

import {
    db,
    auth,
    authSecundaria
} from "./firebase.js";

import {
    generarAsignaciones,
    generarCodigoAcceso
} from "./sorteo.js";

import {
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    deleteUser,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
    collection,
    doc,
    onSnapshot,
    serverTimestamp,
    query,
    orderBy,
    runTransaction,
    getDocFromServer,
    getDocsFromServer,
    deleteField
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// ==============================
// CONFIGURACIÓN ADMINISTRADOR
// ==============================

const UID_ADMIN = "wPWxhbzPTDR82r438y2nO89uzuI2";


// ==============================
// ELEMENTOS HTML
// ==============================

const seccionLogin = document.getElementById("seccionLogin");
const panelAdmin = document.getElementById("panelAdmin");

const formLogin = document.getElementById("formLogin");
const correo = document.getElementById("correo");
const password = document.getElementById("password");
const btnLogin = document.getElementById("btnLogin");
const mensajeLogin = document.getElementById("mensajeLogin");

const btnCerrarSesion = document.getElementById("btnCerrarSesion");

const formParticipante = document.getElementById("formParticipante");
const nombreParticipante = document.getElementById("nombreParticipante");
const btnAgregar = document.getElementById("btnAgregar");
const mensajeParticipante = document.getElementById("mensajeParticipante");

const tablaParticipantes = document.getElementById("tablaParticipantes");

const totalParticipantes = document.getElementById("totalParticipantes");
const totalPendientes = document.getElementById("totalPendientes");
const totalRealizados = document.getElementById("totalRealizados");

const btnIniciarSorteo = document.getElementById("btnIniciarSorteo");
const btnCopiarEnlace = document.getElementById("btnCopiarEnlace");
const mensajeSorteo = document.getElementById("mensajeSorteo");
const estadoSorteo = document.getElementById("estadoSorteo");

// ==============================
// ELEMENTOS DEL MODAL ADMIN
// ==============================

const btnReiniciarSorteo =
    document.getElementById("btnReiniciarSorteo");

const modalAdmin =
    document.getElementById("modalAdmin");

const iconoModalAdmin =
    document.getElementById("iconoModalAdmin");

const tituloModalAdmin =
    document.getElementById("tituloModalAdmin");

const mensajeModalAdmin =
    document.getElementById("mensajeModalAdmin");

const btnCancelarModal =
    document.getElementById("btnCancelarModal");

const btnConfirmarModal =
    document.getElementById("btnConfirmarModal");

// ==============================
// VARIABLES DE CONTROL
// ==============================

let participantes = [];
let sorteoIniciado = false;
let datosCargados = false;
let configuracionCargada = false;
let operacionEnCurso = false;

let cancelarEscuchaParticipantes = null;
let cancelarEscuchaSorteo = null;


// ==============================
// REFERENCIAS FIRESTORE
// ==============================

const coleccionParticipantes = collection(
    db,
    "participantes"
);

const referenciaSorteo = doc(
    db,
    "configuracion",
    "sorteo"
);


// ==============================
// MOSTRAR MENSAJES
// ==============================

function mostrarMensaje(elemento, texto, tipo = "") {

    elemento.textContent = texto;

    elemento.classList.remove(
        "mensaje-error",
        "mensaje-exito"
    );

    if (tipo === "error") {
        elemento.classList.add("mensaje-error");
    }

    if (tipo === "exito") {
        elemento.classList.add("mensaje-exito");
    }

}

// ==============================
// VENTANA EMERGENTE ADMIN
// ==============================

function mostrarModalAdmin({
    tipo = "informacion",
    titulo,
    mensaje,
    textoBoton = "Aceptar",
    confirmar = false
}) {

    return new Promise((resolve) => {

        const iconos = {
            informacion: "🎄",
            advertencia: "⚠️",
            peligro: "⚠️",
            error: "❌",
            exito: "🎁"
        };

        modalAdmin.dataset.tipo = tipo;

        iconoModalAdmin.textContent =
            iconos[tipo] || "ℹ️";

        tituloModalAdmin.textContent = titulo;

        mensajeModalAdmin.textContent = mensaje;

        btnConfirmarModal.textContent = textoBoton;

        btnCancelarModal.hidden = !confirmar;

        function finalizar(resultado) {

            btnConfirmarModal.removeEventListener(
                "click",
                aceptar
            );

            btnCancelarModal.removeEventListener(
                "click",
                cancelar
            );

            modalAdmin.removeEventListener(
                "cancel",
                cancelarEscape
            );

            modalAdmin.close();

            resolve(resultado);

        }

        function aceptar() {

            finalizar(true);

        }

        function cancelar() {

            finalizar(false);

        }

        function cancelarEscape(event) {

            event.preventDefault();

            finalizar(false);

        }

        btnConfirmarModal.addEventListener(
            "click",
            aceptar
        );

        btnCancelarModal.addEventListener(
            "click",
            cancelar
        );

        modalAdmin.addEventListener(
            "cancel",
            cancelarEscape
        );

        modalAdmin.showModal();

        if (confirmar) {

            btnCancelarModal.focus();

        } else {

            btnConfirmarModal.focus();

        }

    });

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

    const nombreNormalizado = normalizarNombre(nombre);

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
        .map(valor => valor.toString(16).padStart(2, "0"))
        .join("");

    return `${identificador}@marambio.example`;

}


// ==============================
// INICIAR SESIÓN ADMINISTRADOR
// ==============================

formLogin.addEventListener("submit", async (event) => {

    event.preventDefault();

    btnLogin.disabled = true;

    mostrarMensaje(
        mensajeLogin,
        "Iniciando sesión..."
    );

    try {

        const credencial = await signInWithEmailAndPassword(
            auth,
            correo.value.trim(),
            password.value
        );

        if (credencial.user.uid !== UID_ADMIN) {

            await signOut(auth);

            mostrarMensaje(
                mensajeLogin,
                "No tienes permisos de administración.",
                "error"
            );

            return;

        }

        formLogin.reset();

        mostrarMensaje(mensajeLogin, "");

    } catch (error) {

        console.error(error);

        mostrarMensaje(
            mensajeLogin,
            "No fue posible iniciar sesión. Revisa tus credenciales.",
            "error"
        );

    } finally {

        btnLogin.disabled = false;

    }

});


// ==============================
// CONTROLAR SESIÓN
// ==============================

onAuthStateChanged(auth, (usuario) => {

    if (usuario && usuario.uid === UID_ADMIN) {

        seccionLogin.hidden = true;
        panelAdmin.hidden = false;

        escucharParticipantes();
        escucharSorteo();

    } else {

        seccionLogin.hidden = false;
        panelAdmin.hidden = true;

        if (cancelarEscuchaParticipantes) {

            cancelarEscuchaParticipantes();
            cancelarEscuchaParticipantes = null;

        }

        if (cancelarEscuchaSorteo) {

            cancelarEscuchaSorteo();
            cancelarEscuchaSorteo = null;

        }

        participantes = [];
        sorteoIniciado = false;
        datosCargados = false;
        configuracionCargada = false;

        tablaParticipantes.replaceChildren();

        actualizarEstadisticas();
        actualizarControles();

    }

});


// ==============================
// CERRAR SESIÓN
// ==============================

btnCerrarSesion.addEventListener("click", async () => {

    try {

        await signOut(auth);

    } catch (error) {

        mostrarMensaje(
            mensajeSorteo,
            "No fue posible cerrar sesión.",
            "error"
        );

    }

});


// ==============================
// CREAR CUENTA INDIVIDUAL
// ==============================

async function crearCuentaParticipante(nombre) {

    const codigoAcceso = generarCodigoAcceso();

    const correoTecnico = await generarCorreoParticipante(
        nombre
    );

    const credencial = await createUserWithEmailAndPassword(
        authSecundaria,
        correoTecnico,
        codigoAcceso
    );

    return {

        usuario: credencial.user,
        uid: credencial.user.uid,
        correoTecnico,
        codigoAcceso

    };

}


// ==============================
// AGREGAR PARTICIPANTE
// ==============================

formParticipante.addEventListener("submit", async (event) => {

    event.preventDefault();

    if (
        sorteoIniciado ||
        operacionEnCurso ||
        !datosCargados ||
        !configuracionCargada
    ) {
        return;
    }

    const nombre = nombreParticipante.value
        .trim()
        .replace(/\s+/g, " ");

    if (!nombre) {

        mostrarMensaje(
            mensajeParticipante,
            "Debes ingresar un nombre.",
            "error"
        );

        return;

    }

    const nombreNormalizado = normalizarNombre(nombre);

    const existe = participantes.some(
        participante =>
            participante.nombreNormalizado === nombreNormalizado
    );

    if (existe) {

        mostrarMensaje(
            mensajeParticipante,
            "Este participante ya está registrado.",
            "error"
        );

        return;

    }

    operacionEnCurso = true;

    actualizarControles();

    let cuenta = null;
    let registroGuardado = false;

    try {

        cuenta = await crearCuentaParticipante(nombre);

        const idParticipante = encodeURIComponent(
            nombreNormalizado
        );

        const referencia = doc(
            db,
            "participantes",
            idParticipante
        );

        await runTransaction(db, async (transaccion) => {

            const configuracion = await transaccion.get(
                referenciaSorteo
            );

            const documento = await transaccion.get(
                referencia
            );

            if (configuracion.data()?.iniciado) {

                throw new Error("SORTEO_INICIADO");

            }

            if (documento.exists()) {

                throw new Error("PARTICIPANTE_DUPLICADO");

            }

            transaccion.set(referencia, {

                nombre,
                nombreNormalizado,

                uid: cuenta.uid,
                correoTecnico: cuenta.correoTecnico,
                codigoAcceso: cuenta.codigoAcceso,

                realizado: false,
                fechaRegistro: serverTimestamp()

            });

            // Controlar cambios en la lista de participantes

            transaccion.set(
                referenciaSorteo,
                {
                    iniciado: false,
                    versionParticipantes:
                        (configuracion.data()?.versionParticipantes ?? 0) + 1
                },
                { merge: true }
            );

        });

        registroGuardado = true;

        mostrarMensaje(
            mensajeParticipante,
            `${nombre} fue registrado correctamente.`,
            "exito"
        );

        formParticipante.reset();

    } catch (error) {

        console.error(error);

        if (cuenta && !registroGuardado) {

            try {

                await deleteUser(cuenta.usuario);

            } catch {

                console.warn(
                    "No se pudo eliminar la cuenta incompleta."
                );

            }

        }

        mostrarMensaje(
            mensajeParticipante,
            "No fue posible registrar al participante.",
            "error"
        );

    } finally {

        await signOut(authSecundaria).catch(console.error);

        operacionEnCurso = false;

        actualizarControles();

    }

});


// ==============================
// GENERAR ACCESO PARA REGISTROS
// ANTERIORES
// ==============================

async function generarAccesoExistente(participante) {

    if (sorteoIniciado || operacionEnCurso) {
        return;
    }

    operacionEnCurso = true;

    actualizarControles();

    let cuenta = null;
    let registroGuardado = false;

    try {

        cuenta = await crearCuentaParticipante(
            participante.nombre
        );

        const referencia = doc(
            db,
            "participantes",
            participante.id
        );

        await runTransaction(db, async (transaccion) => {

            const configuracion = await transaccion.get(
                referenciaSorteo
            );

            const documento = await transaccion.get(
                referencia
            );

            if (
                configuracion.data()?.iniciado ||
                !documento.exists() ||
                documento.data().uid
            ) {

                throw new Error("ACCESO_NO_DISPONIBLE");

            }

            transaccion.update(referencia, {

                uid: cuenta.uid,
                correoTecnico: cuenta.correoTecnico,
                codigoAcceso: cuenta.codigoAcceso

            });

            transaccion.set(
                referenciaSorteo,
                {
                    iniciado: false,
                    versionParticipantes:
                        (configuracion.data()?.versionParticipantes ?? 0) + 1
                },
                { merge: true }
            );

        });

        registroGuardado = true;

        mostrarMensaje(
            mensajeParticipante,
            `Acceso generado para ${participante.nombre}.`,
            "exito"
        );

    } catch (error) {

        console.error(error);

        if (cuenta && !registroGuardado) {

            await deleteUser(cuenta.usuario).catch(console.error);

        }

        mostrarMensaje(
            mensajeParticipante,
            "No fue posible generar el acceso.",
            "error"
        );

    } finally {

        await signOut(authSecundaria).catch(console.error);

        operacionEnCurso = false;

        actualizarControles();

    }

}


// ==============================
// ESCUCHAR PARTICIPANTES
// ==============================

function escucharParticipantes() {

    if (cancelarEscuchaParticipantes) {

        cancelarEscuchaParticipantes();

    }

    const consulta = query(
        coleccionParticipantes,
        orderBy("nombre")
    );

    cancelarEscuchaParticipantes = onSnapshot(

        consulta,

        (resultado) => {

            participantes = resultado.docs.map(
                documento => ({

                    id: documento.id,
                    ...documento.data()

                })
            );

            datosCargados = true;

            actualizarEstadisticas();
            actualizarControles();

        },

        (error) => {

            console.error(error);

            datosCargados = false;

            actualizarControles();

            mostrarMensaje(
                mensajeParticipante,
                "No fue posible consultar los participantes.",
                "error"
            );

        }

    );

}


// ==============================
// ESCUCHAR ESTADO DEL SORTEO
// ==============================

function escucharSorteo() {

    if (cancelarEscuchaSorteo) {

        cancelarEscuchaSorteo();

    }

    cancelarEscuchaSorteo = onSnapshot(

        referenciaSorteo,

        (documento) => {

            sorteoIniciado =
                documento.data()?.iniciado === true;

            configuracionCargada = true;

            actualizarControles();

        },

        (error) => {

            console.error(error);

            configuracionCargada = false;

            actualizarControles();

            mostrarMensaje(
                mensajeSorteo,
                "No fue posible consultar el estado del sorteo.",
                "error"
            );

        }

    );

}


// ==============================
// MOSTRAR PARTICIPANTES
// ==============================

function mostrarParticipantes() {

    tablaParticipantes.replaceChildren();

    if (participantes.length === 0) {

        const fila = document.createElement("tr");
        const celda = document.createElement("td");

        celda.colSpan = 4;

        celda.textContent =
            "Todavía no hay participantes registrados.";

        fila.appendChild(celda);
        tablaParticipantes.appendChild(fila);

        return;

    }

    participantes.forEach((participante) => {

        const fila = document.createElement("tr");

        // Nombre

        const celdaNombre = document.createElement("td");

        celdaNombre.textContent = participante.nombre;

        // Código

        const celdaCodigo = document.createElement("td");
        const codigo = document.createElement("span");

        codigo.className = "codigo-acceso";

        codigo.textContent =
            participante.codigoAcceso || "Sin acceso";

        celdaCodigo.appendChild(codigo);

        // Estado

        const celdaEstado = document.createElement("td");
        const estado = document.createElement("span");

        estado.textContent = participante.realizado
            ? "Realizado"
            : "Pendiente";

        estado.className = participante.realizado
            ? "estado-realizado"
            : "estado-pendiente";

        celdaEstado.appendChild(estado);

        // Acciones

        const celdaAcciones = document.createElement("td");

        const acciones = document.createElement("div");

        acciones.className = "acciones-participante";

        // Copiar invitación

        if (participante.codigoAcceso && participante.uid) {

            const botonCopiar = document.createElement("button");

            botonCopiar.textContent = "Copiar invitación";
            botonCopiar.className = "boton-copiar";

            botonCopiar.addEventListener("click", () => {

                copiarInvitacion(participante);

            });

            acciones.appendChild(botonCopiar);

        } else {

            const botonGenerar = document.createElement("button");

            botonGenerar.textContent = "Generar acceso";
            botonGenerar.className = "boton-copiar";

            botonGenerar.disabled =
                sorteoIniciado || operacionEnCurso;

            botonGenerar.addEventListener("click", () => {

                generarAccesoExistente(participante);

            });

            acciones.appendChild(botonGenerar);

        }

        // Eliminar

        const botonEliminar = document.createElement("button");

        botonEliminar.textContent = "Eliminar";
        botonEliminar.className = "boton-eliminar";

        botonEliminar.disabled =
            sorteoIniciado ||
            participante.realizado ||
            operacionEnCurso;

        botonEliminar.addEventListener("click", () => {

            eliminarParticipante(participante);

        });

        acciones.appendChild(botonEliminar);

        celdaAcciones.appendChild(acciones);

        fila.appendChild(celdaNombre);
        fila.appendChild(celdaCodigo);
        fila.appendChild(celdaEstado);
        fila.appendChild(celdaAcciones);

        tablaParticipantes.appendChild(fila);

    });

}


// ==============================
// ACTUALIZAR ESTADÍSTICAS
// ==============================

function actualizarEstadisticas() {

    const realizados = participantes.filter(
        participante => participante.realizado
    ).length;

    totalParticipantes.textContent = participantes.length;

    totalPendientes.textContent =
        participantes.length - realizados;

    totalRealizados.textContent = realizados;

}


// ==============================
// ACTUALIZAR CONTROLES
// ==============================

function actualizarControles() {

    const todosTienenAcceso = participantes.every(
        participante =>
            participante.uid &&
            participante.codigoAcceso
    );

    const bloqueado =
        sorteoIniciado ||
        operacionEnCurso ||
        !datosCargados ||
        !configuracionCargada;

    btnAgregar.disabled = bloqueado;

    nombreParticipante.disabled = bloqueado;

    btnIniciarSorteo.disabled =
        bloqueado ||
        participantes.length < 2 ||
        !todosTienenAcceso;

    // Controlar botón de reinicio

    btnReiniciarSorteo.disabled =
        !sorteoIniciado ||
        operacionEnCurso ||
        !datosCargados ||
        !configuracionCargada;

    // Evitar cerrar sesión durante una operación

    btnCerrarSesion.disabled = operacionEnCurso;

    if (sorteoIniciado) {

        estadoSorteo.textContent =
            "🎄 Sorteo iniciado correctamente";

        btnIniciarSorteo.textContent =
            "Sorteo iniciado";

    } else {

        estadoSorteo.textContent =
            "Sorteo pendiente de iniciar";

        btnIniciarSorteo.textContent =
            "Iniciar sorteo";

    }

    mostrarParticipantes();

}


// ==============================
// ELIMINAR PARTICIPANTE
// ==============================

async function eliminarParticipante(participante) {

    if (sorteoIniciado || operacionEnCurso) {
        return;
    }

   const confirmar = await mostrarModalAdmin({

    tipo: "peligro",

    titulo: "¿Eliminar participante?",

    mensaje:
        `¿Estás segura de eliminar a ${participante.nombre}?\n\n` +
        "Su código secreto también dejará de estar disponible.",

    textoBoton: "Eliminar",

    confirmar: true

});

    if (!confirmar) {
        return;
    }

    operacionEnCurso = true;

    actualizarControles();

    try {

        const referencia = doc(
            db,
            "participantes",
            participante.id
        );

        await runTransaction(db, async (transaccion) => {

            const configuracion = await transaccion.get(
                referenciaSorteo
            );

            const documento = await transaccion.get(
                referencia
            );

            if (
                configuracion.data()?.iniciado ||
                !documento.exists() ||
                documento.data().realizado
            ) {

                throw new Error("ELIMINACION_NO_PERMITIDA");

            }

            transaccion.delete(referencia);

            transaccion.set(
                referenciaSorteo,
                {
                    iniciado: false,
                    versionParticipantes:
                        (configuracion.data()?.versionParticipantes ?? 0) + 1
                },
                { merge: true }
            );

        });

        // Eliminar también la cuenta de Authentication

        if (
            participante.correoTecnico &&
            participante.codigoAcceso
        ) {

            try {

                const credencial = await signInWithEmailAndPassword(
                    authSecundaria,
                    participante.correoTecnico,
                    participante.codigoAcceso
                );

                await deleteUser(credencial.user);

            } catch (error) {

                console.error(error);

                mostrarMensaje(
                    mensajeParticipante,
                    "Participante eliminado. Revisa su cuenta en Authentication.",
                    "error"
                );

                return;

            }

        }

        mostrarMensaje(
            mensajeParticipante,
            `${participante.nombre} fue eliminado correctamente.`,
            "exito"
        );

    } catch (error) {

        console.error(error);

        mostrarMensaje(
            mensajeParticipante,
            "No fue posible eliminar al participante.",
            "error"
        );

    } finally {

        await signOut(authSecundaria).catch(console.error);

        operacionEnCurso = false;

        actualizarControles();

    }

}


// ==============================
// INICIAR SORTEO
// ==============================

btnIniciarSorteo.addEventListener("click", async () => {

    if (
        sorteoIniciado ||
        operacionEnCurso ||
        !datosCargados ||
        !configuracionCargada ||
        participantes.length < 2
    ) {

        return;

    }

    operacionEnCurso = true;

    actualizarControles();

    try {

        const confirmar = await mostrarModalAdmin({

            tipo: "advertencia",

            titulo: "¿Iniciar el sorteo?",

            mensaje:
                "Se generarán las asignaciones de todos los participantes.\n\n" +
                "Una vez iniciado, no podrás agregar ni eliminar familiares.",

            textoBoton: "Iniciar sorteo",

            confirmar: true

        });

        if (!confirmar) {

            return;

        }

        mostrarMensaje(
            mensajeSorteo,
            "Generando asignaciones..."
        );

        // Obtener configuración actualizada

        const configuracionActual =
            await getDocFromServer(referenciaSorteo);

        const versionActual =
            configuracionActual.data()?.versionParticipantes ?? 0;

        if (configuracionActual.data()?.iniciado) {

            throw new Error("SORTEO_YA_INICIADO");

        }

        // Consultar participantes directamente desde Firebase

        const resultadoParticipantes =
            await getDocsFromServer(
                coleccionParticipantes
            );

        const listaParticipantes =
            resultadoParticipantes.docs.map(
                documento => ({

                    id: documento.id,

                    ...documento.data()

                })
            );

        if (listaParticipantes.length < 2) {

            throw new Error("PARTICIPANTES_INSUFICIENTES");

        }

        await runTransaction(db, async (transaccion) => {

            const configuracion =
                await transaccion.get(
                    referenciaSorteo
                );

            if (configuracion.data()?.iniciado) {

                throw new Error("SORTEO_YA_INICIADO");

            }

            // Validar que la lista no haya cambiado

            const versionServidor =
                configuracion.data()?.versionParticipantes ?? 0;

            if (versionServidor !== versionActual) {

                throw new Error("LISTA_MODIFICADA");

            }

            const registros = [];

            // Consultar nuevamente cada participante

            for (const participante of listaParticipantes) {

                const referencia = doc(
                    db,
                    "participantes",
                    participante.id
                );

                const documento =
                    await transaccion.get(referencia);

                if (!documento.exists()) {

                    throw new Error("PARTICIPANTE_NO_EXISTE");

                }

                registros.push({

                    id: documento.id,

                    ...documento.data()

                });

            }

            // Validar códigos de acceso

            if (
                registros.some(
                    participante =>
                        !participante.uid ||
                        !participante.codigoAcceso
                )
            ) {

                throw new Error("PARTICIPANTES_SIN_ACCESO");

            }

            // Validar cuentas únicas

            if (
                new Set(
                    registros.map(p => p.uid)
                ).size !== registros.length
            ) {

                throw new Error("CUENTAS_DUPLICADAS");

            }

            // Generar asignaciones únicas

            const asignaciones =
                generarAsignaciones(registros);

            const participantesPorId = new Map(
                registros.map(p => [p.id, p])
            );

            // Guardar las asignaciones

            for (const asignacion of asignaciones) {

                const participante =
                    participantesPorId.get(
                        asignacion.participanteId
                    );

                const referenciaAsignacion = doc(
                    db,
                    "asignaciones",
                    participante.uid
                );

                transaccion.set(
                    referenciaAsignacion,
                    {

                        participanteId:
                            asignacion.participanteId,

                        amigoSecretoId:
                            asignacion.amigoSecretoId,

                        amigoSecretoNombre:
                            asignacion.amigoSecretoNombre

                    }
                );

            }

            // Actualizar configuración del sorteo

            transaccion.set(
                referenciaSorteo,
                {

                    iniciado: true,

                    totalParticipantes:
                        registros.length,

                    fechaInicio:
                        serverTimestamp(),

                    versionSorteo:
                        (configuracion.data()?.versionSorteo ?? 0) + 1

                },
                { merge: true }
            );

        });

        sorteoIniciado = true;

        mostrarMensaje(
            mensajeSorteo,
            "¡El sorteo fue generado correctamente!",
            "exito"
        );

        await mostrarModalAdmin({

            tipo: "exito",

            titulo: "¡Sorteo iniciado!",

            mensaje:
                "Las asignaciones fueron generadas correctamente.\n\n" +
                "Los participantes ya pueden ingresar a la ruleta navideña.",

            textoBoton: "Aceptar"

        });

    } catch (error) {

        console.error(error);

        let textoError =
            "No fue posible iniciar el sorteo.";

        switch (error.message) {

            case "LISTA_MODIFICADA":

                textoError =
                    "La lista de participantes cambió. Intenta iniciar el sorteo nuevamente.";

                break;

            case "PARTICIPANTES_SIN_ACCESO":

                textoError =
                    "Todos los participantes deben tener un código de acceso.";

                break;

            case "PARTICIPANTES_INSUFICIENTES":

                textoError =
                    "Se necesitan al menos dos participantes.";

                break;

            case "CUENTAS_DUPLICADAS":

                textoError =
                    "Existen cuentas de participantes duplicadas.";

                break;

            case "SORTEO_YA_INICIADO":

                textoError =
                    "El sorteo ya fue iniciado.";

                break;

        }

        mostrarMensaje(
            mensajeSorteo,
            textoError,
            "error"
        );

        await mostrarModalAdmin({

            tipo: "error",

            titulo: "No se pudo iniciar el sorteo",

            mensaje: textoError

        });

    } finally {

        operacionEnCurso = false;

        actualizarControles();

    }

});


// ==============================
// OBTENER ENLACE DE LA RULETA
// ==============================

function obtenerEnlaceRuleta() {

    return new URL(
        "index.html",
        window.location.href
    ).href;

}


// ==============================
// COPIAR INVITACIÓN
// ==============================

async function copiarInvitacion(participante) {

    const enlace = obtenerEnlaceRuleta();

    const invitacion =

`🎄 ¡Amigo secreto navideño MARAMBIO! 🎄

¡Hola, ${participante.nombre}!

Ya estás invitado a nuestro sorteo familiar de Navidad.

🎰 Ingresa a nuestra ruleta navideña:
${enlace}

👤 Tu nombre: ${participante.nombre}
🔑 Tu código secreto: ${participante.codigoAcceso}

Escribe tu nombre y tu código, gira la ruleta y descubre quién será tu amigo secreto.

🤫 ¡No compartas tu código ni reveles tu resultado!

¡Que comience la magia de la Navidad! 🎁`;

    try {

        await navigator.clipboard.writeText(invitacion);

        mostrarMensaje(
            mensajeParticipante,
            `Invitación de ${participante.nombre} copiada.`,
            "exito"
        );

    } catch {

        window.prompt(
            "Copia la siguiente invitación:",
            invitacion
        );

    }

}


// ==============================
// COPIAR ENLACE GENERAL
// ==============================

btnCopiarEnlace.addEventListener("click", async () => {

    const enlace = obtenerEnlaceRuleta();

    try {

        await navigator.clipboard.writeText(enlace);

        mostrarMensaje(
            mensajeSorteo,
            "Enlace copiado correctamente.",
            "exito"
        );

    } catch {

        mostrarMensaje(
            mensajeSorteo,
            enlace
        );

    }

});

// ==============================
// REINICIAR SORTEO
// ==============================

btnReiniciarSorteo.addEventListener("click", async () => {

    if (
        !sorteoIniciado ||
        operacionEnCurso ||
        !datosCargados ||
        !configuracionCargada
    ) {

        return;

    }

    operacionEnCurso = true;

    actualizarControles();

    try {

        // Solicitar confirmación

        const confirmar = await mostrarModalAdmin({

            tipo: "peligro",

            titulo: "¿Reiniciar el sorteo?",

            mensaje:
                "Se eliminarán todas las asignaciones actuales.\n\n" +
                "Los participantes volverán al estado Pendiente.\n\n" +
                "Los nombres y códigos secretos se conservarán.\n\n" +
                "Si alguien ya descubrió su amigo secreto, su resultado anterior dejará de ser válido.\n\n" +
                "Esta acción no se puede deshacer.",

            textoBoton: "Reiniciar sorteo",

            confirmar: true

        });

        if (!confirmar) {

            return;

        }

        mostrarMensaje(
            mensajeSorteo,
            "Reiniciando el sorteo..."
        );

        // Obtener configuración actual

        const configuracionActual =
            await getDocFromServer(
                referenciaSorteo
            );

        if (!configuracionActual.data()?.iniciado) {

            throw new Error("SORTEO_NO_INICIADO");

        }

        const versionActual =
            configuracionActual.data()?.versionParticipantes ?? 0;

        const versionSorteoActual =
            configuracionActual.data()?.versionSorteo ?? 0;

        // Obtener todos los participantes

        const resultadoParticipantes =
            await getDocsFromServer(
                coleccionParticipantes
            );

        const listaParticipantes =
            resultadoParticipantes.docs;

        // Ejecutar reinicio mediante transacción

        await runTransaction(db, async (transaccion) => {

            const configuracion =
                await transaccion.get(
                    referenciaSorteo
                );

            if (!configuracion.data()?.iniciado) {

                throw new Error("SORTEO_NO_INICIADO");

            }

            const versionServidor =
                configuracion.data()?.versionParticipantes ?? 0;

            const versionSorteoServidor =
                configuracion.data()?.versionSorteo ?? 0;

            if (
                versionServidor !== versionActual ||
                versionSorteoServidor !== versionSorteoActual
            ) {

                throw new Error("SORTEO_MODIFICADO");

            }

            const registros = [];

            // Primero realizar todas las lecturas

            for (const participante of listaParticipantes) {

                const documento =
                    await transaccion.get(
                        participante.ref
                    );

                if (!documento.exists()) {

                    throw new Error("PARTICIPANTE_NO_EXISTE");

                }

                registros.push(documento);

            }

            // Después realizar las escrituras

            for (const documento of registros) {

                const participante =
                    documento.data();

                // Eliminar asignación individual

                if (participante.uid) {

                    const referenciaAsignacion = doc(
                        db,
                        "asignaciones",
                        participante.uid
                    );

                    transaccion.delete(
                        referenciaAsignacion
                    );

                }

                // Restaurar estado pendiente

                transaccion.update(
                    documento.ref,
                    {

                        realizado: false,

                        fechaRealizacion: deleteField()

                    }
                );

            }

            // Restaurar configuración

            transaccion.set(
                referenciaSorteo,
                {

                    iniciado: false,

                    totalParticipantes: 0,

                    fechaInicio: deleteField(),

                    fechaReinicio: serverTimestamp(),

                    versionSorteo:
                        versionSorteoServidor + 1

                },
                { merge: true }
            );

        });

        sorteoIniciado = false;

        mostrarMensaje(
            mensajeSorteo,
            "El sorteo fue reiniciado correctamente.",
            "exito"
        );

        await mostrarModalAdmin({

            tipo: "exito",

            titulo: "¡Sorteo reiniciado!",

            mensaje:
                "Las asignaciones fueron eliminadas correctamente.\n\n" +
                "Todos los participantes vuelven al estado Pendiente.\n\n" +
                "Ya puedes preparar un nuevo sorteo.",

            textoBoton: "Aceptar"

        });

    } catch (error) {

        console.error(error);

        let textoError =
            "No fue posible reiniciar el sorteo.";

        if (error.message === "SORTEO_NO_INICIADO") {

            textoError =
                "Actualmente no existe un sorteo iniciado.";

        }

        if (error.message === "SORTEO_MODIFICADO") {

            textoError =
                "El sorteo fue modificado durante la operación. Inténtalo nuevamente.";

        }

        mostrarMensaje(
            mensajeSorteo,
            textoError,
            "error"
        );

        await mostrarModalAdmin({

            tipo: "error",

            titulo: "Error al reiniciar",

            mensaje: textoError

        });

    } finally {

        operacionEnCurso = false;

        actualizarControles();

    }

});