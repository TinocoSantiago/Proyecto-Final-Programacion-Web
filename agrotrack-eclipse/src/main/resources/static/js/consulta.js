// Consulta frontend: uses shared agAuth helper and enforces ROLE_CONSULTA
document.addEventListener('DOMContentLoaded', () => {
  const tabla = document.getElementById('tablaProductos');
  const btnRefresh = document.getElementById('btnRefresh');
  const logoutBtn = document.getElementById('logoutBtn');
  const mensaje = document.createElement('div');
  mensaje.id = 'consultaMessage';
  mensaje.style.margin = '8px 0';
  document.querySelector('.ag-page-inner')?.insertBefore(
    mensaje,
    document.querySelector('.ag-card')
  );

  const buscarProductoIdConsultaInput = document.getElementById(
    'buscarProductoIdConsulta'
  );
  const btnBuscarProductoConsulta = document.getElementById('btnBuscarProductoConsulta');
  const btnLimpiarBusquedaProductoConsulta = document.getElementById(
    'btnLimpiarBusquedaProductoConsulta'
  );
  const productoBusquedaMensajeConsulta = document.getElementById(
    'productoBusquedaMensajeConsulta'
  );
  const lowStockBanner = document.getElementById('lowStockBanner');

  const imgModal = document.getElementById('imagePreviewModal');
  const imgModalImg = document.getElementById('imagePreviewModalImg');

  const PLACEHOLDER =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="100%" height="100%" fill="#eee"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#aaa" font-size="10">no img</text></svg>'
    );

  function getToken() {
    return window.agAuth ? window.agAuth.getToken() : localStorage.getItem('token');
  }
  async function fetchMe() {
    return window.agAuth
      ? window.agAuth.getMe()
      : (async () => {
          const token = getToken();
          const resp = await fetch('/api/auth/me', {
            headers: { Authorization: 'Bearer ' + token }
          });
          if (!resp.ok) throw resp;
          return resp.json();
        })();
  }

  function isLowStock(p) {
    const s = Number(p.stock);
    const m = Number(p.stockMinimo);
    return !isNaN(s) && !isNaN(m) && s <= m;
  }

  async function checkAccess() {
    const token = getToken();
    if (!token) {
      window.location.href = '/login.html';
      return false;
    }
    try {
      const info = await fetchMe();
      const roles = info.roles || [];
      if (!roles.includes('ROLE_CONSULTA')) {
        mensaje.style.color = 'red';
        mensaje.textContent = 'No tienes permisos de consulta. Acceso denegado.';
        setTimeout(() => {
          window.location.href = '/login.html';
        }, 1000);
        return false;
      }
      mensaje.style.color = 'green';
      mensaje.textContent = `Conectado como: ${info.username} (consulta)`;
      return true;
    } catch (err) {
      if (err && err.status === 401) {
        if (window.agAuth) window.agAuth.logout();
        else localStorage.removeItem('token');
      }
      window.location.href = '/login.html';
      return false;
    }
  }

  async function cargar() {
    const token = getToken();
    try {
      const resp = await fetch('/api/consulta/productos', {
        headers: { Authorization: 'Bearer ' + token }
      });
      if (!resp.ok) {
        if (resp.status === 403 || resp.status === 401) {
          if (window.agAuth) window.agAuth.logout();
          else localStorage.removeItem('token');
          window.location.href = '/login.html';
          return;
        }
        mensaje.style.color = 'crimson';
        mensaje.textContent = 'Error al cargar productos';
        return;
      }
      const data = await resp.json();
      tabla.innerHTML = '';
      let lowCount = 0;

      data.forEach(p => {
        const tr = document.createElement('tr');
        const imgSrc = p.imagen ? p.imagen : PLACEHOLDER;
        const low = isLowStock(p);
        if (low) {
          tr.classList.add('low-stock-row');
          lowCount++;
        }
        const stockHtml =
          (p.stock ?? '') +
          (low
            ? ' <span class="stock-badge stock-badge--low">Reponer</span>'
            : '');
        const img = `<img src="${imgSrc}" alt="${p.nombre || 'Producto'}" class="product-thumb" data-full="${imgSrc}">`;
        tr.innerHTML = `
          <td>${p.id ?? ''}</td>
          <td>${img}</td>
          <td>${p.nombre ?? ''}</td>
          <td>${p.precio ?? ''}</td>
          <td>${stockHtml}</td>
          <td>${p.stockMinimo ?? ''}</td>
        `;
        tabla.appendChild(tr);
      });

      if (lowStockBanner) {
        if (lowCount > 0) {
          lowStockBanner.style.display = 'block';
          lowStockBanner.textContent =
            lowCount === 1
              ? 'Hay 1 producto en riesgo de agotarse.'
              : `Hay ${lowCount} productos en riesgo de agotarse.`;
        } else {
          lowStockBanner.style.display = 'none';
          lowStockBanner.textContent = '';
        }
      }
    } catch (err) {
      mensaje.style.color = 'crimson';
      mensaje.textContent = 'Error en conexión';
    }
  }

  async function buscarProductoConsultaPorId() {
    if (!buscarProductoIdConsultaInput) return;
    const valor = buscarProductoIdConsultaInput.value.trim();
    productoBusquedaMensajeConsulta.textContent = '';
    if (valor === '') {
      cargar();
      return;
    }
    const id = parseInt(valor, 10);
    if (isNaN(id) || id <= 0) {
      productoBusquedaMensajeConsulta.textContent = 'ID inválido';
      return;
    }
    try {
      const resp = await fetch('/api/consulta/productos/' + id, {
        headers: { Authorization: 'Bearer ' + getToken() }
      });
      if (resp.status === 404) {
        tabla.innerHTML = '';
        productoBusquedaMensajeConsulta.textContent = 'Producto no encontrado';
        return;
      }
      if (!resp.ok) {
        productoBusquedaMensajeConsulta.textContent = 'Error en la búsqueda';
        cargar();
        return;
      }
      const p = await resp.json();
      tabla.innerHTML = '';
      const imgSrc = p.imagen ? p.imagen : PLACEHOLDER;
      const low = isLowStock(p);
      const tr = document.createElement('tr');
      if (low) tr.classList.add('low-stock-row');
      const stockHtml =
        (p.stock ?? '') +
        (low
          ? ' <span class="stock-badge stock-badge--low">Reponer</span>'
          : '');
      const img = `<img src="${imgSrc}" alt="${p.nombre || 'Producto'}" class="product-thumb" data-full="${imgSrc}">`;
      tr.innerHTML = `
        <td>${p.id ?? ''}</td>
        <td>${img}</td>
        <td>${p.nombre ?? ''}</td>
        <td>${p.precio ?? ''}</td>
        <td>${stockHtml}</td>
        <td>${p.stockMinimo ?? ''}</td>`;
      tabla.appendChild(tr);
    } catch (e) {
      productoBusquedaMensajeConsulta.textContent = 'Error de conexión';
      cargar();
    }
  }

  function limpiarBusquedaProductoConsulta() {
    if (buscarProductoIdConsultaInput) buscarProductoIdConsultaInput.value = '';
    productoBusquedaMensajeConsulta.textContent = '';
    cargar();
  }

  // Modal de imagen ampliada
  (function setupImagePreview() {
    if (!imgModal || !imgModalImg) return;

    function close() {
      imgModal.classList.remove('open');
      imgModalImg.src = '';
    }

    imgModal.addEventListener('click', e => {
      if (e.target === imgModal) close();
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') close();
    });

    document.body.addEventListener('click', e => {
      const t = e.target;
      if (t && t.classList && t.classList.contains('product-thumb')) {
        const full = t.dataset.full || t.src;
        imgModalImg.src = full;
        imgModalImg.alt = t.alt || 'Producto';
        imgModal.classList.add('open');
      }
    });
  })();

  if (btnRefresh) btnRefresh.addEventListener('click', cargar);
  if (logoutBtn)
    logoutBtn.addEventListener('click', () => {
      if (window.agAuth) window.agAuth.logout();
      else {
        localStorage.removeItem('token');
        window.location.href = '/login.html';
      }
    });
  if (btnBuscarProductoConsulta)
    btnBuscarProductoConsulta.addEventListener('click', buscarProductoConsultaPorId);
  if (btnLimpiarBusquedaProductoConsulta)
    btnLimpiarBusquedaProductoConsulta.addEventListener(
      'click',
      limpiarBusquedaProductoConsulta
    );

  (async () => {
    const ok = await checkAccess();
    if (ok) cargar();
  })();
});
