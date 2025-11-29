// Simple header injection and session-aware navigation, ahora con navbar Bootstrap
(function () {
  function buildHeader() {
    const container = document.createElement('header');
    container.id = 'siteHeader';
    container.className = 'mb-3';
    container.innerHTML = `
      <nav class="navbar navbar-expand-lg navbar-light bg-white shadow-sm rounded-3 px-3">
        <div class="container-fluid">
          <a href="/home.html" id="brand" class="navbar-brand d-flex align-items-center">
            <span
              class="rounded-circle d-inline-flex align-items-center justify-content-center me-2"
              style="width:28px;height:28px;background:#e8f5e9;"
            >
              <span class="fw-semibold text-success">Ag</span>
            </span>
            <span>AgroTrack</span>
          </a>

          <button
            class="navbar-toggler"
            type="button"
            data-bs-toggle="collapse"
            data-bs-target="#agroNavbar"
            aria-controls="agroNavbar"
            aria-expanded="false"
            aria-label="Mostrar u ocultar menú"
          >
            <span class="navbar-toggler-icon"></span>
          </button>

          <div class="collapse navbar-collapse" id="agroNavbar">
            <ul class="navbar-nav me-auto mb-2 mb-lg-0">
              <li class="nav-item">
                <a class="nav-link" href="/home.html">Inicio</a>
              </li>
            </ul>

            <div class="d-flex align-items-center gap-2">
              <button id="miEspacio" class="btn btn-sm btn-success">
                Mi espacio
              </button>
              <span id="authArea" class="ms-2">
                <a href="/login.html" id="linkLogin" class="btn btn-sm btn-outline-success">
                  Iniciar sesión
                </a>
              </span>
            </div>
          </div>
        </div>
      </nav>
    `;
    document.body.insertBefore(container, document.body.firstChild);
  }

  async function goToMySpace() {
    // Si hay token, usamos /api/auth/me para saber a dónde ir
    if (window.agAuth && window.agAuth.getToken()) {
      try {
        const info = await window.agAuth.getMe();
        if (info && info.targetPage) {
          if (info.targetPage === 'admin') {
            window.location.href = '/admin.html';
            return;
          }
          if (info.targetPage === 'empleado') {
            window.location.href = '/empleado.html';
            return;
          }
          if (info.targetPage === 'consulta') {
            window.location.href = '/consulta.html';
            return;
          }
        }
        // fallback basado en roles
        window.agAuth.redirectByRole(info && info.roles ? info.roles : []);
      } catch (e) {
        // token inválido o error de servidor -> ir a login
        window.location.href = '/login.html';
      }
      return;
    }

    // Sin token -> intentamos con sesión (raro) llamando /api/auth/me sin Authorization
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const info = await res.json();
        if (info && info.targetPage) {
          if (info.targetPage === 'admin') {
            window.location.href = '/admin.html';
            return;
          }
          if (info.targetPage === 'empleado') {
            window.location.href = '/empleado.html';
            return;
          }
          if (info.targetPage === 'consulta') {
            window.location.href = '/consulta.html';
            return;
          }
        }
        window.location.href = '/home.html';
        return;
      }
    } catch (e) {
      // ignore
    }

    // default: ir a login
    window.location.href = '/login.html';
  }

  async function init() {
    buildHeader();
    // Asegurarnos de que agAuth esté disponible (auth.js se carga antes)
    await new Promise((r) => setTimeout(r, 10));

    const linkLogin = document.getElementById('linkLogin');
    const authArea = document.getElementById('authArea');
    const miEspacio = document.getElementById('miEspacio');

    if (miEspacio) {
      miEspacio.addEventListener('click', goToMySpace);
    }

    if (window.agAuth && window.agAuth.getToken()) {
      try {
        const info = await window.agAuth.getMe();
        // UI cuando hay usuario logueado
        authArea.innerHTML = `
          <span class="me-2 small text-muted">${info.username}</span>
          <button id="headerLogout" class="btn btn-sm btn-outline-secondary">
            Cerrar sesión
          </button>
        `;
        document
          .getElementById('headerLogout')
          .addEventListener('click', () => {
            window.agAuth.logout();
          });

        // Si hace clic en "Iniciar sesión" estando logueado, lo mandamos a home
        if (linkLogin) linkLogin.href = '/home.html';

        // Si está en login.html y ya está logueado, lo mandamos a su panel
        if (location.pathname.endsWith('/login.html')) {
          if (info.targetPage === 'admin') location.href = '/admin.html';
          else if (info.targetPage === 'empleado') location.href = '/empleado.html';
          else if (info.targetPage === 'consulta') location.href = '/consulta.html';
          else location.href = '/home.html';
        }
      } catch (e) {
        // token inválido -> limpiar y mostrar login
        window.agAuth && window.agAuth.logout();
      }
    } else {
      // Sin JWT pero con JSESSIONID, intentar limpiar sesión del server
      try {
        const cookies = document.cookie || '';
        if (cookies.includes('JSESSIONID')) {
          // Mejor esfuerzo de logout para invalidar la sesión
          fetch('/api/auth/logout', {
            method: 'POST',
            credentials: 'same-origin',
          }).catch(() => {});
        }
      } catch (e) {
        // ignore
      }
      // anónimo
      if (linkLogin) linkLogin.href = '/login.html';
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
