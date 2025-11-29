document.addEventListener('DOMContentLoaded', () => {
  const tabla = document.getElementById('tablaProductos');
  const btnRefresh = document.getElementById('btnRefresh');
  const btnCrear = document.getElementById('btnCrear');
  const logoutBtn = document.getElementById('logoutBtn');

  // product form elements
  const createSection = document.getElementById('createProductSection');
  const createForm = document.getElementById('createProductForm');
  const cancelCreate = document.getElementById('cancelCreateProduct');
  const productFormTitle = document.getElementById('productFormTitle');
  const dropZone = document.getElementById('dropZone');
  const dropPreview = document.getElementById('dropPreview');
  const fileInput = document.getElementById('p_file');
  const hiddenId = document.getElementById('p_id');
  const productFormErrors = document.getElementById('productFormErrors');

  // confirm modal
  const confirmModal = document.getElementById('confirmModal');
  const confirmMessage = document.getElementById('confirmMessage');
  const confirmYes = document.getElementById('confirmYes');
  const confirmNo = document.getElementById('confirmNo');

  // user modal
  const editUserModal = document.getElementById('editUserModal');
  const editUserModalTitle = document.getElementById('editUserModalTitle');
  const editUserForm = document.getElementById('editUserForm');
  const cancelEditUser = document.getElementById('cancelEditUser');

  // category modal (optional UI, may not exist en el HTML)
  const editCategoryModal = document.getElementById('editCategoryModal');
  const editCategoryForm = document.getElementById('editCategoryForm');
  const cancelEditCategory = document.getElementById('cancelEditCategory');
  const btnCrearCategoria = document.getElementById('btnCrearCategoria');
  const btnRefreshCategorias = document.getElementById('btnRefreshCategorias');
  const categoryModalTitle = document.getElementById('categoryModalTitle');

  // crear usuario panel
  const newUsernameInput = document.getElementById('newUsername');
  const newEmailInput = document.getElementById('newEmail');
  const newPasswordInput = document.getElementById('newPassword');
  const newRoleSelect = document.getElementById('newRole');
  const createUserErrors = document.getElementById('createUserErrors');
  const btnCreateUser = document.getElementById('btnCreateUser');

  const mensaje = document.getElementById('adminMessage') || (() => {
    const div = document.createElement('div');
    div.id = 'adminMessage';
    div.style.margin = '8px 0';
    document.body.insertBefore(div, document.body.firstChild);
    return div;
  })();

  const PLACEHOLDER =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="100%" height="100%" fill="#eee"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#aaa" font-size="10">no img</text></svg>'
    );

  const AVAILABLE_ROLES = ['ROLE_ADMIN', 'ROLE_EMPLEADO', 'ROLE_CONSULTA'];

  function getToken() {
    return window.agAuth ? window.agAuth.getToken() : localStorage.getItem('token');
  }

  // decode JWT payload safely to extract username (sub)
  function decodeJwt(token) {
    try {
      const parts = token.split('.');
      if (parts.length < 2) return null;
      const payload = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const json = decodeURIComponent(
        atob(payload)
          .split('')
          .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      return JSON.parse(json);
    } catch (_) {
      return null;
    }
  }

  function isLowStock(product) {
    const stockVal = Number(product.stock);
    const minVal = Number(product.stockMinimo);
    return !isNaN(stockVal) && !isNaN(minVal) && stockVal <= minVal;
  }

  // Since /api/auth/me may not exist in this project, probe an admin-only endpoint
  async function checkAccess() {
    const token = getToken();
    if (!token) {
      window.location.href = '/login.html';
      return false;
    }
    try {
      const resp = await fetch('/api/admin/productos', {
        headers: { Authorization: 'Bearer ' + token }
      });
      if (resp.status === 401 || resp.status === 403) {
        window.location.href = '/login.html';
        return false;
      }
      if (!resp.ok) {
        mensaje.style.color = 'red';
        mensaje.textContent = 'No se pudo verificar acceso de administrador';
        return false;
      }
      const payload = decodeJwt(token);
      const username = payload && payload.sub ? payload.sub : 'admin';
      mensaje.style.color = 'green';
      mensaje.textContent = `Conectado como: ${username} (admin)`;
      return true;
    } catch (err) {
      window.location.href = '/login.html';
      return false;
    }
  }

  // --- Users management ---

  // Helper: detectar si el usuario tiene rol ADMIN
  function hasAdminRole(u) {
    return !!(u && u.roles && u.roles.some(r => (r.nombre || r) === 'ROLE_ADMIN'));
  }

  async function cargarUsuarios() {
    const token = getToken();
    try {
      const resp = await fetch('/api/usuarios', {
        headers: { Authorization: 'Bearer ' + token }
      });
      if (!resp.ok) {
        if (resp.status === 401 || resp.status === 403) {
          window.location.href = '/login.html';
          return;
        }
        mensaje.style.color = 'red';
        mensaje.textContent = 'No se pudieron cargar los usuarios';
        return;
      }
      const usuarios = await resp.json();
      const tablaUsuarios = document.getElementById('tablaUsuarios');
      tablaUsuarios.innerHTML = '';

      usuarios.forEach(u => {
        const tr = document.createElement('tr');

        const currentRole =
          u.roles && u.roles.length > 0 ? u.roles[0].nombre || u.roles[0] : '';

        const selectId = 'role_select_' + u.id;
        const options = AVAILABLE_ROLES.map(
          r => `<option value="${r}" ${r === currentRole ? 'selected' : ''}>${r}</option>`
        ).join('');

        const isAdminUser = hasAdminRole(u);
        const canDelete = !isAdminUser;        // NO se pueden borrar admins
        const canChangeRole = !isAdminUser;    // NO se puede cambiar el rol de admins

        const roleCellHtml = canChangeRole
          ? `<select id="${selectId}">${options}</select>`
          : `<span>${currentRole || 'ROLE_ADMIN'}</span>`;

        const applyRoleBtnHtml = canChangeRole
          ? `<button class="applyRole btn btn-light" data-id="${u.id}" data-select="${selectId}">Aplicar rol</button>`
          : '';

        tr.innerHTML = `
          <td>${u.id ?? ''}</td>
          <td>${u.username ?? ''}</td>
          <td>${u.email ?? ''}</td>
          <td>${u.proveedor ?? ''}</td>
          <td>${roleCellHtml}</td>
          <td>
            ${applyRoleBtnHtml}
            <button class="editUserBtn btn btn-secondary" data-id="${u.id}">Editar</button>
            ${canDelete ? `<button class="deleteUserBtn btn btn-danger" data-id="${u.id}" data-name="${u.username}">Eliminar</button>` : ''}
          </td>
        `;
        tablaUsuarios.appendChild(tr);
      });

      document
        .querySelectorAll('button.applyRole')
        .forEach(b => b.addEventListener('click', onApplyRole));
      document
        .querySelectorAll('button.editUserBtn')
        .forEach(b => b.addEventListener('click', onShowEditUser));
      document
        .querySelectorAll('button.deleteUserBtn')
        .forEach(b => b.addEventListener('click', onDeleteUser));
    } catch (err) {
      mensaje.style.color = 'red';
      mensaje.textContent = 'Error en conexión al cargar usuarios';
    }
  }

  async function onApplyRole(e) {
    const id = e.currentTarget.dataset.id;
    const selectId = e.currentTarget.dataset.select;
    const sel = document.getElementById(selectId);
    if (!sel) return;
    const roleName = sel.value;
    const ok = await showConfirm(`¿Cambiar rol del usuario ID ${id} a ${roleName}?`);
    if (!ok) return;
    try {
      const resp = await fetch('/api/usuarios/' + id + '/rol', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + getToken()
        },
        body: JSON.stringify({ roleName })
      });
      if (resp.ok) {
        cargarUsuarios();
        mensaje.style.color = 'green';
        mensaje.textContent = 'Rol actualizado';
      } else {
        const txt = await resp.text();
        mensaje.style.color = 'red';
        mensaje.textContent = 'Error al actualizar rol: ' + txt;
      }
    } catch (err) {
      mensaje.style.color = 'red';
      mensaje.textContent = 'Error en conexión';
    }
  }

  async function onShowEditUser(e) {
    const id = e.currentTarget.dataset.id;
    try {
      const token = getToken();
      const resp = await fetch('/api/usuarios/' + id, {
        headers: { Authorization: 'Bearer ' + token }
      });
      if (!resp.ok) {
        mensaje.style.color = 'red';
        mensaje.textContent = 'No se pudo cargar usuario';
        return;
      }
      const u = await resp.json();

      document.getElementById('editUserId').value = u.id;
      document.getElementById('editUsername').value = u.username || '';
      document.getElementById('editEmail').value = u.email || '';

      const editRoleSelect = document.getElementById('editRole');
      const currentRole =
        u.roles && u.roles.length > 0 ? u.roles[0].nombre || u.roles[0] : 'ROLE_EMPLEADO';

      if (editRoleSelect) {
        editRoleSelect.value = currentRole;

        const isAdminUser = hasAdminRole(u);
        // 🔒 Si el usuario es ADMIN, no permitimos cambiar su rol desde el modal
        editRoleSelect.disabled = isAdminUser;
        editRoleSelect.dataset.isAdminLocked = isAdminUser ? 'true' : 'false';
      }

      document.getElementById('editUserErrors').textContent = '';
      if (editUserModalTitle) editUserModalTitle.textContent = 'Editar usuario';
      editUserModal.style.display = 'flex';
    } catch (err) {
      mensaje.style.color = 'red';
      mensaje.textContent = 'Error al cargar usuario';
    }
  }

  cancelEditUser.addEventListener('click', () => {
    editUserModal.style.display = 'none';
  });

  // --- Eliminar usuario (solo no-admin) ---
  async function onDeleteUser(e) {
    const id = e.currentTarget.dataset.id;
    const name = e.currentTarget.dataset.name || '';
    const ok = await showConfirm(
      `¿Eliminar usuario ID ${id}${name ? ' (' + name + ')' : ''}? Esta acción no se puede deshacer.`
    );
    if (!ok) return;
    try {
      const resp = await fetch('/api/usuarios/' + id, {
        method: 'DELETE',
        headers: { Authorization: 'Bearer ' + getToken() }
      });
      if (resp.status === 403) {
        mensaje.style.color = 'red';
        mensaje.textContent = 'No se pueden eliminar usuarios con rol ADMIN';
        return;
      }
      if (resp.ok || resp.status === 204) {
        mensaje.style.color = 'green';
        mensaje.textContent = 'Usuario eliminado';
        cargarUsuarios();
      } else {
        mensaje.style.color = 'red';
        mensaje.textContent = 'No se pudo eliminar el usuario';
      }
    } catch (err) {
      mensaje.style.color = 'red';
      mensaje.textContent = 'Error en conexión al eliminar usuario';
    }
  }

  // crear usuario desde panel inferior (no modal)
  if (btnCreateUser) {
    btnCreateUser.addEventListener('click', async () => {
      if (!newUsernameInput || !newEmailInput || !newPasswordInput || !newRoleSelect) return;
      createUserErrors.textContent = '';
      const username = newUsernameInput.value.trim();
      const email = newEmailInput.value.trim();
      const password = newPasswordInput.value;
      const role = newRoleSelect.value || 'ROLE_EMPLEADO';

      if (!username || !email || !password) {
        createUserErrors.textContent = 'Username, email y contraseña son requeridos';
        return;
      }

      try {
        const token = getToken();
        const bodyCreate = { username, email, password };
        const respCreate = await fetch('/api/usuarios', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + token
          },
          body: JSON.stringify(bodyCreate)
        });
        if (!respCreate.ok) {
          const txt = await respCreate.text();
          createUserErrors.textContent = txt || 'No se pudo crear el usuario';
          return;
        }
        const created = await respCreate.json();
        if (role && role !== 'ROLE_EMPLEADO') {
          await fetch('/api/usuarios/' + created.id + '/rol', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: 'Bearer ' + token
            },
            body: JSON.stringify({ roleName: role })
          });
        }
        newUsernameInput.value = '';
        newEmailInput.value = '';
        newPasswordInput.value = '';
        newRoleSelect.value = 'ROLE_EMPLEADO';
        createUserErrors.textContent = '';
        mensaje.style.color = 'green';
        mensaje.textContent = 'Usuario creado correctamente';
        cargarUsuarios();
      } catch (err) {
        createUserErrors.textContent = 'Error en conexión';
      }
    });
  }

  editUserForm.addEventListener('submit', async ev => {
    ev.preventDefault();
    const id = document.getElementById('editUserId').value;
    const username = document.getElementById('editUsername').value.trim();
    const email = document.getElementById('editEmail').value.trim();
    const password = document.getElementById('editPassword').value;

    const roleSelect = document.getElementById('editRole');
    // 🔐 Si el select está deshabilitado (usuario admin), NO intentamos cambiar rol
    const role =
      roleSelect && !roleSelect.disabled ? roleSelect.value : null;

    if (!username || !email) {
      document.getElementById('editUserErrors').textContent =
        'Username y email son requeridos';
      return;
    }

    try {
      const token = getToken();
      const body = {};
      if (username) body.username = username;
      if (email) body.email = email;
      if (password) body.password = password;

      const resp = await fetch('/api/usuarios/' + id, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + token
        },
        body: JSON.stringify(body)
      });
      if (!resp.ok) {
        const txt = await resp.text();
        document.getElementById('editUserErrors').textContent = txt;
        return;
      }

      // Solo cambiamos rol si:
      //  - hay valor
      //  - el select NO está deshabilitado
      //  - y no es el rol por defecto ROLE_EMPLEADO
      if (role && role !== 'ROLE_EMPLEADO') {
        await fetch('/api/usuarios/' + id + '/rol', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + token
          },
          body: JSON.stringify({ roleName: role })
        });
      }

      editUserModal.style.display = 'none';
      cargarUsuarios();
      mensaje.style.color = 'green';
      mensaje.textContent = 'Usuario actualizado';
    } catch (err) {
      document.getElementById('editUserErrors').textContent = 'Error en conexión';
    }
  });

  // --- Categories management (igual que antes, solo usando helpers) ---

  async function cargarTablaCategoriasAdmin() {
    const token = getToken();
    try {
      const resp = await fetch('/api/categorias', {
        headers: { Authorization: 'Bearer ' + token }
      });
      if (!resp.ok) {
        if (resp.status === 401 || resp.status === 403) {
          window.location.href = '/login.html';
          return;
        }
        mensaje.style.color = 'red';
        mensaje.textContent = 'No se pudieron cargar las categorías';
        return;
      }
      const categorias = await resp.json();
      const tablaCategorias = document.getElementById('tablaCategorias');
      if (!tablaCategorias) return;
      tablaCategorias.innerHTML = '';
      categorias.forEach(cat => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${cat.id ?? ''}</td>
          <td>${cat.nombre ?? ''}</td>
          <td>${cat.descripcion ?? ''}</td>
          <td>
            <button class="editarCategoria btn btn-light" data-id="${cat.id}">Editar</button>
            <button class="borrarCategoria btn btn-danger" data-id="${cat.id}">Borrar</button>
          </td>
        `;
        tablaCategorias.appendChild(tr);
      });
      document
        .querySelectorAll('button.editarCategoria')
        .forEach(b => b.addEventListener('click', onShowEditCategoria));
      document
        .querySelectorAll('button.borrarCategoria')
        .forEach(b => b.addEventListener('click', onBorrarCategoria));
    } catch (err) {
      mensaje.style.color = 'red';
      mensaje.textContent = 'Error en conexión al cargar categorías';
    }
  }

  async function onShowEditCategoria(e) {
    const id = e.currentTarget.dataset.id;
    try {
      const token = getToken();
      const resp = await fetch('/api/categorias/' + id, {
        headers: { Authorization: 'Bearer ' + token }
      });
      if (!resp.ok) {
        mensaje.style.color = 'red';
        mensaje.textContent = 'No se pudo cargar categoría';
        return;
      }
      const cat = await resp.json();
      document.getElementById('editCategoryId').value = cat.id;
      document.getElementById('editCategoryNombre').value = cat.nombre || '';
      document.getElementById('editCategoryDescripcion').value =
        cat.descripcion || '';
      document.getElementById('editCategoryErrors').textContent = '';
      if (categoryModalTitle) categoryModalTitle.textContent = 'Editar categoría';
      if (editCategoryModal) editCategoryModal.style.display = 'flex';
    } catch (err) {
      mensaje.style.color = 'red';
      mensaje.textContent = 'Error al cargar categoría';
    }
  }

  async function onBorrarCategoria(e) {
    const id = e.currentTarget.dataset.id;
    const ok = await showConfirm(
      '¿Eliminar categoría ID ' + id + '? (Los productos asociados quedarán sin categoría)'
    );
    if (!ok) return;
    try {
      const resp = await fetch('/api/categorias/' + id, {
        method: 'DELETE',
        headers: { Authorization: 'Bearer ' + getToken() }
      });
      if (resp.ok || resp.status === 204) {
        cargarTablaCategoriasAdmin();
        cargarCategorias();
        mensaje.style.color = 'green';
        mensaje.textContent = 'Categoría eliminada';
      } else {
        mensaje.style.color = 'red';
        mensaje.textContent = 'No se pudo borrar categoría';
      }
    } catch (err) {
      mensaje.style.color = 'red';
      mensaje.textContent = 'Error en conexión';
    }
  }

  if (cancelEditCategory) {
    cancelEditCategory.addEventListener('click', () => {
      if (editCategoryModal) editCategoryModal.style.display = 'none';
    });
  }

  if (editCategoryForm) {
    editCategoryForm.addEventListener('submit', async ev => {
      ev.preventDefault();
      const id = document.getElementById('editCategoryId').value;
      const nombre = document.getElementById('editCategoryNombre').value.trim();
      const descripcion = document
        .getElementById('editCategoryDescripcion')
        .value.trim();
      if (!nombre) {
        document.getElementById('editCategoryErrors').textContent =
          'El nombre es requerido';
        return;
      }

      try {
        const token = getToken();
        const body = { nombre, descripcion };
        let resp;
        if (!id) {
          resp = await fetch('/api/categorias', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: 'Bearer ' + token
            },
            body: JSON.stringify(body)
          });
        } else {
          resp = await fetch('/api/categorias/' + id, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: 'Bearer ' + token
            },
            body: JSON.stringify(body)
          });
        }
        if (!resp.ok) {
          const txt = await resp.text();
          document.getElementById('editCategoryErrors').textContent = txt;
          return;
        }
        if (editCategoryModal) editCategoryModal.style.display = 'none';
        cargarTablaCategoriasAdmin();
        cargarCategorias();
        mensaje.style.color = 'green';
        mensaje.textContent = 'Categoría guardada';
      } catch (err) {
        document.getElementById('editCategoryErrors').textContent =
          'Error en conexión';
      }
    });
  }

  if (btnCrearCategoria) {
    btnCrearCategoria.addEventListener('click', () => {
      const idEl = document.getElementById('editCategoryId');
      const nomEl = document.getElementById('editCategoryNombre');
      const descEl = document.getElementById('editCategoryDescripcion');
      const errEl = document.getElementById('editCategoryErrors');
      if (idEl) idEl.value = '';
      if (nomEl) nomEl.value = '';
      if (descEl) descEl.value = '';
      if (errEl) errEl.textContent = '';
      if (categoryModalTitle) categoryModalTitle.textContent = 'Crear categoría';
      if (editCategoryModal) editCategoryModal.style.display = 'flex';
    });
  }

  if (btnRefreshCategorias) {
    btnRefreshCategorias.addEventListener('click', cargarTablaCategoriasAdmin);
  }

  // --- Products management ---
  let allCategories = [];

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
      allCategories = await resp.json();

      const filterSelect = document.getElementById('filterCategoria');
      if (filterSelect) {
        filterSelect.innerHTML = '<option value="">Todas las categorías</option>';
        allCategories.forEach(c => {
          const opt = document.createElement('option');
          opt.value = c.id;
          opt.textContent = c.nombre;
          filterSelect.appendChild(opt);
        });
      }

      const formSelect = document.getElementById('p_categoria');
      if (formSelect) {
        formSelect.innerHTML = '<option value="">Sin categoría</option>';
        allCategories.forEach(c => {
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

  async function cargar(categoriaId = null) {
    const token = getToken();
    try {
      let url = '/api/admin/productos';
      if (categoriaId) {
        url += '?categoriaId=' + categoriaId;
      }

      const resp = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
      if (!resp.ok) {
        if (resp.status === 403 || resp.status === 401) {
          localStorage.removeItem('token');
          window.location.href = '/login.html';
          return;
        }
        mensaje.style.color = 'red';
        mensaje.textContent = 'Error al cargar productos (STATUS: ' + resp.status + ')';
        return;
      }
      const data = await resp.json();

      tabla.innerHTML = '';
      data.forEach(p => {
        const tr = document.createElement('tr');
        const imgSrc = p.imagen ? p.imagen : PLACEHOLDER;
        const categoriaNombre = p.categoria ? p.categoria.nombre : 'Sin categoría';
        const low = isLowStock(p);

        if (low) tr.classList.add('low-stock-row');

        const stockHtml =
          (p.stock ?? '') +
          (low
            ? ' <span class="stock-badge stock-badge--low">Reponer</span>'
            : '');

        tr.innerHTML = `
          <td>${p.id ?? ''}</td>
          <td><img src="${imgSrc}" alt="${p.nombre || 'Producto'}" class="product-thumb" data-full="${imgSrc}"></td>
          <td>${p.nombre ?? ''}</td>
          <td>${p.precio ?? ''}</td>
          <td>${stockHtml}</td>
          <td>${p.stockMinimo ?? ''}</td>
          <td>${categoriaNombre}</td>
          <td>
            <button class="editar btn btn-light" data-id="${p.id}">Editar</button>
            <button class="borrar btn btn-danger" data-id="${p.id}">Borrar</button>
          </td>
        `;
        tabla.appendChild(tr);
      });
      document
        .querySelectorAll('button.editar')
        .forEach(b => b.addEventListener('click', onShowEditProduct));
      document
        .querySelectorAll('button.borrar')
        .forEach(b => b.addEventListener('click', onBorrar));
    } catch (err) {
      console.error('Error al cargar productos:', err);
      mensaje.style.color = 'red';
      mensaje.textContent = 'Error en conexión al cargar productos';
    }
  }

  function showCreateForm() {
    productFormTitle.textContent = 'Crear producto';
    hiddenId.value = '';
    dropPreview.innerHTML = '';
    productFormErrors.textContent = '';
    createForm.reset();
    createSection.style.display = 'block';
  }

  function hideCreateForm() {
    createSection.style.display = 'none';
  }

  async function onShowEditProduct(e) {
    const id = e.currentTarget.dataset.id;
    try {
      const token = getToken();
      const resp = await fetch('/api/admin/productos/' + id, {
        headers: { Authorization: 'Bearer ' + token }
      });
      if (!resp.ok) {
        mensaje.style.color = 'red';
        mensaje.textContent = 'No se pudo cargar producto';
        return;
      }
      const p = await resp.json();
      productFormTitle.textContent = 'Editar producto';
      hiddenId.value = p.id || '';
      document.getElementById('p_nombre').value = p.nombre || '';
      document.getElementById('p_descripcion').value = p.descripcion || '';
      document.getElementById('p_precio').value = p.precio != null ? p.precio : '';
      document.getElementById('p_stock').value = p.stock != null ? p.stock : '';
      document.getElementById('p_stockMinimo').value =
        p.stockMinimo != null ? p.stockMinimo : '';

      const categoriaSelect = document.getElementById('p_categoria');
      if (categoriaSelect && p.categoria && p.categoria.id) {
        categoriaSelect.value = p.categoria.id;
      } else if (categoriaSelect) {
        categoriaSelect.value = '';
      }

      dropPreview.innerHTML = p.imagen
        ? `<img src="${p.imagen}" style="max-width:128px;max-height:128px;object-fit:cover;"/>`
        : '';
      productFormErrors.textContent = '';
      createSection.style.display = 'block';
    } catch (err) {
      mensaje.style.color = 'red';
      mensaje.textContent = 'Error al cargar producto';
    }
  }

  async function onBorrar(e) {
    const id = e.currentTarget.dataset.id;
    const ok = await showConfirm('¿Eliminar producto ID ' + id + '?');
    if (!ok) return;
    try {
      const resp = await fetch('/api/admin/productos/' + id, {
        method: 'DELETE',
        headers: { Authorization: 'Bearer ' + getToken() }
      });
      if (resp.ok || resp.status === 204) {
        cargar();
        mensaje.style.color = 'green';
        mensaje.textContent = 'Producto eliminado';
      } else {
        mensaje.style.color = 'red';
        mensaje.textContent = 'No se pudo borrar';
      }
    } catch (err) {
      mensaje.style.color = 'red';
      mensaje.textContent = 'Error en conexión';
    }
  }

  createForm.addEventListener('submit', async ev => {
    ev.preventDefault();
    productFormErrors.textContent = '';
    const id = hiddenId.value;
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

    const formData = new FormData();
    formData.append('nombre', nombre);
    formData.append('descripcion', descripcion);
    formData.append('precio', precio);
    formData.append('stock', stock);
    formData.append('stockMinimo', stockMinimo);
    if (categoriaId) {
      formData.append('categoria.id', categoriaId);
    }
    const file = fileInput.files[0];
    if (file) formData.append('file', file);

    try {
      const token = getToken();
      let resp;
      if (!id) {
        resp = await fetch('/api/admin/productos', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + token },
          body: formData
        });
      } else {
        resp = await fetch('/api/admin/productos/' + id, {
          method: 'PUT',
          headers: { Authorization: 'Bearer ' + token },
          body: formData
        });
      }
      if (!resp.ok) {
        const txt = await resp.text();
        productFormErrors.textContent = 'Error: ' + txt;
        return;
      }
      hideCreateForm();
      createForm.reset();
      dropPreview.innerHTML = '';
      cargar();
      mensaje.style.color = 'green';
      mensaje.textContent = 'Producto guardado';
    } catch (err) {
      productFormErrors.textContent = 'Error en conexión';
    }
  });

  // Drag & drop handlers
  (function setupDragDrop() {
    if (!dropZone) return;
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
  })();

  function showConfirm(msg) {
    return new Promise(resolve => {
      confirmMessage.textContent = msg;
      confirmModal.style.display = 'flex';
      function cleanup() {
        confirmModal.style.display = 'none';
        confirmYes.removeEventListener('click', onYes);
        confirmNo.removeEventListener('click', onNo);
      }
      function onYes() {
        cleanup();
        resolve(true);
      }
      function onNo() {
        cleanup();
        resolve(false);
      }
      confirmYes.addEventListener('click', onYes);
      confirmNo.addEventListener('click', onNo);
    });
  }

  // Buscadores (usuarios y productos)

  const buscarUsuarioIdInput = document.getElementById('buscarUsuarioId');
  const btnBuscarUsuario = document.getElementById('btnBuscarUsuario');
  const btnLimpiarBusquedaUsuario = document.getElementById('btnLimpiarBusquedaUsuario');
  const usuarioBusquedaMensaje = document.getElementById('usuarioBusquedaMensaje');

  const buscarProductoIdAdminInput = document.getElementById('buscarProductoIdAdmin');
  const btnBuscarProductoAdmin = document.getElementById('btnBuscarProductoAdmin');
  const btnLimpiarBusquedaProductoAdmin = document.getElementById(
    'btnLimpiarBusquedaProductoAdmin'
  );
  const productoBusquedaMensajeAdmin = document.getElementById(
    'productoBusquedaMensajeAdmin'
  );

  async function buscarUsuarioPorId() {
    if (!buscarUsuarioIdInput) return;
    const valor = buscarUsuarioIdInput.value.trim();
    usuarioBusquedaMensaje.textContent = '';
    if (valor === '') {
      cargarUsuarios();
      return;
    }
    const id = parseInt(valor, 10);
    if (isNaN(id) || id <= 0) {
      usuarioBusquedaMensaje.textContent = 'ID inválido';
      return;
    }
    try {
      const resp = await fetch('/api/usuarios/' + id, {
        headers: { Authorization: 'Bearer ' + getToken() }
      });
      const tablaUsuarios = document.getElementById('tablaUsuarios');
      if (resp.status === 404) {
        tablaUsuarios.innerHTML = '';
        usuarioBusquedaMensaje.textContent = 'Usuario no encontrado';
        return;
      }
      if (!resp.ok) {
        usuarioBusquedaMensaje.textContent = 'Error en la búsqueda';
        cargarUsuarios();
        return;
      }
      const u = await resp.json();
      tablaUsuarios.innerHTML = '';
      const tr = document.createElement('tr');

      const currentRole =
        u.roles && u.roles.length > 0 ? u.roles[0].nombre || u.roles[0] : '';
      const selectId = 'role_select_' + u.id;
      const options = AVAILABLE_ROLES.map(
        r => `<option value="${r}" ${r === currentRole ? 'selected' : ''}>${r}</option>`
      ).join('');

      const isAdminUser = hasAdminRole(u);
      const canDelete = !isAdminUser;
      const canChangeRole = !isAdminUser;

      const roleCellHtml = canChangeRole
        ? `<select id="${selectId}">${options}</select>`
        : `<span>${currentRole || 'ROLE_ADMIN'}</span>`;

      const applyRoleBtnHtml = canChangeRole
        ? `<button class="applyRole btn btn-light" data-id="${u.id}" data-select="${selectId}">Aplicar rol</button>`
        : '';

      tr.innerHTML = `
        <td>${u.id ?? ''}</td>
        <td>${u.username ?? ''}</td>
        <td>${u.email ?? ''}</td>
        <td>${u.proveedor ?? ''}</td>
        <td>${roleCellHtml}</td>
        <td>
          ${applyRoleBtnHtml}
          <button class="editUserBtn btn btn-secondary" data-id="${u.id}">Editar</button>
          ${canDelete ? `<button class="deleteUserBtn btn btn-danger" data-id="${u.id}" data-name="${u.username}">Eliminar</button>` : ''}
        </td>`;
      tablaUsuarios.appendChild(tr);

      document
        .querySelectorAll('button.applyRole')
        .forEach(b => b.addEventListener('click', onApplyRole));
      document
        .querySelectorAll('button.editUserBtn')
        .forEach(b => b.addEventListener('click', onShowEditUser));
      document
        .querySelectorAll('button.deleteUserBtn')
        .forEach(b => b.addEventListener('click', onDeleteUser));
    } catch (e) {
      usuarioBusquedaMensaje.textContent = 'Error de conexión';
      cargarUsuarios();
    }
  }

  function limpiarBusquedaUsuario() {
    if (buscarUsuarioIdInput) buscarUsuarioIdInput.value = '';
    usuarioBusquedaMensaje.textContent = '';
    cargarUsuarios();
  }

  async function buscarProductoPorIdAdmin() {
    if (!buscarProductoIdAdminInput) return;
    const valor = buscarProductoIdAdminInput.value.trim();
    productoBusquedaMensajeAdmin.textContent = '';
    if (valor === '') {
      cargar();
      return;
    }
    const id = parseInt(valor, 10);
    if (isNaN(id) || id <= 0) {
      productoBusquedaMensajeAdmin.textContent = 'ID inválido';
      return;
    }
    try {
      const resp = await fetch('/api/admin/productos/' + id, {
        headers: { Authorization: 'Bearer ' + getToken() }
      });
      if (resp.status === 404) {
        tabla.innerHTML = '';
        productoBusquedaMensajeAdmin.textContent = 'Producto no encontrado';
        return;
      }
      if (!resp.ok) {
        productoBusquedaMensajeAdmin.textContent = 'Error en la búsqueda';
        cargar();
        return;
      }
      const p = await resp.json();
      tabla.innerHTML = '';
      const imgSrc = p.imagen ? p.imagen : PLACEHOLDER;
      const categoriaNombre = p.categoria ? p.categoria.nombre : 'Sin categoría';
      const low = isLowStock(p);
      const stockHtml =
        (p.stock ?? '') + (low ? ' <span class="stock-badge stock-badge--low">Reponer</span>' : '');
      const tr = document.createElement('tr');
      if (low) tr.classList.add('low-stock-row');
      tr.innerHTML = `
        <td>${p.id ?? ''}</td>
        <td><img src="${imgSrc}" alt="${p.nombre || 'Producto'}" class="product-thumb" data-full="${imgSrc}"></td>
        <td>${p.nombre ?? ''}</td>
        <td>${p.precio ?? ''}</td>
        <td>${stockHtml}</td>
        <td>${p.stockMinimo ?? ''}</td>
        <td>${categoriaNombre}</td>
        <td>
          <button class="editar btn btn-light" data-id="${p.id}">Editar</button>
          <button class="borrar btn btn-danger" data-id="${p.id}">Borrar</button>
        </td>`;
      tabla.appendChild(tr);
      document.querySelectorAll('button.editar').forEach(b => b.addEventListener('click', onShowEditProduct));
      document.querySelectorAll('button.borrar').forEach(b => b.addEventListener('click', onBorrar));
    } catch (e) {
      productoBusquedaMensajeAdmin.textContent = 'Error de conexión';
      cargar();
    }
  }

  // Wire refresh users button
  const btnRefreshUsers = document.getElementById('btnRefreshUsers');
  if (btnRefreshUsers) btnRefreshUsers.addEventListener('click', cargarUsuarios);

  if (btnBuscarUsuario) btnBuscarUsuario.addEventListener('click', buscarUsuarioPorId);
  if (btnLimpiarBusquedaUsuario)
    btnLimpiarBusquedaUsuario.addEventListener('click', limpiarBusquedaUsuario);
  if (btnBuscarProductoAdmin)
    btnBuscarProductoAdmin.addEventListener('click', buscarProductoPorIdAdmin);
  if (btnLimpiarBusquedaProductoAdmin)
    btnLimpiarBusquedaProductoAdmin.addEventListener(
      'click',
      limpiarBusquedaProductoAdmin
    );

  function limpiarBusquedaProductoAdmin() {
    if (buscarProductoIdAdminInput) buscarProductoIdAdminInput.value = '';
    productoBusquedaMensajeAdmin.textContent = '';
    cargar();
  }

  // Filtro por categoría
  const filterCategoria = document.getElementById('filterCategoria');
  if (filterCategoria) {
    filterCategoria.addEventListener('change', e => {
      const categoriaId = e.target.value;
      cargar(categoriaId || null);
    });
  }

  // Logout
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      if (window.agAuth) window.agAuth.logout();
      else {
        localStorage.removeItem('token');
        window.location.href = '/login.html';
      }
    });
  }

  if (btnCrear) btnCrear.addEventListener('click', showCreateForm);
  if (cancelCreate) cancelCreate.addEventListener('click', hideCreateForm);
  if (btnRefresh) btnRefresh.addEventListener('click', () => cargar());

  // Modal de imagen ampliada (compartido en esta página)
  (function setupImagePreview() {
    const modal = document.getElementById('imagePreviewModal');
    const modalImg = document.getElementById('imagePreviewModalImg');
    if (!modal || !modalImg) return;

    function close() {
      modal.classList.remove('open');
      modalImg.src = '';
    }

    modal.addEventListener('click', e => {
      if (e.target === modal) close();
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') close();
    });

    document.body.addEventListener('click', e => {
      const target = e.target;
      if (target && target.classList && target.classList.contains('product-thumb')) {
        const full = target.dataset.full || target.src;
        modalImg.src = full;
        modalImg.alt = target.alt || 'Producto';
        modal.classList.add('open');
      }
    });
  })();

  // inicial
  (async () => {
    const ok = await checkAccess();
    if (ok) {
      await cargarCategorias();
      cargarTablaCategoriasAdmin();
      cargar();
      cargarUsuarios();
    }
  })();
});
