// empleado.js - lógica de panel empleado sin alerts/prompt y con formularios/modales
document.addEventListener('DOMContentLoaded', () => {
  const tabla = document.getElementById('tablaProductos');
  const btnRefresh = document.getElementById('btnRefresh');
  const btnCrear = document.getElementById('btnCrearProducto');
  const logoutBtn = document.getElementById('logoutBtn');
  const createSection = document.getElementById('createProductSection');
  const createForm = document.getElementById('createProductForm');
  const cancelCreate = document.getElementById('cancelCreateProduct');
  const dropZone = document.getElementById('dropZone');
  const dropPreview = document.getElementById('dropPreview');
  const fileInput = document.getElementById('p_file');
  const productFormErrors = document.getElementById('productFormErrors');
  const empleadoMessage = document.getElementById('empleadoMessage');
  const lowStockBanner = document.getElementById('lowStockBanner');

  // Stock modal
  const stockModal = document.getElementById('stockModal');
  const stockForm = document.getElementById('stockForm');
  const stockProductId = document.getElementById('stockProductId');
  const nuevoStock = document.getElementById('nuevoStock');
  const stockErrors = document.getElementById('stockErrors');
  const cancelStock = document.getElementById('cancelStock');

  // Modal de imagen
  const imgModal = document.getElementById('imagePreviewModal');
  const imgModalImg = document.getElementById('imagePreviewModalImg');

  const PLACEHOLDER =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="100%" height="100%" fill="#eee"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#aaa" font-size="10">no img</text></svg>'
    );

  function msg(text, ok = true) {
    if (!empleadoMessage) return;
    empleadoMessage.style.color = ok ? 'green' : 'crimson';
    empleadoMessage.textContent = text || '';
    if (text)
      setTimeout(() => {
        if (empleadoMessage.textContent === text) empleadoMessage.textContent = '';
      }, 4000);
  }

  function getToken() {
    return window.agAuth ? window.agAuth.getToken() : localStorage.getItem('token');
  }

  function isLowStock(p) {
    const s = Number(p.stock);
    const m = Number(p.stockMinimo);
    return !isNaN(s) && !isNaN(m) && s <= m;
  }

  async function cargarCategorias() {
    const token = getToken();
    try {
      const resp = await fetch('/api/categorias', {
        headers: { Authorization: 'Bearer ' + token }
      });
      if (!resp.ok) {
        console.error('Error al cargar categorías:', resp.status);
        return;
      }
      const categorias = await resp.json();

      // Llenar el select del formulario
      const formSelect = document.getElementById('p_categoria');
      if (formSelect) {
        formSelect.innerHTML = '<option value="">Sin categoría</option>';
        categorias.forEach(c => {
          const opt = document.createElement('option');
          opt.value = c.id;
          opt.textContent = c.nombre;
          formSelect.appendChild(opt);
        });
      }
    } catch (err) {
      console.error('Error en conexión al cargar categorías:', err);
    }
  }

  async function cargar() {
    const token = getToken();
    if (!token) {
      window.location.href = '/login.html';
      return;
    }
    try {
      const resp = await fetch('/api/empleado/productos', {
        headers: { Authorization: 'Bearer ' + token }
      });
      if (!resp.ok) {
        if (resp.status === 401 || resp.status === 403) {
          if (window.agAuth) window.agAuth.logout();
          else localStorage.removeItem('token');
          window.location.href = '/login.html';
          return;
        }
        msg('Error al cargar productos', false);
        return;
      }
      const data = await resp.json();
      tabla.innerHTML = '';
      let lowCount = 0;

      data.forEach(p => {
        const tr = document.createElement('tr');
        const imgSrc = p.imagen ? p.imagen : PLACEHOLDER;
        const categoriaNombre = p.categoria ? p.categoria.nombre : 'Sin categoría';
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

        const imgHtml = `<img src="${imgSrc}" alt="${p.nombre || 'Producto'}" class="product-thumb" data-full="${imgSrc}">`;

        tr.innerHTML = `
          <td>${p.id ?? ''}</td>
          <td>${imgHtml}</td>
          <td>${p.nombre ?? ''}</td>
          <td>${stockHtml}</td>
          <td>${p.stockMinimo ?? ''}</td>
          <td>${categoriaNombre}</td>
          <td>
            <button class="actualizarStock btn btn-light" data-id="${p.id}" data-actual="${p.stock ?? ''}">Actualizar stock</button>
          </td>
        `;
        tabla.appendChild(tr);
      });

      if (lowStockBanner) {
        if (lowCount > 0) {
          lowStockBanner.style.display = 'block';
          lowStockBanner.textContent =
            lowCount === 1
              ? 'Hay 1 producto en riesgo de agotarse. Revisa el stock mínimo.'
              : `Hay ${lowCount} productos en riesgo de agotarse. Revisa el stock mínimo.`;
        } else {
          lowStockBanner.style.display = 'none';
          lowStockBanner.textContent = '';
        }
      }

      document
        .querySelectorAll('button.actualizarStock')
        .forEach(b => b.addEventListener('click', onOpenStockModal));
    } catch (err) {
      msg('Error en conexión', false);
    }
  }

  function showCreateForm() {
    if (createSection) {
      createForm.reset();
      dropPreview.innerHTML = '';
      productFormErrors.textContent = '';
      createSection.style.display = 'block';
    }
  }
  function hideCreateForm() {
    if (createSection) createSection.style.display = 'none';
  }

  if (createForm)
    createForm.addEventListener('submit', async ev => {
      ev.preventDefault();
      productFormErrors.textContent = '';
      const nombre = document.getElementById('p_nombre').value.trim();
      const descripcion = document.getElementById('p_descripcion').value.trim();
      const precio = document.getElementById('p_precio').value;
      const stock = document.getElementById('p_stock').value;
      const stockMinimo = document.getElementById('p_stockMinimo').value;
      const categoriaId = document.getElementById('p_categoria').value;

      if (!nombre || !precio) {
        productFormErrors.textContent = 'Nombre y precio son requeridos';
        return;
      }

      const form = new FormData();
      form.append('nombre', nombre);
      form.append('descripcion', descripcion);
      form.append('precio', precio);
      form.append('stock', stock);
      form.append('stockMinimo', stockMinimo);
      if (categoriaId) {
        form.append('categoria.id', categoriaId);
      }
      const file = fileInput.files && fileInput.files[0];
      if (file) form.append('file', file);

      try {
        const token = getToken();
        const resp = await fetch('/api/empleado/productos', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + token },
          body: form
        });
        if (!resp.ok) {
          const txt = await resp.text();
          productFormErrors.textContent = txt || 'Error al crear';
          return;
        }
        hideCreateForm();
        createForm.reset();
        dropPreview.innerHTML = '';
        msg('Producto creado');
        cargar();
      } catch (err) {
        productFormErrors.textContent = 'Error en conexión';
      }
    });

  // drag & drop
  if (dropZone) {
    ['dragenter', 'dragover'].forEach(ev =>
      dropZone.addEventListener(ev, e => {
        e.preventDefault();
        dropZone.style.borderColor = '#666';
      })
    );
    ['dragleave', 'drop'].forEach(ev =>
      dropZone.addEventListener(ev, e => {
        e.preventDefault();
        dropZone.style.borderColor = '#999';
      })
    );
    dropZone.addEventListener('drop', e => {
      e.preventDefault();
      const files = e.dataTransfer.files;
      if (files && files[0]) {
        fileInput.files = files;
        const reader = new FileReader();
        reader.onload = ev => {
          dropPreview.innerHTML = `<img src="${ev.target.result}" style="max-width:128px;max-height:128px;object-fit:cover;"/>`;
        };
        reader.readAsDataURL(files[0]);
      }
    });
    fileInput.addEventListener('change', e => {
      const f = e.target.files[0];
      if (f) {
        const reader = new FileReader();
        reader.onload = ev => {
          dropPreview.innerHTML = `<img src="${ev.target.result}" style="max-width:128px;max-height:128px;object-fit:cover;"/>`;
        };
        reader.readAsDataURL(f);
      } else {
        dropPreview.innerHTML = '';
      }
    });
  }

  function openStockModal(id, actual) {
    stockProductId.value = id;
    nuevoStock.value = actual != null ? actual : '';
    stockErrors.textContent = '';
    stockModal.style.display = 'flex';
  }
  function closeStockModal() {
    stockModal.style.display = 'none';
  }

  function onOpenStockModal(e) {
    const id = e.currentTarget.dataset.id;
    const actual = e.currentTarget.dataset.actual;
    openStockModal(id, actual);
  }

  stockForm.addEventListener('submit', async ev => {
    ev.preventDefault();
    stockErrors.textContent = '';
    const id = stockProductId.value;
    const value = parseInt(nuevoStock.value, 10);
    if (isNaN(value)) {
      stockErrors.textContent = 'Ingresa un entero válido';
      return;
    }
    try {
      const resp = await fetch('/api/empleado/productos/' + id + '/stock', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + getToken()
        },
        body: JSON.stringify({ stock: value })
      });
      if (!resp.ok) {
        const txt = await resp.text();
        stockErrors.textContent = txt || 'No se pudo actualizar';
        return;
      }
      closeStockModal();
      msg('Stock actualizado');
      cargar();
    } catch (err) {
      stockErrors.textContent = 'Error en conexión';
    }
  });
  cancelStock.addEventListener('click', () => closeStockModal());

  // Buscador Empleado
  const buscarProductoIdEmpleadoInput = document.getElementById('buscarProductoIdEmpleado');
  const btnBuscarProductoEmpleado = document.getElementById('btnBuscarProductoEmpleado');
  const btnLimpiarBusquedaProductoEmpleado = document.getElementById(
    'btnLimpiarBusquedaProductoEmpleado'
  );
  const productoBusquedaMensajeEmpleado = document.getElementById(
    'productoBusquedaMensajeEmpleado'
  );

  async function buscarProductoEmpleadoPorId() {
    if (!buscarProductoIdEmpleadoInput) return;
    const valor = buscarProductoIdEmpleadoInput.value.trim();
    productoBusquedaMensajeEmpleado.textContent = '';
    if (valor === '') {
      cargar();
      return;
    }
    const id = parseInt(valor, 10);
    if (isNaN(id) || id <= 0) {
      productoBusquedaMensajeEmpleado.textContent = 'ID inválido';
      return;
    }
    try {
      const resp = await fetch('/api/empleado/productos/' + id, {
        headers: { Authorization: 'Bearer ' + getToken() }
      });
      if (resp.status === 404) {
        tabla.innerHTML = '';
        productoBusquedaMensajeEmpleado.textContent = 'Producto no encontrado';
        return;
      }
      if (!resp.ok) {
        productoBusquedaMensajeEmpleado.textContent = 'Error en la búsqueda';
        cargar();
        return;
      }
      const p = await resp.json();
      tabla.innerHTML = '';
      const imgSrc = p.imagen ? p.imagen : PLACEHOLDER;
      const categoriaNombre = p.categoria ? p.categoria.nombre : 'Sin categoría';
      const low = isLowStock(p);
      const tr = document.createElement('tr');
      if (low) tr.classList.add('low-stock-row');
      const stockHtml =
        (p.stock ?? '') +
        (low
          ? ' <span class="stock-badge stock-badge--low">Reponer</span>'
          : '');
      const imgHtml = `<img src="${imgSrc}" alt="${p.nombre || 'Producto'}" class="product-thumb" data-full="${imgSrc}">`;
      tr.innerHTML = `
        <td>${p.id ?? ''}</td>
        <td>${imgHtml}</td>
        <td>${p.nombre ?? ''}</td>
        <td>${stockHtml}</td>
        <td>${p.stockMinimo ?? ''}</td>
        <td>${categoriaNombre}</td>
        <td><button class="actualizarStock btn btn-light" data-id="${p.id}" data-actual="${p.stock ?? ''}">Actualizar stock</button></td>`;
      tabla.appendChild(tr);
      document
        .querySelectorAll('button.actualizarStock')
        .forEach(b => b.addEventListener('click', onOpenStockModal));
    } catch (e) {
      productoBusquedaMensajeEmpleado.textContent = 'Error de conexión';
      cargar();
    }
  }

  function limpiarBusquedaProductoEmpleado() {
    if (buscarProductoIdEmpleadoInput) buscarProductoIdEmpleadoInput.value = '';
    productoBusquedaMensajeEmpleado.textContent = '';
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

  if (logoutBtn)
    logoutBtn.addEventListener('click', () => {
      if (window.agAuth) window.agAuth.logout();
      else {
        localStorage.removeItem('token');
        window.location.href = '/login.html';
      }
    });
  if (btnCrear) btnCrear.addEventListener('click', showCreateForm);
  if (cancelCreate) cancelCreate.addEventListener('click', hideCreateForm);
  if (btnRefresh) btnRefresh.addEventListener('click', cargar);
  if (btnBuscarProductoEmpleado)
    btnBuscarProductoEmpleado.addEventListener('click', buscarProductoEmpleadoPorId);
  if (btnLimpiarBusquedaProductoEmpleado)
    btnLimpiarBusquedaProductoEmpleado.addEventListener(
      'click',
      limpiarBusquedaProductoEmpleado
    );

  (async () => {
    await cargarCategorias();
    await cargar();
  })();
});
