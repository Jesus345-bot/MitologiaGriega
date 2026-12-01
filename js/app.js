// CONFIGURACIÓN Y USUARIOS
const API_URL = 'https://thegreekmythapi.vercel.app/api';
const usuariosIniciales = [
    { user: 'admin', password: '123', rol: 'Administrador' },
    { user: 'usuario', password: '321', rol: 'Usuario final' }
];
// Crear usuarios iniciales si no existen.
if (!localStorage.getItem('usuarios')) {
    localStorage.setItem('usuarios', JSON.stringify(usuariosIniciales));
}
//FUNCIONES DE LOCALSTORAGE
function obtenerUsuarios() {
    return JSON.parse(localStorage.getItem('usuarios')) || [];
}
function guardarUsuarios(datos) {
    localStorage.setItem('usuarios', JSON.stringify(datos));
}
function obtenerPersonajesPropios() {
    return JSON.parse(localStorage.getItem('personajesPropios')) || [];
}
function guardarPersonajesPropios(datos) {
    localStorage.setItem('personajesPropios', JSON.stringify(datos));
}
//INICIAR Y CERRAR SESIÓN
function iniciarSesion(e) {
    e.preventDefault();
    const user = document.getElementById('inputUser').value.trim();
    const password = document.getElementById('inputPass').value.trim();
    const error = document.getElementById('errorMsg');
    const usuario = obtenerUsuarios().find(u =>
        u.user === user && u.password === password
    );
    if (!usuario) {
        error.classList.remove('d-none');
        return;
    }
    sessionStorage.setItem('sessionActiva', JSON.stringify(usuario));
    registrarAcceso(user);
    window.location.href = usuario.rol === 'Administrador'
        ? 'admin.html'
        : 'usuario.html';
}
function saltarLoginSiAutenticado() {
    const sesion = JSON.parse(sessionStorage.getItem('sessionActiva'));
    if (sesion) {
        window.location.href = sesion.rol === 'Administrador'
            ? 'admin.html'
            : 'usuario.html';
    }
}
function protegerRuta(rolEsperado) {
    const datos = sessionStorage.getItem('sessionActiva');
    if (!datos) {
        window.location.href = 'index.html';
        return false;
    }
    const sesion = JSON.parse(datos);
    if (!sesion || sesion.rol !== rolEsperado) {
        alert('No tienes permiso para entrar aquí.');
        window.location.href = 'index.html';
        return false;
    }
    const info = document.getElementById('infoUsuario');
    if (info) {
        info.textContent = sesion.user + ' (' + sesion.rol + ')';
    }
    return true;
}
function registrarAcceso(usuario) {
    const historial = JSON.parse(
        sessionStorage.getItem('historialAccesos')
    ) || [];
    historial.push({
        usuario: usuario,
        fecha: new Date().toLocaleString()
    });
    sessionStorage.setItem('historialAccesos', JSON.stringify(historial));
}
function cerrarSesion() {
    if (confirm('¿Deseas cerrar sesión?')) {
        sessionStorage.removeItem('sessionActiva');
        window.location.href = 'index.html';
    }
}
//CONSUMIR API DE MITOLOGÍA GRIEGA
let personajesAPI = [];
function convertirAArreglo(datos) {
    if (Array.isArray(datos)) return datos;
    if (datos && typeof datos === 'object') {
        for (const propiedad of [
            'data', 'results', 'items',
            'gods', 'titans', 'heroes', 'monsters'
        ]) {
            if (Array.isArray(datos[propiedad])) {
                return datos[propiedad];
            }
        }
        if (datos.name || datos.nombre || datos.title) {
            return [datos];
        }
    }
    return [];
}
function obtenerNombre(p) {
    return p.name || p.nombre || p.title || p.Name || 'Sin nombre';
}
function obtenerDescripcion(p) {
    return p.description || p.descripcion ||
        p.summary || p.story || p.history ||
        'No hay descripción disponible.';
}
async function consultarEndpoint(endpoint, categoria) {
    const respuesta = await fetch(API_URL + '/' + endpoint);
    if (!respuesta.ok) {
        throw new Error('Error al consultar ' + endpoint);
    }
    const datos = await respuesta.json();
    return convertirAArreglo(datos).map((p, i) => ({
        ...p,
        nombreMostrar: obtenerNombre(p),
        descripcionMostrar: obtenerDescripcion(p),
        categoria: categoria,
        origen: 'api',
        identificador: endpoint + '-' + i
    }));
}
async function cargarPersonajesAPI() {
    const mensaje = document.getElementById('mensajeAPI');
    if (!mensaje) return;
    mensaje.textContent = 'Consultando información...';
    mensaje.className = 'alert alert-info';
    try {
        const resultados = await Promise.all([
            consultarEndpoint('gods', 'Dioses'),
            consultarEndpoint('titans', 'Titanes'),
            consultarEndpoint('heroes', 'Héroes'),
            consultarEndpoint('monsters', 'Monstruos')
        ]);
        personajesAPI = resultados.flat();
        mensaje.textContent =
            'Personajes encontrados: ' + personajesAPI.length;
        mensaje.className = 'alert alert-success';
        mostrarCatalogo(personajesAPI);
    } catch (error) {
        mensaje.textContent = 'No se pudo consultar la API.';
        mensaje.className = 'alert alert-warning';
        console.error(error);
    }
}
//MOSTRAR CATÁLOGO
function escaparHTML(texto) {
    return String(texto ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
function mostrarCatalogo(personajes) {
    const contenedor = document.getElementById('catalogoPersonajes');
    if (!contenedor) return;
    contenedor.innerHTML = '';
    if (personajes.length === 0) {
        contenedor.innerHTML =
            '<p class="text-secondary">No se encontraron personajes.</p>';
        return;
    }
    personajes.forEach(p => {
        const id = p.identificador || p.id;
        const tarjeta = document.createElement('div');
        tarjeta.className = 'col-md-6 col-lg-4';
        tarjeta.innerHTML = `
            <div class="card h-100 shadow-sm">
                <div class="card-body">
                    <h3 class="h5">${escaparHTML(p.nombreMostrar || p.nombre)}</h3>
                    <span class="badge bg-primary mb-2">
                        ${escaparHTML(p.categoria || p.tipo)}
                    </span>
                    <p>${escaparHTML(p.descripcionMostrar || p.descripcion)}</p>
                    <button class="btn btn-outline-danger btn-sm">
                        Agregar a favoritos
                    </button>
                </div>
            </div>
        `;
        tarjeta.querySelector('button').addEventListener('click', () => {
            agregarFavorito(p);
        });
        contenedor.appendChild(tarjeta);
    });
}
// 6. BUSCAR Y FILTRAR PERSONAJES
function buscarPersonajes() {
    const texto = document.getElementById('buscarPersonaje')
        .value.toLowerCase().trim();
    const categoria = document.getElementById('filtroCategoria').value;
    const propios = obtenerPersonajesPropios().map(p => ({
        ...p,
        identificador: p.id,
        nombreMostrar: p.nombre,
        descripcionMostrar: p.descripcion,
        categoria: p.tipo
    }));
    let personajes = categoria === 'propios'
        ? propios
        : personajesAPI;
    if (categoria !== 'todos' && categoria !== 'propios') {
        const categorias = {
            gods: 'Dioses',
            titans: 'Titanes',
            heroes: 'Héroes',
            monsters: 'Monstruos'
        };
        personajes = personajes.filter(p =>
            p.categoria === categorias[categoria]
        );
    }
    personajes = personajes.filter(p =>
        (p.nombreMostrar || '').toLowerCase().includes(texto) ||
        (p.descripcionMostrar || '').toLowerCase().includes(texto)
    );
    mostrarCatalogo(personajes);
}
// FAVORITO
function obtenerClaveFavoritos() {
    const sesion = JSON.parse(sessionStorage.getItem('sessionActiva'));
    return 'favoritos_' + sesion.user;
}
function obtenerFavoritos() {
    return JSON.parse(localStorage.getItem(obtenerClaveFavoritos())) || [];
}
function guardarFavoritos(datos) {
    localStorage.setItem(obtenerClaveFavoritos(), JSON.stringify(datos));
}
function agregarFavorito(personaje) {
    const favoritos = obtenerFavoritos();
    const id = String(personaje.identificador || personaje.id);
    if (favoritos.some(p =>
        String(p.identificador || p.id) === id
    )) {
        alert('Este personaje ya está en favoritos.');
        return;
    }
    favoritos.push(personaje);
    guardarFavoritos(favoritos);
    mostrarFavoritos();
    alert('Personaje agregado a favoritos.');
}
function mostrarFavoritos() {
    const contenedor = document.getElementById('listaFavoritos');
    if (!contenedor) return;
    const favoritos = obtenerFavoritos();
    contenedor.innerHTML = '';
    if (favoritos.length === 0) {
        contenedor.innerHTML =
            '<p class="text-secondary">Todavía no tienes favoritos.</p>';
        return;
    }
    favoritos.forEach(p => {
        const tarjeta = document.createElement('div');
        tarjeta.className = 'col-md-6 col-lg-4';
        tarjeta.innerHTML = `
            <div class="card h-100">
                <div class="card-body">
                    <h3 class="h5">${escaparHTML(p.nombreMostrar || p.nombre)}</h3>
                    <p>${escaparHTML(p.descripcionMostrar || p.descripcion)}</p>
                    <button class="btn btn-danger btn-sm">Quitar de favoritos</button>
                </div>
            </div>
        `;
        tarjeta.querySelector('button').addEventListener('click', () => {
            if (confirm('¿Deseas quitar este personaje de favoritos?')) {
                const id = String(p.identificador || p.id);
                guardarFavoritos(obtenerFavoritos().filter(f =>
                    String(f.identificador || f.id) !== id
                ));
                mostrarFavoritos();
            }
        });
        contenedor.appendChild(tarjeta);
    });
}
//ADMINISTRAR PERSONAJES
function mostrarPersonajesAdmin() {
    const contenedor = document.getElementById('listaPersonajes'); 
    if (!contenedor) return;
    const personajes = obtenerPersonajesPropios();
    contenedor.innerHTML = '';
    if (personajes.length === 0) {
        contenedor.innerHTML =
            '<p class="text-secondary">No hay personajes registrados.</p>';
        return;
    }
    personajes.forEach(p => {
        const tarjeta = document.createElement('div');
        tarjeta.className = 'col-md-6 col-lg-4';
        tarjeta.innerHTML = `
            <div class="card h-100">
                <div class="card-body">
                    <h3 class="h5">${escaparHTML(p.nombre)}</h3>
                    <span class="badge bg-secondary">${escaparHTML(p.tipo)}</span>
                    <p class="mt-2">${escaparHTML(p.descripcion)}</p>
                    <button class="btn btn-warning btn-sm btnEditar">Editar</button>
                    <button class="btn btn-danger btn-sm btnEliminar">Eliminar</button>
                </div>
            </div>
        `;
        tarjeta.querySelector('.btnEditar').addEventListener('click', () => {
            editarPersonaje(p.id);
        });
        tarjeta.querySelector('.btnEliminar').addEventListener('click', () => {
            eliminarPersonaje(p.id);
        });
        contenedor.appendChild(tarjeta);
    });
}
function guardarPersonaje(e) {
    e.preventDefault();
    const id = document.getElementById('personajeId').value;
    const nombre = document.getElementById('nombrePersonaje').value.trim();
    const tipo = document.getElementById('tipoPersonaje').value;
    const descripcion = document.getElementById('descripcionPersonaje').value.trim();
    let personajes = obtenerPersonajesPropios();
    if (id) {
        const indice = personajes.findIndex(p => p.id === id);
        if (indice !== -1) {
            personajes[indice] = { id, nombre, tipo, descripcion };
        }
    } else {
        personajes.push({
            id: Date.now().toString(),
            nombre,
            tipo,
            descripcion
        });
    }
    guardarPersonajesPropios(personajes);
    limpiarFormularioPersonaje();
    mostrarPersonajesAdmin();
}
function editarPersonaje(id) {
    const p = obtenerPersonajesPropios().find(p => p.id === id);
    if (!p) return;
    document.getElementById('personajeId').value = p.id;
    document.getElementById('nombrePersonaje').value = p.nombre;
    document.getElementById('tipoPersonaje').value = p.tipo;
    document.getElementById('descripcionPersonaje').value = p.descripcion;
    document.getElementById('btnGuardarPersonaje').textContent = 'Guardar cambios';
    window.scrollTo({ top: 0, behavior: 'smooth' });
}
function eliminarPersonaje(id) {
    if (!confirm('¿Seguro que deseas eliminar este personaje?')) return;
    guardarPersonajesPropios(
        obtenerPersonajesPropios().filter(p => p.id !== id)
    );
    mostrarPersonajesAdmin();
}
function limpiarFormularioPersonaje() {
    document.getElementById('formPersonaje').reset();
    document.getElementById('personajeId').value = '';
    document.getElementById('btnGuardarPersonaje').textContent = 'Guardar personaje';
}
// ADMINISTRAR USUARIOS
function agregarUsuario(e) {
    e.preventDefault();
    const user = document.getElementById('nuevoUsuario').value.trim();
    const password = document.getElementById('nuevaPassword').value.trim();
    const rol = document.getElementById('nuevoRol').value;
    let usuarios = obtenerUsuarios();
    if (usuarios.some(u => u.user.toLowerCase() === user.toLowerCase())) {
        alert('Ese usuario ya existe.');
        return;
    }
    usuarios.push({ user, password, rol });
    guardarUsuarios(usuarios);
    document.getElementById('formUsuario').reset();
    mostrarUsuarios();
}
function mostrarUsuarios() {
    const contenedor = document.getElementById('listaUsuarios');
    if (!contenedor) return;
    contenedor.innerHTML = '';
    obtenerUsuarios().forEach(u => {
        const fila = document.createElement('div');
        fila.className =
            'd-flex justify-content-between align-items-center border-bottom py-2';
        const nombre = document.createElement('span');
        nombre.textContent = u.user + ' - ' + u.rol;
        fila.appendChild(nombre);
        if (u.user !== 'admin') {
            const boton = document.createElement('button');
            boton.textContent = 'Eliminar';
            boton.className = 'btn btn-danger btn-sm';
            boton.addEventListener('click', () => eliminarUsuario(u.user));
            fila.appendChild(boton);
        }
        contenedor.appendChild(fila);
    });
}
function eliminarUsuario(user) {
    if (!confirm('¿Deseas eliminar a ' + user + '?')) return;
    guardarUsuarios(obtenerUsuarios().filter(u => u.user !== user));
    mostrarUsuarios();
}
// INICIALIZAR LAS PÁGINAS
const pagina = document.body.dataset.page;
// Inicio de sesión.
if (pagina === 'login') {
    saltarLoginSiAutenticado();
    document.getElementById('formLogin')
        .addEventListener('submit', iniciarSesion);
}
// Administrador.
if (document.getElementById('formPersonaje')) {
    mostrarPersonajesAdmin();
    mostrarUsuarios();
    document.getElementById('formPersonaje')
        .addEventListener('submit', guardarPersonaje);
    document.getElementById('btnCancelarEdicion')
        .addEventListener('click', limpiarFormularioPersonaje);
    document.getElementById('formUsuario')
        .addEventListener('submit', agregarUsuario);
}
// Usuario final.
if (document.getElementById('catalogoPersonajes')) {
    cargarPersonajesAPI();
    mostrarFavoritos();
    document.getElementById('btnBuscar')
        .addEventListener('click', buscarPersonajes);
    document.getElementById('btnMostrarTodos')
        .addEventListener('click', () => {
            document.getElementById('buscarPersonaje').value = '';
            document.getElementById('filtroCategoria').value = 'todos';
            mostrarCatalogo(personajesAPI);
        });
}