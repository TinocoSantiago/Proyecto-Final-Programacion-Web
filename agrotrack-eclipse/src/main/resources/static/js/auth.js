// Utilidades simples de autenticación para AgroTrack

const TOKEN_KEY = 'token';

function saveToken(token) {
    localStorage.setItem(TOKEN_KEY, token);
}

function getToken() {
    return localStorage.getItem(TOKEN_KEY);
}

async function apiFetch(url, options = {}) {
    const opts = { ...options };
    opts.headers = opts.headers ? { ...opts.headers } : {};

    const token = getToken();
    if (token) {
        opts.headers['Authorization'] = 'Bearer ' + token;
    }

    // Solo ponemos Content-Type si hay body y no está definido aún
    if (opts.body && !opts.headers['Content-Type']) {
        opts.headers['Content-Type'] = 'application/json';
    }

    const resp = await fetch(url, opts);

    if (!resp.ok) {
        const text = await resp.text();
        const err = new Error(text || ('HTTP ' + resp.status));
        err.status = resp.status;
        throw err;
    }

    // Puede haber respuestas sin contenido
    const text = await resp.text();
    if (!text) return null;

    try {
        return JSON.parse(text);
    } catch {
        return text;
    }
}

async function getMe() {
    return apiFetch('/api/auth/me', { method: 'GET' });
}

function extraerRoles(rawRoles) {
    if (!rawRoles) return [];
    return rawRoles.map(r => {
        if (typeof r === 'string') return r;
        if (r.nombre) return r.nombre;
        if (r.authority) return r.authority;
        if (r.roleName) return r.roleName;
        return String(r);
    });
}

function redirectByRole(rolesInput) {
    const roles = extraerRoles(rolesInput);
    if (!roles.length) {
        window.location.href = '/login.html';
        return;
    }
    const normalizados = roles
        .map(r => r.replace(/^ROLE_/, '').toUpperCase());

    if (normalizados.includes('ADMIN')) {
        window.location.href = '/admin.html';
    } else if (normalizados.includes('EMPLEADO')) {
        window.location.href = '/empleado.html';
    } else if (normalizados.includes('CONSULTA')) {
        window.location.href = '/consulta.html';
    } else {
        window.location.href = '/home.html';
    }
}

function logout() {
    const token = getToken();
    (async () => {
        try {
            if (token) {
                await fetch('/api/auth/logout', {
                    method: 'POST',
                    headers: { 'Authorization': 'Bearer ' + token },
                    credentials: 'same-origin'
                });
            }
        } catch (e) {
            // ignorar errores al cerrar sesión en el servidor
        } finally {
            localStorage.removeItem(TOKEN_KEY);
            window.location.href = '/';
        }
    })();
}

// Exportar helpers globales
window.agAuth = {
    saveToken,
    getToken,
    apiFetch,
    getMe,
    redirectByRole,
    logout
};
