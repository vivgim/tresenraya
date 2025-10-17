var WebSocket = require("ws");

//servidor ws 8080
const servidor = new WebSocket.Server({ port: 8080 }, () => {
    console.log("Servidor de Tres en Raya iniciado en puerto 8080");
});

//-----//

// jjugadores
var listaJugadores = [];       // 2 clientes
var nombres = [];         // nombres 
var turno = 0;            // 0 o 1 → indica quién juega
var tablero = Array(9).fill(null);  // 9 casillas vacías

// posiciones ganadoras posibles
const combinacionesGanadoras = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],  // filas
    [0, 3, 6], [1, 4, 7], [2, 5, 8],  // columnas
    [0, 4, 8], [2, 4, 6]              // diagonales
];

// conexion con el cliente

servidor.on("connection", (cliente) => {
    // solo se pueden 2, rechazar otros
    if (listaJugadores.length >= 2) {
        cliente.send(JSON.stringify({ tipo: "error", mensaje: "¡La partida está llena!" }));
        cliente.close();
        return;
    }

    // Agregamos al nuevo cliente
    listaJugadores.push(cliente);
    nombres.push(null); // aún no tenemos su nombre

    const jugadorIndex = listaJugadores.indexOf(cliente); // 0 o 1.identifica al jugador en la partida (posicion)

    // pedimos nombre al cliente
    cliente.send(JSON.stringify({ tipo: "info", mensaje: "CONEXIÓN CORRECTA. INTRODUCE [NOMBRE] PARA CONTINUAR." }));

    // al recibir "mensaje" del cliente
    cliente.on("message", (mensaje) => {
        const msg = mensaje.toString();

        // guarda nombre si no lo tenemos
        if (nombres[jugadorIndex] === null) {
            nombres[jugadorIndex] = msg;

            cliente.send(JSON.stringify({ tipo: "info", mensaje: `Hola, ${msg}. Eres el jugador ${jugadorIndex + 1}` })); //0+1 1+1

            // si ya tenemos 2 nombres empezamos la partida wahooo
            if (nombres[0] && nombres[1]) {
                enviarATodos({
                    tipo: "inicio",
                    mensaje: `Turno de ${nombres[turno]}`
                }); 
            }
            return;
        }

        // el mensaje de un jugador con nombre es una jugada
        var data; //declarar data.
        //data almacena el mensaje en un json??
        try  {
            data = JSON.parse(msg); 
        } catch
            {
            cliente.send(JSON.stringify({ tipo: "error", mensaje: "Mensaje inválido." }));
            return;
        }

        // si es una jugada, la procesamos
        if (data.tipo === "jugada" ) {
            manejarJugada(jugadorIndex, data.casilla);
        }
    });

    // si un cliente se desconecta...
    cliente.on("close", () => {
        const idx = listaJugadores.indexOf(cliente);
        if (idx !== -1) {
            listaJugadores.splice(idx, 1);  // quitamos al jugador
            nombres.splice(idx, 1);    // quitamos su nombre
        }

        // reseteamos el tablero
        tablero = Array(9).fill(null);
        turno = 0;

        // avisamos al otro jugador (si queda alguno)
        enviarATodos({
            tipo: "info",
            mensaje: "El otro jugador se ha desconectado. Reinicia el servidor para una nueva partida."
        });
    });
});


// funciones
//--------------------------

// procesar jugada
function manejarJugada(jugadorIdx, casilla) {
    // Si no es su turno, error
    if (jugadorIdx !== turno) {
        listaJugadores[jugadorIdx].send(JSON.stringify({
            tipo: "error",
            mensaje: "No es tu turno."
        }));
        return;
    }

    // casilla fuera de rango o ya ocupada

    if (casilla < 0 || casilla > 8 || tablero[casilla] !== null) {
        listaJugadores[jugadorIdx].send(JSON.stringify({
            tipo: "error",
            mensaje: "Casilla inválida o ya ocupada."
        }));
        return;
    }

    // marcamos la casilla con el número del jugador (0 o 1)
    tablero[casilla] = jugadorIdx;

    // avisamos a ambos jugadores de la jugada, despues comprobar si se ha ganado o empatado
    enviarATodos({
        tipo: "jugada",
        casilla: casilla,
        jugador: jugadorIdx
    });

   
    if (hayGanador(jugadorIdx)) {
        enviarATodos({
            tipo: "fin",
            resultado: `${nombres[jugadorIdx]} ha ganado.`
        });
        reiniciar();
        return;
    }

    
    if (tablero.every(c => c !== null)) {
        enviarATodos({
            tipo: "fin",
            resultado: "Empate."
        });
        reiniciar();
        return;
    }

    // cambio turno
    turno = 1 - turno;

    
    enviarATodos({
        tipo: "turno",
        mensaje: `Turno de ${nombres[turno]}`
    });
}


function hayGanador(jugadorIdx) {
    return combinacionesGanadoras.some(comb => 
        comb.every(pos => tablero[pos] === jugadorIdx)
    );
}


function enviarATodos(obj) {
    listaJugadores.forEach(j => j.send(JSON.stringify(obj)));
}


function reiniciar() {
    tablero = Array(9).fill(null);
    turno = 0;
}
