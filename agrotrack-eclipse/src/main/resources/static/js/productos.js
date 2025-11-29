// Script para productos: CRUD con modal + drag&drop e imagen, usando multipart/form-data
(function(){
  document.addEventListener('DOMContentLoaded', () => {
    const tabla = document.getElementById('tablaProductos');
    const btnTodos = document.getElementById('btnTodos');
    const btnRiesgo = document.getElementById('btnRiesgo');
    const btnNuevo = document.getElementById('btnNuevo');
    const logoutBtn = document.getElementById('logoutBtn');
    const lowStockBanner = document.getElementById('lowStockBanner');

    // Modal/product form elements
    const productModal = document.getElementById('productModal');
    const modalTitle = document.getElementById('modalTitle');
    const form = document.getElementById('productoForm');
    const formMsg = document.getElementById('formMessage');
    const hiddenId = document.getElementById('p_id');
    const nombre = document.getElementById('nombre');
    const descripcion = document.getElementById('descripcion');
    const precio = document.getElementById('precio');
    const stock = document.getElementById('stock');
    const stockMinimo = document.getElementById('stockMinimo');
    const categoriaSelect = document.getElementById('categoriaSelect');
    const imagenFile = document.getElementById('imagenFile');
    const cancelCreate = document.getElementById('cancelCreate');
    const dropZone = document.getElementById('dropZone');
    const dropPreview = document.getElementById('dropPreview');

    const confirmModal = document.getElementById('confirmModal');
    const confirmMessage = document.getElementById('confirmMessage');
    const confirmYes = document.getElementById('confirmYes');
    const confirmNo = document.getElementById('confirmNo');

    const imgModal = document.getElementById('imagePreviewModal');
    const imgModalImg = document.getElementById('imagePreviewModalImg');

    const PLACEHOLDER =
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="100%" height="100%" fill="#eee"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#aaa" font-size="10">no img</text></svg>'
      );

    function getToken() { return localStorage.getItem('token'); }

    function showFormMessage(msg, isError = false) {
      if (!formMsg) return;
      formMsg.textContent = msg || '';
      formMsg.style.color = isError ? 'crimson' : 'green';
    }

    function isLowStock(p) {
      const s = Number(p.stock);
      const m = Number(p.stockMinimo);
      return !isNaN(s) && !isNaN(m) && s <= m;
    }

    async function fetchCategorias() {
      try {
        const res = await fetch('/api/categorias');
        if (!res.ok) return;
        const data = await res.json();
        categoriaSelect.innerHTML = '<option value="">--Seleccione--</option>';
        data.forEach(c => {
          const opt = document.createElement('option');
          opt.value = c.id;
          opt.textContent = c.nombre;
          categoriaSelect.appendChild(opt);
        });
      } catch (e) { /* ignore */ }
    }

    async function cargar(url) {
      const token = getToken();
      if (!token) { window.location.href = '/login.html'; return; }
      try {
        const resp = await fetch(url, { headers: { 'Authorization': 'Bearer ' + token } });
        if (!resp.ok) {
          if (resp.status===401||resp.status===403){ window.location.href='/login.html'; return;}
          return;
        }
        const data = await resp.json();
        tabla.innerHTML = '';
        let lowCount = 0;

        (Array.isArray(data)?data:[]).forEach(p => {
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
          tr.innerHTML = `
            <td>${p.id ?? ''}</td>
            <td><img src="${imgSrc}" alt="${p.nombre || 'Producto'}" class="product-thumb" data-full="${imgSrc}"></td>
            <td>${p.nombre ?? ''}</td>
            <td>${stockHtml}</td>
            <td>${p.stockMinimo ?? ''}</td>
            <td>${p.precio ?? ''}</td>
            <td>
              <button class="editar btn btn-light" data-id="${p.id}">Editar</button>
              <button class="borrar btn btn-danger" data-id="${p.id}">Borrar</button>
            </td>
          `;
          tabla.appendChild(tr);
        });

        if (lowStockBanner) {
          if (lowCount > 0) {
            lowStockBanner.style.display = 'block';
            lowStockBanner.textContent =
              lowCount === 1
                ? 'Hay 1 producto con stock por debajo del mínimo.'
                : `Hay ${lowCount} productos con stock por debajo del mínimo.`;
          } else {
            lowStockBanner.style.display = 'none';
            lowStockBanner.textContent = '';
          }
        }

        document.querySelectorAll('button.editar').forEach(b => b.addEventListener('click', onShowEdit));
        document.querySelectorAll('button.borrar').forEach(b => b.addEventListener('click', onBorrar));
      } catch (err) { /* inline UI message can be added here if desired */ }
    }

    function openModal() { productModal.style.display = 'flex'; }
    function closeModal() { productModal.style.display = 'none'; }

    function resetForm() {
      hiddenId.value = '';
      form.reset();
      dropPreview.innerHTML = '';
      showFormMessage('');
    }

    async function onShowEdit(e) {
      const id = e.currentTarget.dataset.id;
      try {
        const resp = await fetch('/api/productos/' + id);
        if (!resp.ok) { return; }
        const p = await resp.json();
        modalTitle.textContent = 'Editar producto';
        hiddenId.value = p.id || '';
        nombre.value = p.nombre || '';
        descripcion.value = p.descripcion || '';
        precio.value = p.precio != null ? p.precio : '';
        stock.value = p.stock != null ? p.stock : '';
        stockMinimo.value = p.stockMinimo != null ? p.stockMinimo : '';
        // select categoria if present
        if (p.categoria && p.categoria.id) {
          categoriaSelect.value = String(p.categoria.id);
        } else {
          categoriaSelect.value = '';
        }
        dropPreview.innerHTML = p.imagen
          ? `<img src="${p.imagen}" style="max-width:128px;max-height:128px;object-fit:cover;"/>`
          : '';
        showFormMessage('');
        openModal();
      } catch (err) { /* ignore */ }
    }

    async function onBorrar(e) {
      const id = e.currentTarget.dataset.id;
      const ok = await showConfirm('¿Eliminar producto ID ' + id + '?');
      if (!ok) return;
      try {
        const resp = await fetch('/api/productos/' + id, {
          method: 'DELETE',
          headers: { 'Authorization': 'Bearer ' + getToken() }
        });
        if (resp.ok || resp.status === 204) { cargar('/api/productos'); }
      } catch (err) { /* ignore */ }
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      showFormMessage('');
      if (!nombre.value.trim() || !precio.value) {
        showFormMessage('Nombre y precio son requeridos', true);
        return;
      }
      const formData = new FormData();
      formData.append('nombre', nombre.value.trim());
      formData.append('descripcion', descripcion.value.trim());
      formData.append('precio', precio.value);
      formData.append('stock', stock.value || '0');
      formData.append('stockMinimo', stockMinimo.value || '0');
      const catId = categoriaSelect.value ? Number(categoriaSelect.value) : null;
      if (catId) formData.append('categoria.id', String(catId));
      const file = imagenFile.files && imagenFile.files[0];
      if (file) formData.append('file', file);

      const id = hiddenId.value;
      try {
        const token = getToken();
        let resp;
        if (!id) {
          resp = await fetch('/api/productos', {
            method: 'POST',
            headers: { 'Authorization': 'Bearer ' + token },
            body: formData
          });
        } else {
          resp = await fetch('/api/productos/' + id, {
            method: 'PUT',
            headers: { 'Authorization': 'Bearer ' + token },
            body: formData
          });
        }
        if (!resp.ok) {
          const txt = await resp.text();
          showFormMessage('Error: ' + (txt || resp.status), true);
          return;
        }
        closeModal();
        resetForm();
        cargar('/api/productos');
      } catch (err) {
        showFormMessage('Error en conexión', true);
      }
    });

    if (cancelCreate) cancelCreate.addEventListener('click', () => { closeModal(); resetForm(); });
    if (btnNuevo) btnNuevo.addEventListener('click', () => { modalTitle.textContent='Crear producto'; resetForm(); openModal(); });
    if (btnTodos) btnTodos.addEventListener('click', () => cargar('/api/productos'));
    if (btnRiesgo) btnRiesgo.addEventListener('click', () => cargar('/api/productos/en-riesgo'));

    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        localStorage.removeItem('token');
        window.location.href = '/login.html';
      });
    }

    // Drag & drop preview
    (function setupDragDrop(){
      if (!dropZone) return;
      ['dragenter','dragover'].forEach(ev => dropZone.addEventListener(ev, (e) => {
        e.preventDefault();
        dropZone.style.borderColor = '#666';
      }));
      ['dragleave','drop'].forEach(ev => dropZone.addEventListener(ev, (e) => {
        e.preventDefault();
        dropZone.style.borderColor = '#999';
      }));
      dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        const files = e.dataTransfer.files;
        if (files && files[0]) {
          imagenFile.files = files;
          const reader = new FileReader();
          reader.onload = (ev) => {
            dropPreview.innerHTML = `<img src="${ev.target.result}" style="max-width:128px;max-height:128px;object-fit:cover;"/>`;
          };
          reader.readAsDataURL(files[0]);
        }
      });
      imagenFile.addEventListener('change', (e) => {
        const f = e.target.files[0];
        if (f) {
          const reader = new FileReader();
          reader.onload = (ev) => {
            dropPreview.innerHTML = `<img src="${ev.target.result}" style="max-width:128px;max-height:128px;object-fit:cover;"/>`;
          };
          reader.readAsDataURL(f);
        } else { dropPreview.innerHTML = ''; }
      });
    })();

    // Confirm modal helper
    function showConfirm(msg) {
      return new Promise((resolve) => {
        confirmMessage.textContent = msg;
        confirmModal.style.display = 'flex';
        function cleanup(){ confirmModal.style.display='none'; confirmYes.removeEventListener('click',onYes); confirmNo.removeEventListener('click',onNo); }
        function onYes(){ cleanup(); resolve(true); }
        function onNo(){ cleanup(); resolve(false); }
        confirmYes.addEventListener('click', onYes);
        confirmNo.addEventListener('click', onNo);
      });
    }

    // Modal de imagen ampliada
    (function setupImagePreview(){
      if (!imgModal || !imgModalImg) return;
      function close(){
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

    // init
    fetchCategorias();
    cargar('/api/productos');
  });
})();
