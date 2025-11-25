/**
 * Pharaoh AI Tour Guide - Main JavaScript
 * Handles all UI interactions across the application
 */

// ============ Global State ============
const PharaohApp = {
    currentMode: 'smart',
    isProcessing: false,
    chatHistory: [],
    savedNotes: [],
    currentImages: [],
    imageIndex: 0
};

// ============ Utility Functions ============
const Utils = {
    // Get CSRF Token
    getCSRFToken() {
        const name = 'csrftoken';
        const cookies = document.cookie.split(';');
        for (let cookie of cookies) {
            const [key, value] = cookie.trim().split('=');
            if (key === name) return value;
        }
        // Try meta tag fallback
        const meta = document.querySelector('meta[name="csrf-token"]');
        return meta ? meta.getAttribute('content') : '';
    },

    // Format time
    formatTime(date) {
        return date.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        });
    },

    // Format date
    formatDate(date) {
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    },

    // Format markdown-like text to HTML
    formatMessage(text) {
        if (!text) return '';
        
        return text
            // Code blocks
            .replace(/```(\w+)?\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>')
            // Inline code
            .replace(/`([^`]+)`/g, '<code>$1</code>')
            // Bold
            .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
            // Italic
            .replace(/\*([^*]+)\*/g, '<em>$1</em>')
            // Line breaks
            .replace(/\n/g, '<br>')
            // Lists
            .replace(/^- (.+)/gm, '<li>$1</li>')
            // Links
            .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    },

    // Debounce function
    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    },

    // Generate unique ID
    generateId() {
        return 'id_' + Math.random().toString(36).substr(2, 9);
    }
};

// ============ Navigation Module ============
const Navigation = {
    init() {
        this.navbar = document.querySelector('.navbar');
        this.mobileBtn = document.querySelector('.mobile-menu-btn');
        this.drawer = document.querySelector('.mobile-drawer');
        this.drawerOverlay = document.querySelector('.drawer-overlay');
        this.drawerClose = document.querySelector('.drawer-close');

        this.bindEvents();
        this.handleScroll();
    },

    bindEvents() {
        // Scroll effect
        window.addEventListener('scroll', Utils.debounce(() => this.handleScroll(), 10));

        // Mobile menu
        if (this.mobileBtn) {
            this.mobileBtn.addEventListener('click', () => this.openDrawer());
        }
        if (this.drawerClose) {
            this.drawerClose.addEventListener('click', () => this.closeDrawer());
        }
        if (this.drawerOverlay) {
            this.drawerOverlay.addEventListener('click', () => this.closeDrawer());
        }

        // Smooth scroll for anchor links
        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', (e) => {
                const href = anchor.getAttribute('href');
                if (href && href.length > 1) {
                    const target = document.querySelector(href);
                    if (target) {
                        e.preventDefault();
                        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        this.closeDrawer();
                    }
                }
            });
        });
    },

    handleScroll() {
        if (this.navbar) {
            if (window.scrollY > 50) {
                this.navbar.classList.add('scrolled');
            } else {
                this.navbar.classList.remove('scrolled');
            }
        }
    },

    openDrawer() {
        if (this.drawer) this.drawer.classList.add('active');
        if (this.drawerOverlay) this.drawerOverlay.classList.add('active');
        document.body.style.overflow = 'hidden';
    },

    closeDrawer() {
        if (this.drawer) this.drawer.classList.remove('active');
        if (this.drawerOverlay) this.drawerOverlay.classList.remove('active');
        document.body.style.overflow = '';
    }
};

// ============ Chat Module ============
const Chat = {
    init() {
        this.messagesContainer = document.querySelector('.chat-messages');
        this.inputWrapper = document.querySelector('.input-wrapper');
        this.textarea = document.querySelector('.input-wrapper textarea');
        this.sendBtn = document.querySelector('.send-btn');
        this.charCount = document.querySelector('.char-count');
        this.typingIndicator = document.querySelector('.typing-indicator');
        this.welcomeSection = document.querySelector('.chat-welcome');
        this.sidebarToggle = document.querySelector('.sidebar-toggle');
        this.chatSidebar = document.querySelector('.chat-sidebar');
        this.imageModal = document.querySelector('.image-modal');

        if (!this.messagesContainer) return;

        this.bindEvents();
        this.loadChatHistory();
    },

    bindEvents() {
        // Send message
        if (this.sendBtn) {
            this.sendBtn.addEventListener('click', () => this.sendMessage());
        }

        // Textarea events
        if (this.textarea) {
            this.textarea.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    this.sendMessage();
                }
            });

            this.textarea.addEventListener('input', () => {
                this.autoResize();
                this.updateCharCount();
            });
        }

        // Mode selector
        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const mode = btn.dataset.mode;
                this.setMode(mode);
            });
        });

        // Quick topics
        document.querySelectorAll('.topic-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                if (this.textarea) {
                    this.textarea.value = btn.textContent.trim();
                    this.sendMessage();
                }
            });
        });

        // Suggested questions
        document.querySelectorAll('.suggested-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                if (this.textarea) {
                    this.textarea.value = btn.textContent.trim();
                    this.sendMessage();
                }
            });
        });

        // Sidebar toggle (mobile)
        if (this.sidebarToggle) {
            this.sidebarToggle.addEventListener('click', () => {
                if (this.chatSidebar) {
                    this.chatSidebar.classList.toggle('active');
                }
            });
        }

        // New chat button
        const newChatBtn = document.querySelector('.new-chat-btn');
        if (newChatBtn) {
            newChatBtn.addEventListener('click', () => this.clearChat());
        }

        // Image modal
        if (this.imageModal) {
            const closeBtn = this.imageModal.querySelector('.modal-close');
            const prevBtn = this.imageModal.querySelector('.modal-nav.prev');
            const nextBtn = this.imageModal.querySelector('.modal-nav.next');

            if (closeBtn) closeBtn.addEventListener('click', () => this.closeImageModal());
            if (prevBtn) prevBtn.addEventListener('click', () => this.navigateImage(-1));
            if (nextBtn) nextBtn.addEventListener('click', () => this.navigateImage(1));

            this.imageModal.addEventListener('click', (e) => {
                if (e.target === this.imageModal) this.closeImageModal();
            });
        }

        // History items
        document.querySelectorAll('.history-item').forEach(item => {
            item.addEventListener('click', () => {
                // Load history conversation
                const title = item.querySelector('span')?.textContent;
                if (title) {
                    this.loadConversation(title);
                }
            });
        });
    },

    setMode(mode) {
        PharaohApp.currentMode = mode;
        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.mode === mode);
        });

        // Update mode indicator in header
        const modeIndicator = document.querySelector('.mode-indicator span:last-child');
        if (modeIndicator) {
            const modeNames = {
                smart: 'Smart Mode',
                document: 'Document Search',
                web: 'Web Search',
                image: 'Image Search'
            };
            modeIndicator.textContent = modeNames[mode] || 'Smart Mode';
        }
    },

    autoResize() {
        if (this.textarea) {
            this.textarea.style.height = 'auto';
            this.textarea.style.height = Math.min(this.textarea.scrollHeight, 150) + 'px';
        }
    },

    updateCharCount() {
        if (this.charCount && this.textarea) {
            const count = this.textarea.value.length;
            this.charCount.textContent = `${count}/2000`;
        }
    },

    async sendMessage() {
        if (!this.textarea || PharaohApp.isProcessing) return;

        const message = this.textarea.value.trim();
        if (!message) return;

        PharaohApp.isProcessing = true;
        this.textarea.value = '';
        this.autoResize();
        this.updateCharCount();

        // Hide welcome section
        if (this.welcomeSection) {
            this.welcomeSection.style.display = 'none';
        }

        // Add user message
        this.addMessage(message, 'user');

        // Show typing indicator
        this.showTyping();

        try {
            // Use streaming API
            await this.callStreamingAPI(message);
        } catch (error) {
            this.hideTyping();
            console.error('Chat error:', error);
            this.addMessage('Sorry, there was a connection error. Please check your connection and try again.', 'ai');
        }

        PharaohApp.isProcessing = false;
    },

    async callStreamingAPI(message) {
        // Determine query type based on mode and message
        let queryType = 'general';
        const lowerMessage = message.toLowerCase();

        if (PharaohApp.currentMode === 'image' ||
            lowerMessage.includes('image') || lowerMessage.includes('photo') ||
            lowerMessage.includes('picture') || lowerMessage.includes('show me')) {
            queryType = 'image';
        } else if (PharaohApp.currentMode === 'web' ||
            lowerMessage.includes('search') || lowerMessage.includes('latest') ||
            lowerMessage.includes('news') || lowerMessage.includes('current')) {
            queryType = 'web';
        } else if (PharaohApp.currentMode === 'document') {
            queryType = 'document';
        }

        // Create the AI message element first (for streaming into)
        const messageDiv = document.createElement('div');
        messageDiv.className = 'chat-message ai';
        const messageId = Utils.generateId();
        messageDiv.id = messageId;
        
        messageDiv.innerHTML = `
            <div class="message-avatar">𓂀</div>
            <div class="message-bubble">
                <div class="message-text"></div>
                <div class="message-images-container"></div>
                <div class="message-meta">
                    <span class="message-time">${Utils.formatTime(new Date())}</span>
                    <div class="message-actions">
                        <button class="message-action-btn" onclick="Chat.copyMessage('${messageId}')" title="Copy">
                            <i class="fas fa-copy"></i>
                        </button>
                        <button class="message-action-btn" onclick="Chat.saveToNotebook('${messageId}')" title="Save to Notebook">
                            <i class="fas fa-bookmark"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;

        // Hide typing and add the message element
        this.hideTyping();
        this.messagesContainer.appendChild(messageDiv);
        this.scrollToBottom();

        const textElement = messageDiv.querySelector('.message-text');
        const imagesContainer = messageDiv.querySelector('.message-images-container');
        let fullText = '';

        try {
            const response = await fetch('/api/chat/stream/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': Utils.getCSRFToken()
                },
                body: JSON.stringify({
                    message: message,
                    mode: PharaohApp.currentMode,
                    query_type: queryType
                })
            });

            if (!response.ok) {
                throw new Error('Stream failed');
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                const chunk = decoder.decode(value);
                const lines = chunk.split('\n');

                for (const line of lines) {
                    if (line.startsWith('data: ')) {
                        try {
                            const data = JSON.parse(line.slice(6));
                            
                            if (data.type === 'text') {
                                fullText += data.content;
                                textElement.innerHTML = Utils.formatMessage(fullText);
                                this.scrollToBottom();
                            } else if (data.type === 'images' && data.images && data.images.length > 0) {
                                imagesContainer.innerHTML = `
                                    <div class="image-results">
                                        ${data.images.slice(0, 4).map((img, index) => `
                                            <div class="result-image" onclick="Chat.openImageModal(${JSON.stringify(data.images).replace(/"/g, '&quot;')}, ${index})">
                                                <img src="${img.thumbnail || img.url}" alt="${img.title || 'Image'}" 
                                                     onerror="this.parentElement.style.display='none'">
                                            </div>
                                        `).join('')}
                                    </div>
                                `;
                            } else if (data.type === 'error') {
                                textElement.innerHTML = `<span class="error-text">Error: ${data.error}</span>`;
                            }
                        } catch (e) {
                            // Ignore parse errors for incomplete chunks
                        }
                    }
                }
            }

            // Store the full content for copy/save and mark as complete
            messageDiv.dataset.content = fullText;
            messageDiv.classList.add('complete');
            PharaohApp.chatHistory.push({ sender: 'ai', text: fullText, timestamp: new Date() });

        } catch (error) {
            console.error('Streaming error:', error);
            messageDiv.classList.add('complete');
            // Fallback to non-streaming API
            await this.callAPIFallback(message, textElement, imagesContainer, messageDiv);
        }
    },

    async callAPIFallback(message, textElement, imagesContainer, messageDiv) {
        // Fallback to regular API if streaming fails
        let queryType = 'general';
        const lowerMessage = message.toLowerCase();

        if (PharaohApp.currentMode === 'image' ||
            lowerMessage.includes('image') || lowerMessage.includes('photo') ||
            lowerMessage.includes('picture') || lowerMessage.includes('show me')) {
            queryType = 'image';
        } else if (PharaohApp.currentMode === 'web' ||
            lowerMessage.includes('search') || lowerMessage.includes('latest') ||
            lowerMessage.includes('news') || lowerMessage.includes('current')) {
            queryType = 'web';
        } else if (PharaohApp.currentMode === 'document') {
            queryType = 'document';
        }

        try {
            const response = await fetch('/api/chat/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': Utils.getCSRFToken()
                },
                body: JSON.stringify({
                    message: message,
                    mode: PharaohApp.currentMode,
                    query_type: queryType
                })
            });

            const data = await response.json();
            
            if (data.success) {
                textElement.innerHTML = Utils.formatMessage(data.response);
                messageDiv.dataset.content = data.response;
                messageDiv.classList.remove('streaming');
                messageDiv.classList.add('complete');
                
                if (data.images && data.images.length > 0) {
                    imagesContainer.innerHTML = `
                        <div class="image-results">
                            ${data.images.slice(0, 4).map((img, index) => `
                                <div class="result-image" onclick="Chat.openImageModal(${JSON.stringify(data.images).replace(/"/g, '&quot;')}, ${index})">
                                    <img src="${img.thumbnail || img.url}" alt="${img.title || 'Image'}" 
                                         onerror="this.parentElement.style.display='none'">
                                </div>
                            `).join('')}
                        </div>
                    `;
                }
                
                PharaohApp.chatHistory.push({ sender: 'ai', text: data.response, timestamp: new Date() });
            } else {
                messageDiv.classList.remove('streaming');
                messageDiv.classList.add('complete');
                textElement.innerHTML = 'I apologize, but I encountered an error. Please try again.';
            }
        } catch (error) {
            messageDiv.classList.remove('streaming');
            messageDiv.classList.add('complete');
            textElement.innerHTML = 'Sorry, there was a connection error. Please try again.';
        }
    },

    async callAPI(message) {
        // Determine query type based on mode and message
        let queryType = 'general';
        const lowerMessage = message.toLowerCase();

        if (PharaohApp.currentMode === 'image' ||
            lowerMessage.includes('image') || lowerMessage.includes('photo') ||
            lowerMessage.includes('picture') || lowerMessage.includes('show me')) {
            queryType = 'image';
        } else if (PharaohApp.currentMode === 'web' ||
            lowerMessage.includes('search') || lowerMessage.includes('latest') ||
            lowerMessage.includes('news') || lowerMessage.includes('current')) {
            queryType = 'web';
        } else if (PharaohApp.currentMode === 'document') {
            queryType = 'document';
        }

        const response = await fetch('/api/chat/', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': Utils.getCSRFToken()
            },
            body: JSON.stringify({
                message: message,
                mode: PharaohApp.currentMode,
                query_type: queryType
            })
        });

        return await response.json();
    },

    addMessage(text, sender, images = null, sources = null) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `chat-message ${sender}`;

        const formattedText = Utils.formatMessage(text);
        const messageId = Utils.generateId();

        let imagesHtml = '';
        if (images && images.length > 0) {
            imagesHtml = `
                <div class="image-results">
                    ${images.slice(0, 4).map((img, index) => `
                        <div class="result-image" onclick="Chat.openImageModal(${JSON.stringify(images).replace(/"/g, '&quot;')}, ${index})">
                            <img src="${img.thumbnail || img.url}" alt="${img.title || 'Image'}" 
                                 onerror="this.parentElement.style.display='none'">
                        </div>
                    `).join('')}
                </div>
            `;
        }

        let sourcesHtml = '';
        if (sources && sources.length > 0) {
            sourcesHtml = `
                <div class="source-cards">
                    ${sources.map(source => `
                        <a href="${source.url}" target="_blank" rel="noopener" class="source-card">
                            <i class="fas fa-external-link-alt"></i>
                            <span>${source.title || source.url}</span>
                        </a>
                    `).join('')}
                </div>
            `;
        }

        if (sender === 'ai') {
            messageDiv.innerHTML = `
                <div class="message-avatar">𓂀</div>
                <div class="message-bubble">
                    <div class="message-text">${formattedText}</div>
                    ${imagesHtml}
                    ${sourcesHtml}
                    <div class="message-meta">
                        <span class="message-time">${Utils.formatTime(new Date())}</span>
                        <div class="message-actions">
                            <button class="message-action-btn" onclick="Chat.copyMessage('${messageId}')" title="Copy">
                                <i class="fas fa-copy"></i>
                            </button>
                            <button class="message-action-btn" onclick="Chat.saveToNotebook('${messageId}')" title="Save to Notebook">
                                <i class="fas fa-bookmark"></i>
                            </button>
                        </div>
                    </div>
                </div>
            `;
            messageDiv.dataset.content = text;
            messageDiv.id = messageId;
        } else {
            messageDiv.innerHTML = `
                <div class="message-avatar"><i class="fas fa-user"></i></div>
                <div class="message-bubble">
                    <div class="message-text">${formattedText}</div>
                </div>
            `;
        }

        this.messagesContainer.appendChild(messageDiv);
        this.scrollToBottom();

        // Save to history
        PharaohApp.chatHistory.push({ sender, text, timestamp: new Date() });
    },

    showTyping() {
        if (this.typingIndicator) {
            this.typingIndicator.style.display = 'flex';
            this.scrollToBottom();
        }
    },

    hideTyping() {
        if (this.typingIndicator) {
            this.typingIndicator.style.display = 'none';
        }
    },

    scrollToBottom() {
        if (this.messagesContainer) {
            this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
        }
    },

    clearChat() {
        if (this.messagesContainer) {
            this.messagesContainer.innerHTML = '';
            PharaohApp.chatHistory = [];
            if (this.welcomeSection) {
                this.welcomeSection.style.display = 'block';
            }
        }
    },

    copyMessage(messageId) {
        const messageEl = document.getElementById(messageId);
        if (messageEl) {
            const content = messageEl.dataset.content || messageEl.querySelector('.message-text')?.textContent;
            navigator.clipboard.writeText(content).then(() => {
                this.showToast('Copied to clipboard!');
            });
        }
    },

    saveToNotebook(messageId) {
        const messageEl = document.getElementById(messageId);
        if (messageEl) {
            const content = messageEl.dataset.content || messageEl.querySelector('.message-text')?.textContent;
            Notebook.saveNote({
                type: 'chat',
                content: content,
                timestamp: new Date()
            });
            this.showToast('Saved to notebook!');
        }
    },

    openImageModal(images, index) {
        PharaohApp.currentImages = images;
        PharaohApp.imageIndex = index;

        if (this.imageModal) {
            const modalImg = this.imageModal.querySelector('.modal-content img');
            const modalInfo = this.imageModal.querySelector('.modal-info p');

            if (modalImg && images[index]) {
                modalImg.src = images[index].url;
                modalImg.alt = images[index].title || 'Image';
            }
            if (modalInfo && images[index]) {
                modalInfo.textContent = images[index].title || '';
            }

            this.imageModal.classList.add('active');
            document.body.style.overflow = 'hidden';
        }
    },

    closeImageModal() {
        if (this.imageModal) {
            this.imageModal.classList.remove('active');
            document.body.style.overflow = '';
        }
    },

    navigateImage(direction) {
        const images = PharaohApp.currentImages;
        if (!images.length) return;

        PharaohApp.imageIndex = (PharaohApp.imageIndex + direction + images.length) % images.length;
        const index = PharaohApp.imageIndex;

        const modalImg = this.imageModal?.querySelector('.modal-content img');
        const modalInfo = this.imageModal?.querySelector('.modal-info p');

        if (modalImg && images[index]) {
            modalImg.src = images[index].url;
        }
        if (modalInfo && images[index]) {
            modalInfo.textContent = images[index].title || '';
        }
    },

    showToast(message) {
        const toast = document.createElement('div');
        toast.className = 'toast-notification';
        toast.textContent = message;
        toast.style.cssText = `
            position: fixed;
            bottom: 100px;
            left: 50%;
            transform: translateX(-50%);
            background: var(--egypt-dark);
            color: var(--gold-primary);
            padding: 12px 24px;
            border-radius: 8px;
            z-index: 9999;
            animation: fadeInUp 0.3s ease;
        `;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    },

    loadChatHistory() {
        // Load from localStorage if available
        const saved = localStorage.getItem('pharaoh_chat_history');
        if (saved) {
            try {
                PharaohApp.chatHistory = JSON.parse(saved);
            } catch (e) {
                console.error('Error loading chat history:', e);
            }
        }
    },

    loadConversation(title) {
        // Placeholder - would load a specific conversation
        console.log('Loading conversation:', title);
    }
};

// ============ Explore Page Module ============
const Explore = {
    init() {
        this.tabBtns = document.querySelectorAll('.tab-btn');
        this.tabContents = document.querySelectorAll('.tab-content');

        if (!this.tabBtns.length) return;

        this.bindEvents();
    },

    bindEvents() {
        this.tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const tab = btn.dataset.tab;
                this.switchTab(tab);
            });
        });

        // Ask AI buttons
        document.querySelectorAll('.ask-ai-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                const topic = btn.closest('.topic-card')?.querySelector('h3')?.textContent;
                if (topic) {
                    window.location.href = `/chat/?q=${encodeURIComponent('Tell me about ' + topic)}`;
                }
            });
        });
    },

    switchTab(tabId) {
        this.tabBtns.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabId);
        });

        this.tabContents.forEach(content => {
            content.classList.toggle('active', content.id === tabId);
        });
    }
};

// ============ Virtual Tour Module ============
const VirtualTour = {
    init() {
        this.mapMarkers = document.querySelectorAll('.map-marker');
        this.siteCards = document.querySelectorAll('.site-card');
        this.siteModal = document.querySelector('.site-modal');
        this.filterBtns = document.querySelectorAll('.filter-btn');

        if (!this.mapMarkers.length && !this.siteCards.length) return;

        this.bindEvents();
    },

    bindEvents() {
        // Map markers
        this.mapMarkers.forEach(marker => {
            marker.addEventListener('click', () => {
                const siteId = marker.dataset.site;
                this.openSiteModal(siteId);
            });
        });

        // Site cards
        this.siteCards.forEach(card => {
            card.addEventListener('click', () => {
                const siteId = card.dataset.site;
                this.openSiteModal(siteId);
            });
        });

        // Filter buttons
        this.filterBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const filter = btn.dataset.filter;
                this.filterSites(filter);
                this.filterBtns.forEach(b => b.classList.toggle('active', b === btn));
            });
        });

        // Modal close
        if (this.siteModal) {
            const closeBtn = this.siteModal.querySelector('.site-modal-close');
            if (closeBtn) {
                closeBtn.addEventListener('click', () => this.closeSiteModal());
            }
            this.siteModal.addEventListener('click', (e) => {
                if (e.target === this.siteModal) this.closeSiteModal();
            });
        }
    },

    openSiteModal(siteId) {
        // In a real app, this would fetch site data from an API
        const siteData = this.getSiteData(siteId);

        if (this.siteModal && siteData) {
            const modalBody = this.siteModal.querySelector('.site-modal-body');
            const modalImage = this.siteModal.querySelector('.site-modal-image img');

            if (modalImage) {
                modalImage.src = siteData.image;
                modalImage.alt = siteData.name;
            }

            if (modalBody) {
                modalBody.querySelector('h2').textContent = siteData.name;
                modalBody.querySelector('.site-modal-description').textContent = siteData.description;
            }

            this.siteModal.classList.add('active');
            document.body.style.overflow = 'hidden';
        }
    },

    closeSiteModal() {
        if (this.siteModal) {
            this.siteModal.classList.remove('active');
            document.body.style.overflow = '';
        }
    },

    filterSites(filter) {
        this.siteCards.forEach(card => {
            if (filter === 'all') {
                card.style.display = '';
            } else {
                const cardType = card.dataset.type;
                card.style.display = cardType === filter ? '' : 'none';
            }
        });
    },

    getSiteData(siteId) {
        // Placeholder data - would come from API
        const sites = {
            pyramids: {
                name: 'Pyramids of Giza',
                image: 'https://images.unsplash.com/photo-1503177119275-0aa32b3a9368?w=800',
                description: 'The Great Pyramid of Giza is the oldest and largest of the three pyramids in the Giza pyramid complex.'
            },
            luxor: {
                name: 'Luxor Temple',
                image: 'https://images.unsplash.com/photo-1539650116574-8efeb43e2750?w=800',
                description: 'A large Ancient Egyptian temple complex located on the east bank of the Nile River.'
            },
            // Add more sites as needed
        };
        return sites[siteId] || null;
    }
};

// ============ Notebook Module ============
const Notebook = {
    init() {
        this.container = document.querySelector('.notebook-main');
        this.filterOptions = document.querySelectorAll('.filter-option');
        this.searchInput = document.querySelector('.search-box input');
        this.exportBtn = document.querySelector('.btn-primary[href*="export"]');

        if (!this.container) return;

        this.loadNotes();
        this.bindEvents();
    },

    bindEvents() {
        // Filter options
        this.filterOptions.forEach(option => {
            option.addEventListener('change', () => this.filterNotes());
        });

        // Search
        if (this.searchInput) {
            this.searchInput.addEventListener('input', Utils.debounce(() => {
                this.searchNotes(this.searchInput.value);
            }, 300));
        }

        // Delete buttons
        document.querySelectorAll('.item-action.delete').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const noteId = btn.dataset.noteId;
                this.deleteNote(noteId);
            });
        });

        // Export button
        if (this.exportBtn) {
            this.exportBtn.addEventListener('click', (e) => {
                e.preventDefault();
                this.exportNotebook();
            });
        }
    },

    loadNotes() {
        // Load from localStorage
        const saved = localStorage.getItem('pharaoh_notebook');
        if (saved) {
            try {
                PharaohApp.savedNotes = JSON.parse(saved);
            } catch (e) {
                console.error('Error loading notes:', e);
            }
        }
    },

    saveNote(note) {
        note.id = Utils.generateId();
        note.savedAt = new Date();
        PharaohApp.savedNotes.push(note);
        localStorage.setItem('pharaoh_notebook', JSON.stringify(PharaohApp.savedNotes));

        // Also save to server
        fetch('/api/notebook/save/', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': Utils.getCSRFToken()
            },
            body: JSON.stringify(note)
        }).catch(err => console.error('Error saving note to server:', err));
    },

    deleteNote(noteId) {
        if (!confirm('Are you sure you want to delete this note?')) return;

        PharaohApp.savedNotes = PharaohApp.savedNotes.filter(n => n.id !== noteId);
        localStorage.setItem('pharaoh_notebook', JSON.stringify(PharaohApp.savedNotes));

        // Remove from DOM
        const noteEl = document.querySelector(`[data-note-id="${noteId}"]`)?.closest('.saved-item');
        if (noteEl) {
            noteEl.remove();
        }

        // Also delete from server
        fetch(`/api/notebook/delete/${noteId}/`, {
            method: 'DELETE',
            headers: {
                'X-CSRFToken': Utils.getCSRFToken()
            }
        }).catch(err => console.error('Error deleting note from server:', err));
    },

    filterNotes() {
        const activeFilters = [];
        this.filterOptions.forEach(option => {
            if (option.querySelector('input')?.checked) {
                activeFilters.push(option.dataset.type);
            }
        });

        document.querySelectorAll('.saved-item').forEach(item => {
            const itemType = item.dataset.type;
            item.style.display = activeFilters.includes(itemType) || activeFilters.length === 0 ? '' : 'none';
        });
    },

    searchNotes(query) {
        const lowerQuery = query.toLowerCase();
        document.querySelectorAll('.saved-item').forEach(item => {
            const title = item.querySelector('h3')?.textContent.toLowerCase() || '';
            const content = item.querySelector('p')?.textContent.toLowerCase() || '';
            item.style.display = title.includes(lowerQuery) || content.includes(lowerQuery) ? '' : 'none';
        });
    },

    exportNotebook() {
        window.location.href = '/api/notebook/export/';
    }
};

// ============ Animations Module ============
const Animations = {
    init() {
        this.setupScrollAnimations();
        this.setupCounters();
    },

    setupScrollAnimations() {
        const observerOptions = {
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        };

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('animate-in');
                }
            });
        }, observerOptions);

        document.querySelectorAll('.feature-card, .destination-card, .stat-item, .topic-card, .testimonial-card').forEach(el => {
            observer.observe(el);
        });
    },

    setupCounters() {
        const counters = document.querySelectorAll('.stat-number');
        
        const animateCounter = (counter) => {
            const target = parseInt(counter.dataset.target || counter.textContent);
            const duration = 2000;
            const step = target / (duration / 16);
            let current = 0;

            const update = () => {
                current += step;
                if (current < target) {
                    counter.textContent = Math.floor(current);
                    requestAnimationFrame(update);
                } else {
                    counter.textContent = target;
                }
            };

            update();
        };

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    animateCounter(entry.target);
                    observer.unobserve(entry.target);
                }
            });
        });

        counters.forEach(counter => observer.observe(counter));
    }
};

// ============ Initialize Application ============
document.addEventListener('DOMContentLoaded', () => {
    Navigation.init();
    Chat.init();
    Explore.init();
    VirtualTour.init();
    Notebook.init();
    Animations.init();

    console.log('Pharaoh AI Tour Guide initialized');
});

// ============ Global Exports ============
window.Chat = Chat;
window.Notebook = Notebook;
window.VirtualTour = VirtualTour;
window.Utils = Utils;
