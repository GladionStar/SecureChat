// Mobile Gesture Manager - Discord-style Swipe Navigation
const MobileGestureManager = {
    isTouch: false,
    startX: 0,
    startY: 0,
    currentX: 0,
    currentY: 0,
    isDragging: false,
    threshold: 50, // Minimum swipe distance
    maxVerticalThreshold: 100, // Maximum vertical movement allowed
    serverSidebarOpen: false,
    memberListOpen: false,
    
    init() {
        console.log('🎯 Mobile Gestures initializing...');
        
        // Dokunmatik desteği kontrol et
        this.isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
        
        if (!this.isTouch) {
            console.log('⚠️ Touch not supported, skipping mobile gestures');
            return;
        }
        
        // Overlay'leri oluştur
        this.createOverlays();
        
        // Event listener'ları ekle
        this.attachEventListeners();
        
        // İlk responsive kontrolü
        this.checkResponsiveMode();
        
        // Window resize dinle
        window.addEventListener('resize', () => this.checkResponsiveMode());
        
        console.log('✅ Mobile Gestures initialized');
    },
    
    createOverlays() {
        // Sol overlay (Server Sidebar için)
        const leftOverlay = document.createElement('div');
        leftOverlay.id = 'leftOverlay';
        leftOverlay.className = 'mobile-overlay left';
        leftOverlay.onclick = () => this.closeServerSidebar();
        document.body.appendChild(leftOverlay);
        
        // Sağ overlay (Member List için)
        const rightOverlay = document.createElement('div');
        rightOverlay.id = 'rightOverlay';
        rightOverlay.className = 'mobile-overlay right';
        rightOverlay.onclick = () => this.closeMemberList();
        document.body.appendChild(rightOverlay);
    },
    
    checkResponsiveMode() {
        const isMobile = window.innerWidth <= 768;
        document.body.classList.toggle('mobile-mode', isMobile);
        
        if (isMobile) {
            // Mobilde başlangıçta sidebar'ları gizle
            this.closeServerSidebar();
            this.closeMemberList();
        } else {
            // Desktop'ta sidebar'ları göster
            this.serverSidebarOpen = false;
            this.memberListOpen = false;
            document.querySelector('.server-sidebar')?.classList.remove('mobile-open');
            document.querySelector('.member-list')?.classList.remove('mobile-open');
            document.querySelector('.channel-sidebar')?.classList.remove('mobile-shifted');
            document.getElementById('leftOverlay')?.classList.remove('active');
            document.getElementById('rightOverlay')?.classList.remove('active');
        }
    },
    
    attachEventListeners() {
        const chatContainer = document.querySelector('.chat-container');
        if (!chatContainer) return;
        
        // Touch events
        chatContainer.addEventListener('touchstart', (e) => this.handleTouchStart(e), { passive: false });
        chatContainer.addEventListener('touchmove', (e) => this.handleTouchMove(e), { passive: false });
        chatContainer.addEventListener('touchend', (e) => this.handleTouchEnd(e), { passive: false });
        
        // Hamburger menü butonları ekle
        this.createMenuButtons();
    },
    
    createMenuButtons() {
        const chatHeader = document.querySelector('.chat-header');
        if (!chatHeader) return;
        
        // Sol menü butonu (Sunucular/Kanallar için)
        const leftMenuBtn = document.createElement('button');
        leftMenuBtn.className = 'mobile-menu-btn left';
        leftMenuBtn.innerHTML = `
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                <path d="M3 6h18v2H3V6zm0 5h18v2H3v-2zm0 5h18v2H3v-2z"/>
            </svg>
        `;
        leftMenuBtn.onclick = () => this.toggleServerSidebar();
        
        // Sağ menü butonu (Üye listesi için) - zaten var, sadece toggle ekleyelim
        const existingMemberBtn = document.getElementById('memberListBtn');
        if (existingMemberBtn) {
            existingMemberBtn.onclick = () => this.toggleMemberList();
        }
        
        // Channel info'nun soluna ekle
        const channelInfo = chatHeader.querySelector('.channel-info');
        if (channelInfo) {
            chatHeader.insertBefore(leftMenuBtn, channelInfo);
        }
    },
    
    handleTouchStart(e) {
        if (window.innerWidth > 768) return; // Sadece mobilde
        
        const touch = e.touches[0];
        this.startX = touch.clientX;
        this.startY = touch.clientY;
        this.isDragging = false;
        
        // Edge'den başlatıldı mı kontrol et
        const edgeThreshold = 30;
        if (this.startX < edgeThreshold && !this.serverSidebarOpen) {
            // Sol kenardan başladı - Server sidebar açılabilir
            this.isDragging = true;
        } else if (this.startX > window.innerWidth - edgeThreshold && !this.memberListOpen) {
            // Sağ kenardan başladı - Member list açılabilir
            this.isDragging = true;
        }
    },
    
    handleTouchMove(e) {
        if (!this.isDragging || window.innerWidth > 768) return;
        
        const touch = e.touches[0];
        this.currentX = touch.clientX;
        this.currentY = touch.clientY;
        
        const deltaX = this.currentX - this.startX;
        const deltaY = Math.abs(this.currentY - this.startY);
        
        // Dikey kaydırma çok fazlaysa iptal et
        if (deltaY > this.maxVerticalThreshold) {
            this.isDragging = false;
            return;
        }
        
        // Sürükleme efekti uygula
        if (Math.abs(deltaX) > 10) {
            e.preventDefault(); // Scroll'u engelle
            
            const serverSidebar = document.querySelector('.server-sidebar');
            const channelSidebar = document.querySelector('.channel-sidebar');
            const memberList = document.querySelector('.member-list');
            
            // Sola kaydırma (Server sidebar)
            if (deltaX > 0 && this.startX < 30) {
                const translateX = Math.min(deltaX, 312); // Max sidebar width
                if (serverSidebar) serverSidebar.style.transform = `translateX(${translateX - 312}px)`;
                if (channelSidebar) channelSidebar.style.transform = `translateX(${translateX - 312}px)`;
            }
            
            // Sağa kaydırma (Member list)
            if (deltaX < 0 && this.startX > window.innerWidth - 30) {
                const translateX = Math.max(deltaX, -240); // Max member list width
                if (memberList) memberList.style.transform = `translateX(${Math.abs(translateX)}px)`;
            }
        }
    },
    
    handleTouchEnd(e) {
        if (!this.isDragging || window.innerWidth > 768) {
            this.isDragging = false;
            return;
        }
        
        const deltaX = this.currentX - this.startX;
        const deltaY = Math.abs(this.currentY - this.startY);
        
        // Dikey kaydırma kontrolü
        if (deltaY > this.maxVerticalThreshold) {
            this.resetTransforms();
            this.isDragging = false;
            return;
        }
        
        // Sola kaydırma - Server sidebar aç
        if (deltaX > this.threshold && this.startX < 30) {
            this.openServerSidebar();
        }
        // Sağa kaydırma - Member list aç
        else if (deltaX < -this.threshold && this.startX > window.innerWidth - 30) {
            this.openMemberList();
        }
        // Threshold'a ulaşmadı - geri al
        else {
            this.resetTransforms();
        }
        
        this.isDragging = false;
    },
    
    openServerSidebar() {
        if (window.innerWidth > 768) return;
        
        const serverSidebar = document.querySelector('.server-sidebar');
        const channelSidebar = document.querySelector('.channel-sidebar');
        const leftOverlay = document.getElementById('leftOverlay');
        
        if (serverSidebar) {
            serverSidebar.classList.add('mobile-open');
            serverSidebar.style.transform = '';
        }
        if (channelSidebar) {
            channelSidebar.classList.add('mobile-open');
            channelSidebar.style.transform = '';
        }
        if (leftOverlay) {
            leftOverlay.classList.add('active');
        }
        
        this.serverSidebarOpen = true;
        document.body.classList.add('sidebar-open');
    },
    
    closeServerSidebar() {
        const serverSidebar = document.querySelector('.server-sidebar');
        const channelSidebar = document.querySelector('.channel-sidebar');
        const leftOverlay = document.getElementById('leftOverlay');
        
        if (serverSidebar) {
            serverSidebar.classList.remove('mobile-open');
        }
        if (channelSidebar) {
            channelSidebar.classList.remove('mobile-open');
        }
        if (leftOverlay) {
            leftOverlay.classList.remove('active');
        }
        
        this.serverSidebarOpen = false;
        document.body.classList.remove('sidebar-open');
    },
    
    toggleServerSidebar() {
        if (this.serverSidebarOpen) {
            this.closeServerSidebar();
        } else {
            this.openServerSidebar();
        }
    },
    
    openMemberList() {
        if (window.innerWidth > 768) return;
        
        const memberList = document.querySelector('.member-list');
        const rightOverlay = document.getElementById('rightOverlay');
        
        if (memberList) {
            memberList.classList.add('mobile-open');
            memberList.style.transform = '';
            memberList.style.display = 'block';
        }
        if (rightOverlay) {
            rightOverlay.classList.add('active');
        }
        
        this.memberListOpen = true;
        document.body.classList.add('member-list-open');
    },
    
    closeMemberList() {
        const memberList = document.querySelector('.member-list');
        const rightOverlay = document.getElementById('rightOverlay');
        
        if (memberList) {
            memberList.classList.remove('mobile-open');
        }
        if (rightOverlay) {
            rightOverlay.classList.remove('active');
        }
        
        this.memberListOpen = false;
        document.body.classList.remove('member-list-open');
    },
    
    toggleMemberList() {
        if (this.memberListOpen) {
            this.closeMemberList();
        } else {
            this.openMemberList();
        }
    },
    
    resetTransforms() {
        const serverSidebar = document.querySelector('.server-sidebar');
        const channelSidebar = document.querySelector('.channel-sidebar');
        const memberList = document.querySelector('.member-list');
        
        if (serverSidebar) serverSidebar.style.transform = '';
        if (channelSidebar) channelSidebar.style.transform = '';
        if (memberList) memberList.style.transform = '';
    }
};

// Sayfa yüklendiğinde başlat
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => MobileGestureManager.init());
} else {
    MobileGestureManager.init();
}

// Global erişim için
window.MobileGestureManager = MobileGestureManager;


