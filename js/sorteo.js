// ==============================
// MEZCLAR PARTICIPANTES
// ALGORITMO FISHER-YATES
// ==============================

function mezclarParticipantes(participantes) {

    const mezcla = [...participantes];

    for (let i = mezcla.length - 1; i > 0; i--) {

        const j = Math.floor(Math.random() * (i + 1));

        [mezcla[i], mezcla[j]] = [mezcla[j], mezcla[i]];

    }

    return mezcla;

}


// ==============================
// GENERAR ASIGNACIONES
// ==============================

export function generarAsignaciones(participantes) {

    // Validar cantidad mínima de participantes

    if (participantes.length < 2) {

        throw new Error(
            "Se necesitan al menos dos participantes."
        );

    }

    // Validar que no existan identificadores duplicados

    const ids = participantes.map(
        participante => participante.id
    );

    if (new Set(ids).size !== participantes.length) {

        throw new Error(
            "Existen participantes duplicados."
        );

    }

    let amigosSecretos;

    let asignacionValida = false;

    // Mezclar hasta obtener una asignación válida

    do {

        amigosSecretos = mezclarParticipantes(
            participantes
        );

        asignacionValida = participantes.every(
            (participante, indice) =>
                participante.id !== amigosSecretos[indice].id
        );

    } while (!asignacionValida);

    // Construir las asignaciones definitivas

    const asignaciones = participantes.map(
        (participante, indice) => ({

            participanteId: participante.id,

            participanteNombre: participante.nombre,

            amigoSecretoId: amigosSecretos[indice].id,

            amigoSecretoNombre: amigosSecretos[indice].nombre

        })
    );

    return asignaciones;

}


// ==============================
// GENERAR CÓDIGO DE ACCESO
// ==============================

export function generarCodigoAcceso() {

    const caracteres = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    const valores = new Uint32Array(12);

    crypto.getRandomValues(valores);

    let codigo = "";

    for (let i = 0; i < valores.length; i++) {

        codigo += caracteres[
            valores[i] % caracteres.length
        ];

    }

    return codigo;

}