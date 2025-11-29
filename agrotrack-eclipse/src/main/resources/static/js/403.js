document.addEventListener('DOMContentLoaded', function(){
  const btn = document.getElementById('volver');
  if (!btn) return;
  btn.addEventListener('click', async function(){
    // If header 'Mi espacio' exists, trigger it (header.js inserts it)
    const mi = document.getElementById('miEspacio');
    if (mi) { mi.click(); return; }
    // Otherwise try to use agAuth to redirect by role
    if (window.agAuth && window.agAuth.getToken()) {
      try {
        const info = await window.agAuth.getMe();
        if (info && info.targetPage) {
          if (info.targetPage === 'admin') { window.location.href = '/admin.html'; return; }
          if (info.targetPage === 'empleado') { window.location.href = '/empleado.html'; return; }
          if (info.targetPage === 'consulta') { window.location.href = '/consulta.html'; return; }
        }
        window.agAuth.redirectByRole(info.roles);
        return;
      } catch (e) {
        // fallback
      }
    }
    window.location.href = '/home.html';
  });
});
