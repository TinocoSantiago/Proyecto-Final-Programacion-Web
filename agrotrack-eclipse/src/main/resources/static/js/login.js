// Login script: envia credenciales a /api/auth/login y guarda el token
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('loginForm');
  const mensaje = document.getElementById('mensaje');
  const socialLogin = document.getElementById('socialLogin');

  function showAuthenticatedPrompt(username) {
    mensaje.style.color = 'green';
    mensaje.textContent = `Ya has iniciado sesión como ${username}.`;

    // Create action buttons
    const actions = document.createElement('div');
    actions.id = 'authActions';
    actions.style.marginTop = '8px';

    const continuar = document.createElement('button');
    continuar.type = 'button';
    continuar.textContent = 'Continuar';
    continuar.addEventListener('click', async () => {
      // Obtain roles and redirect accordingly
      try {
        const info = await window.agAuth.getMe();
        window.agAuth.redirectByRole(info.roles);
      } catch (e) {
        // If token is invalid or request fails, remove it and show login form again
        console.warn('getMe failed, clearing token and returning to login', e);
        window.agAuth.logout();
        // reload the page so the login form is visible and user can re-authenticate
        window.location.href = '/login.html';
      }
    });

    const cerrar = document.createElement('button');
    cerrar.type = 'button';
    cerrar.textContent = 'Cerrar sesión';
    cerrar.style.marginLeft = '8px';
    cerrar.addEventListener('click', () => {
      window.agAuth.logout();
      if (actions && actions.parentNode) actions.parentNode.removeChild(actions);
      mensaje.textContent = '';
    });

    actions.appendChild(continuar);
    actions.appendChild(cerrar);

    // Insert after mensaje
    mensaje.parentNode.insertBefore(actions, socialLogin);
  }

  // Handle token in URL (OAuth redirect)
  (function() {
    try {
      const params = new URLSearchParams(window.location.search);
      // Show oauth error if present
      const oauthErr = params.get('error');
      if (oauthErr) {
        mensaje.style.color = 'red';
        mensaje.textContent = 'Error en inicio OAuth: ' + oauthErr;
      }
      const token = params.get('token');
      if (token) {
        window.agAuth.saveToken(decodeURIComponent(token));
        window.agAuth.getMe().then(info => {
          window.agAuth.redirectByRole(info.roles);
        }).catch(err => {
          console.error('Error obteniendo info después de OAuth', err);
          window.location.href = '/login.html';
        });
        return;
      }
    } catch (e) { console.warn('No se pudo procesar token en URL', e); }
  })();

  // Si ya hay token, validarlo llamando a /api/auth/me antes de redirigir
  const existing = window.agAuth.getToken();
  if (existing) {
    (async () => {
      try {
        const info = await window.agAuth.getMe();
        const username = info && info.username ? info.username : 'usuario';
        // Mostrar prompt que permite continuar o cerrar sesión
        showAuthenticatedPrompt(username);
        // Don't auto-redirect
        return;
      } catch (e) {
        // Token inválido -> limpiar
        window.agAuth.logout();
        console.info('Token inválido o expirado, se requiere nuevo inicio de sesión');
      }
    })();
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    mensaje.textContent = '';

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;

    if (!username || !password) {
      mensaje.style.color = 'red';
      mensaje.textContent = 'Completa usuario y contraseña';
      return;
    }

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      if (!res.ok) {
        const txt = await res.text();
        // Try to parse JSON-friendly message
        try {
          const j = JSON.parse(txt);
          mensaje.style.color = 'red';
          mensaje.textContent = j.mensaje || j.error || 'Credenciales inválidas';
        } catch (e) {
          mensaje.style.color = 'red';
          mensaje.textContent = txt || 'Credenciales inválidas';
        }
        return;
      }
      const data = await res.json();
	  // login.js (al final del submit, dentro del if (data && data.token) { ... })

	  if (data && data.token) {
	    // Guardar token en localStorage
	    window.agAuth.saveToken(data.token);
	    // Redirigir pasando el token en la URL para que post-login lo reciba
	    window.location.href = '/post-login.html?token=' + encodeURIComponent(data.token);
	  } else {
	    mensaje.style.color = 'red';
	    mensaje.textContent = data && data.mensaje ? data.mensaje : 'Error al iniciar sesión';
	  }
    } catch (err) {
      console.error('login error', err);
      mensaje.style.color = 'red';
      mensaje.textContent = 'Error en la conexión al servidor';
    }
  });
});