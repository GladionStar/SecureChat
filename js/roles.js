// 🎭 Rol Yönetim Sistemi

let currentEditingRole = null;
let currentServerRoles = [];

// Sunucu ayarları açıldığında rolleri yükle
async function loadServerRoles() {
    if (!currentServer) return;
    
    try {
        const response = await API.roles.getRoles(currentServer.id);
        currentServerRoles = response.roles || [];
        renderRolesList();
    } catch (error) {
        console.error('Roller yüklenemedi:', error);
        showToast('Roller yüklenemedi: ' + error.message, 'error');
    }
}

// Rolleri listele
function renderRolesList() {
    const rolesList = document.getElementById('rolesList');
    if (!rolesList) return;
    
    rolesList.innerHTML = '';
    
    if (currentServerRoles.length === 0) {
        rolesList.innerHTML = '<p style="text-align: center; color: var(--text-secondary); padding: 40px;">Henüz rol oluşturulmamış.</p>';
        return;
    }
    
    currentServerRoles.forEach(role => {
        const roleItem = document.createElement('div');
        roleItem.className = 'role-item';
        roleItem.onclick = () => openEditRoleModal(role);
        
        const isEveryoneRole = role.name === '@everyone';
        const permCount = PermissionUtils.toArray(role.permissions).length;
        
        roleItem.innerHTML = `
            <div class="role-info">
                <div class="role-name-color">
                    <span class="role-color-dot" style="background: ${role.color};"></span>
                    <strong style="color: ${role.color};">${escapeHtml(role.name)}</strong>
                    ${isEveryoneRole ? '<span class="role-badge">Varsayılan</span>' : ''}
                </div>
                <p style="font-size: 12px; color: var(--text-secondary); margin-top: 4px;">
                    ${permCount} yetki ${role.hoist ? '• Ayrı göster' : ''} ${role.mentionable ? '• Mention edilebilir' : ''}
                </p>
            </div>
            <div class="role-actions">
                <button class="btn-icon" onclick="openEditRoleModal(${JSON.stringify(role).replace(/"/g, '&quot;')}); event.stopPropagation();" title="Düzenle">✏️</button>
            </div>
        `;
        
        rolesList.appendChild(roleItem);
    });
}

// Yeni rol oluştur modalı
function openCreateRoleModal() {
    currentEditingRole = null;
    
    document.getElementById('roleModalTitle').textContent = 'Yeni Rol Oluştur';
    document.getElementById('roleName').value = 'Yeni Rol';
    document.getElementById('roleColor').value = '#99AAB5';
    document.getElementById('roleColorHex').value = '#99AAB5';
    document.getElementById('roleHoist').checked = false;
    document.getElementById('roleMentionable').checked = false;
    document.getElementById('deleteRoleBtn').style.display = 'none';
    
    // Yetkiler container'ını doldur
    renderPermissionsUI(DEFAULT_PERMISSIONS);
    
    // Renk senkronizasyonu
    setupColorSync();
    
    openModal('roleModal');
}

// Rol düzenle modalı
function openEditRoleModal(role) {
    if (typeof role === 'string') {
        role = JSON.parse(role.replace(/&quot;/g, '"'));
    }
    
    currentEditingRole = role;
    
    document.getElementById('roleModalTitle').textContent = 'Rol Düzenle: ' + role.name;
    document.getElementById('roleName').value = role.name;
    document.getElementById('roleColor').value = role.color;
    document.getElementById('roleColorHex').value = role.color;
    document.getElementById('roleHoist').checked = role.hoist == 1;
    document.getElementById('roleMentionable').checked = role.mentionable == 1;
    
    // @everyone rolü silinemez
    const deleteBtn = document.getElementById('deleteRoleBtn');
    deleteBtn.style.display = role.name === '@everyone' ? 'none' : 'block';
    
    // Yetkiler container'ını doldur
    renderPermissionsUI(parseInt(role.permissions));
    
    // Renk senkronizasyonu
    setupColorSync();
    
    openModal('roleModal');
}

// Renk picker senkronizasyonu
function setupColorSync() {
    const colorPicker = document.getElementById('roleColor');
    const colorHex = document.getElementById('roleColorHex');
    
    colorPicker.oninput = function() {
        colorHex.value = this.value.toUpperCase();
    };
    
    colorHex.oninput = function() {
        if (/^#[0-9A-F]{6}$/i.test(this.value)) {
            colorPicker.value = this.value;
        }
    };
}

// Yetki arayüzünü render et
function renderPermissionsUI(currentPermissions) {
    const container = document.getElementById('permissionsContainer');
    if (!container) return;
    
    container.innerHTML = '';
    
    // Her permission grubu için
    Object.entries(PERMISSION_GROUPS).forEach(([groupKey, group]) => {
        const groupDiv = document.createElement('div');
        groupDiv.className = 'permission-group';
        
        const groupTitle = document.createElement('h4');
        groupTitle.style.cssText = 'color: var(--text-primary); margin-bottom: 12px; font-size: 14px; font-weight: 600;';
        groupTitle.textContent = group.name;
        groupDiv.appendChild(groupTitle);
        
        // Grup içindeki her yetki için
        group.permissions.forEach(perm => {
            const permValue = PERMISSIONS[perm.key];
            const hasPermission = PermissionUtils.has(currentPermissions, permValue);
            
            const permDiv = document.createElement('div');
            permDiv.className = 'permission-item';
            permDiv.innerHTML = `
                <label style="display: flex; align-items: flex-start; gap: 12px; cursor: pointer;">
                    <input type="checkbox" 
                           data-permission="${perm.key}" 
                           ${hasPermission ? 'checked' : ''}
                           style="margin-top: 2px;">
                    <div>
                        <div style="color: var(--text-primary); font-weight: 500; margin-bottom: 2px;">${perm.name}</div>
                        <div style="color: var(--text-secondary); font-size: 12px;">${perm.desc}</div>
                    </div>
                </label>
            `;
            groupDiv.appendChild(permDiv);
        });
        
        container.appendChild(groupDiv);
        
        // Grup arası boşluk
        const spacer = document.createElement('div');
        spacer.style.height = '16px';
        container.appendChild(spacer);
    });
    
    // ADMINISTRATOR checkbox'ına özel davranış
    const adminCheckbox = container.querySelector('[data-permission="ADMINISTRATOR"]');
    if (adminCheckbox) {
        adminCheckbox.addEventListener('change', function() {
            if (this.checked) {
                // Tüm checkboxları işaretle ve disable et
                container.querySelectorAll('input[type="checkbox"]').forEach(cb => {
                    if (cb !== this) {
                        cb.checked = true;
                        cb.disabled = true;
                    }
                });
            } else {
                // Diğer checkboxları enable et
                container.querySelectorAll('input[type="checkbox"]').forEach(cb => {
                    cb.disabled = false;
                });
            }
        });
        
        // İlk yüklemede kontrol et
        if (adminCheckbox.checked) {
            adminCheckbox.dispatchEvent(new Event('change'));
        }
    }
}

// Rolü kaydet
async function handleSaveRole() {
    const roleName = document.getElementById('roleName').value.trim();
    const roleColor = document.getElementById('roleColor').value;
    const roleHoist = document.getElementById('roleHoist').checked ? 1 : 0;
    const roleMentionable = document.getElementById('roleMentionable').checked ? 1 : 0;
    
    if (!roleName) {
        showToast('Lütfen rol adı girin', 'error');
        return;
    }
    
    // Yetkileri topla
    let permissions = 0;
    document.querySelectorAll('#permissionsContainer input[type="checkbox"]:checked').forEach(checkbox => {
        const permKey = checkbox.dataset.permission;
        permissions |= PERMISSIONS[permKey];
    });
    
    try {
        if (currentEditingRole) {
            // Güncelle
            await API.roles.updateRole(currentEditingRole.id, {
                name: roleName,
                color: roleColor,
                permissions: permissions,
                hoist: roleHoist,
                mentionable: roleMentionable
            });
            showToast('Rol güncellendi! 🎭', 'success');
        } else {
            // Yeni oluştur
            await API.roles.createRole(currentServer.id, {
                name: roleName,
                color: roleColor,
                permissions: permissions,
                hoist: roleHoist,
                mentionable: roleMentionable
            });
            showToast('Rol oluşturuldu! 🎭', 'success');
        }
        
        closeModal('roleModal');
        await loadServerRoles();
    } catch (error) {
        console.error('Rol kaydetme hatası:', error);
        showToast('Rol kaydedilemedi: ' + error.message, 'error');
    }
}

// Rolü sil
async function handleDeleteRole() {
    if (!currentEditingRole) return;
    
    if (!confirm(`"${currentEditingRole.name}" rolünü silmek istediğinizden emin misiniz?`)) {
        return;
    }
    
    try {
        await API.roles.deleteRole(currentEditingRole.id);
        showToast('Rol silindi! 🗑️', 'success');
        closeModal('roleModal');
        await loadServerRoles();
    } catch (error) {
        console.error('Rol silme hatası:', error);
        showToast('Rol silinemedi: ' + error.message, 'error');
    }
}

// Global olarak erişilebilir yap
window.loadServerRoles = loadServerRoles;
window.openCreateRoleModal = openCreateRoleModal;
window.openEditRoleModal = openEditRoleModal;
window.handleSaveRole = handleSaveRole;
window.handleDeleteRole = handleDeleteRole;




