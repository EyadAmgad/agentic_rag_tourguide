// Chat functionality
let currentMode = 'smart';

const modeDescriptions = {
    smart: 'Agent automatically chooses the best tools for your query.',
    document: 'Search only your uploaded PDF documents.',
    web: 'Search the web for current information.',
    image: 'Find relevant images for your query.'
};

const modeNames = {
    smart: 'Smart Agent',
    document: 'Document Search',
    web: 'Web Search',
    image: 'Image Search'
};

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    const sendBtn = document.getElementById('sendBtn');
    const userInput = document.getElementById('userInput');
    const modeButtons = document.querySelectorAll('.mode-btn');

    // Mode selection
    modeButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            modeButtons.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            currentMode = this.dataset.mode;
            updateModeInfo();
        });
    });

    // Send message on button click
    sendBtn.addEventListener('click', sendMessage);

    // Send message on Enter key
    userInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            sendMessage();
        }
    });
});

function updateModeInfo() {
    document.getElementById('currentMode').textContent = modeNames[currentMode];
    document.getElementById('modeDescription').textContent = modeDescriptions[currentMode];
}

function sendMessage() {
    const userInput = document.getElementById('userInput');
    const message = userInput.value.trim();

    if (!message) return;

    // Display user message
    addMessage(message, 'user');

    // Clear input
    userInput.value = '';

    // Disable send button
    const sendBtn = document.getElementById('sendBtn');
    sendBtn.disabled = true;
    sendBtn.textContent = 'Sending...';

    // Send to backend
    fetch('/api/chat/', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            message: message,
            mode: currentMode
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.error) {
            addMessage('Error: ' + data.error, 'bot', 'Error');
        } else {
            addMessage(data.response, 'bot', data.tool_used);
        }
    })
    .catch(error => {
        addMessage('Error: ' + error.message, 'bot', 'Error');
    })
    .finally(() => {
        sendBtn.disabled = false;
        sendBtn.textContent = 'Send';
    });
}

function addMessage(text, type, toolUsed = null) {
    const chatMessages = document.getElementById('chatMessages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}-message`;

    let content = `<div class="message-content">`;
    
    if (type === 'user') {
        content += `<strong>You:</strong> ${escapeHtml(text)}`;
    } else {
        content += `<strong>Assistant:</strong> ${formatResponse(text)}`;
        if (toolUsed) {
            content += `<br><span class="tool-badge">🔧 ${toolUsed}</span>`;
        }
    }
    
    content += `</div>`;
    messageDiv.innerHTML = content;

    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatResponse(text) {
    // Convert URLs to clickable links
    text = escapeHtml(text);
    
    // Check if this is an image search result (contains image URLs)
    const imageUrlPattern = /(https?:\/\/[^\s]+\.(jpg|jpeg|png|gif|webp|bmp))/gi;
    const hasImages = imageUrlPattern.test(text);
    
    if (hasImages) {
        // Extract and display images
        let formattedText = text.replace(imageUrlPattern, (url) => {
            return `<br><a href="${url}" target="_blank"><img src="${url}" alt="Image" class="result-image" loading="lazy" onerror="this.style.display='none'"></a><br><a href="${url}" target="_blank" class="image-link">${url}</a>`;
        });
        
        // Also handle regular URLs (non-image links)
        formattedText = formattedText.replace(/(https?:\/\/[^\s<>"]+)(?!.*<\/a>)/g, (url) => {
            if (!url.match(/\.(jpg|jpeg|png|gif|webp|bmp)$/i)) {
                return `<a href="${url}" target="_blank">${url}</a>`;
            }
            return url;
        });
        
        // Convert newlines to <br>
        formattedText = formattedText.replace(/\n/g, '<br>');
        
        return formattedText;
    } else {
        // Regular text formatting
        text = text.replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank">$1</a>');
        text = text.replace(/\n/g, '<br>');
        return text;
    }
}
