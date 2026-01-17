// Chatbot Test JavaScript - Uses chrome.runtime.sendMessage
console.log('🚀 Chatbot Test Script Loaded');
console.log('📍 Extension ID:', chrome?.runtime?.id || 'Not available');
console.log('🌐 Chrome Runtime Available:', !!chrome?.runtime);

// Global variables
let selectedFiles = [];
let currentChatId = null;

// Utility function to display responses
function displayResponse(elementId, response, isError = false) {
    console.log(`📋 Displaying response in ${elementId}:`, response);
    const element = document.getElementById(elementId);
    if (!element) {
        console.error(`❌ Element not found: ${elementId}`);
        return;
    }
    
    element.style.display = 'block';
    element.className = `response ${isError ? 'error' : 'success'}`;
    
    // Enhanced error handling - show more details
    let displayContent = response;
    if (isError && response) {
        // If it's an error, try to extract more useful information
        if (typeof response === 'object') {
            if (response.error) {
                displayContent = {
                    error: response.error,
                    details: response.details || response.message || 'No additional details',
                    stack: response.stack || 'No stack trace available',
                    timestamp: new Date().toISOString(),
                    fullResponse: response
                };
            }
        } else if (typeof response === 'string') {
            displayContent = {
                error: response,
                timestamp: new Date().toISOString()
            };
        }
    }
    
    element.textContent = JSON.stringify(displayContent, null, 2);
    
    if (isError) {
        console.error(`❌ Error response for ${elementId}:`, response);
        console.error('🔍 Full error details:', displayContent);
    } else {
        console.log(`✅ Success response for ${elementId}:`, response);
    }
}

// Utility function to show loading
function showLoading(loadingId, show = true) {
    console.log(`⏳ ${show ? 'Showing' : 'Hiding'} loading for ${loadingId}`);
    const element = document.getElementById(loadingId);
    if (element) {
        element.style.display = show ? 'block' : 'none';
    } else {
        console.warn(`⚠️ Loading element not found: ${loadingId}`);
    }
}

// Send message to background script
function sendMessage(message, timeoutMs = 30000) {
    console.log(`📤 Sending message to background:`, message);
    console.log(`⏰ Timeout set to: ${timeoutMs}ms`);
    
    return new Promise((resolve, reject) => {
        if (!chrome || !chrome.runtime || !chrome.runtime.sendMessage) {
            const error = 'Chrome runtime not available';
            console.error(`❌ ${error}`);
            reject(new Error(error));
            return;
        }

        console.log(`🔗 Chrome runtime available, sending message...`);
        
        const timeout = setTimeout(() => {
            const errorMsg = `Request timed out after ${timeoutMs}ms`;
            console.error(`⏰ ${errorMsg}`);
            reject(new Error(errorMsg));
        }, timeoutMs);

        chrome.runtime.sendMessage(message, (response) => {
            clearTimeout(timeout);
            
            if (chrome.runtime.lastError) {
                const error = chrome.runtime.lastError.message;
                console.error(`❌ Chrome runtime error:`, error);
                console.error('🔍 Runtime error details:', {
                    message: error,
                    originalMessage: message,
                    timestamp: new Date().toISOString()
                });
                reject(new Error(error));
                return;
            }
            
            console.log(`📥 Received response from background:`, response);
            
            // Check if response indicates an error
            if (response && response.success === false) {
                console.warn('⚠️ Response indicates failure:', response);
            }
            
            resolve(response);
        });
    });
}

// Debug function to check token details
async function debugTokenInfo() {
    console.log('🔍 Debugging token information');
    try {
        // First check what auth info we have
        const authCheckResponse = await sendMessage({ type: "checkAuth" });
        console.log('🔐 Current auth status:', authCheckResponse);
        
        // Then try a simple API request to main backend to test headers
        const mainBackendTest = await sendMessage({ 
            type: "apiRequest",
            endpoint: "/health", // or any simple endpoint
            method: "GET"
        });
        console.log('🌐 Main backend test:', mainBackendTest);
        
        // Test LLM backend endpoint
        const llmBackendTest = await sendMessage({
            type: "chat_create" // This should hit the LLM backend
        });
        console.log('🤖 LLM backend test:', llmBackendTest);
        
        displayResponse('debugResponse', {
            message: 'Debug info retrieved',
            authStatus: authCheckResponse,
            mainBackendTest: mainBackendTest,
            llmBackendTest: llmBackendTest,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('❌ Debug error:', error);
        displayResponse('debugResponse', {
            error: 'Failed to get debug info',
            details: error.message,
            timestamp: new Date().toISOString()
        }, true);
    }
}

// Chat Functions
async function sendChatMessage() {
    console.log('💬 Starting sendChatMessage function');
    const chatIdInput = document.getElementById('chatId').value.trim();
    const messageInput = document.getElementById('message').value.trim();
    
    console.log('📝 Chat inputs:', { chatIdInput, messageLength: messageInput.length, fileCount: selectedFiles.length });
    
    if (!messageInput) {
        console.warn('⚠️ No message provided');
        displayResponse('chatResponse', { error: 'Message is required' }, true);
        return;
    }

    showLoading('chatLoading', true);
    
    try {
        const message = {
            type: "chat",
            chatId: chatIdInput || currentChatId || '',
            message: messageInput,
            files: selectedFiles.length > 0 ? selectedFiles : undefined
        };

        console.log('📤 Preparing chat message for background:', message);
        const response = await sendMessage(message);
        
        if (response && response.chatId) {
            console.log('💾 Storing chat ID:', response.chatId);
            currentChatId = response.chatId;
            document.getElementById('chatId').value = currentChatId;
        }
        
        displayResponse('chatResponse', response);
        
    } catch (error) {
        console.error('❌ Chat error:', error);
        console.error('🔍 Error stack:', error.stack);
        displayResponse('chatResponse', { error: error.message, stack: error.stack }, true);
    } finally {
        showLoading('chatLoading', false);
        console.log('🏁 sendChatMessage function completed');
    }
}

async function startNewChat() {
    console.log('🆕 Starting new chat');
    showLoading('manageLoading', true);
    
    try {
        const response = await sendMessage({ type: "chat_create" });
        console.log('📋 Start chat response:', response);
        
        if (response && response.success && response.data && response.data.chat_id) {
            console.log('✅ New chat created with ID:', response.data.chat_id);
            currentChatId = response.data.chat_id;
            document.getElementById('chatId').value = currentChatId;
            document.getElementById('manageChatId').value = currentChatId;
        } else {
            console.warn('⚠️ Unexpected response format:', response);
        }
        
        displayResponse('manageResponse', response);
        
    } catch (error) {
        console.error('❌ Start chat error:', error);
        console.error('🔍 Error details:', error.stack);
        displayResponse('manageResponse', { error: error.message, stack: error.stack }, true);
    } finally {
        showLoading('manageLoading', false);
        console.log('🏁 startNewChat completed');
    }
}

async function getUserChats() {
    console.log('📋 Getting user chats');
    showLoading('manageLoading', true);
    
    try {
        const response = await sendMessage({ type: "chat_history" });
        console.log('📋 Get chats response:', response);
        displayResponse('manageResponse', response);
        
    } catch (error) {
        console.error('❌ Get chats error:', error);
        console.error('🔍 Error details:', error.stack);
        displayResponse('manageResponse', { error: error.message, stack: error.stack }, true);
    } finally {
        showLoading('manageLoading', false);
        console.log('🏁 getUserChats completed');
    }
}

async function getChatHistory() {
    const chatId = document.getElementById('manageChatId').value.trim();
    console.log('📜 Getting chat history for ID:', chatId);
    
    if (!chatId) {
        console.warn('⚠️ No chat ID provided');
        displayResponse('manageResponse', { error: 'Chat ID is required' }, true);
        return;
    }

    showLoading('manageLoading', true);
    
    try {
        const message = { 
            type: "chat_messages", 
            chatId: chatId 
        };
        console.log('📤 Requesting chat history:', message);
        const response = await sendMessage(message);
        console.log('📜 Chat history response:', response);
        
        displayResponse('manageResponse', response);
        
    } catch (error) {
        console.error('❌ Get history error:', error);
        console.error('🔍 Error details:', error.stack);
        displayResponse('manageResponse', { error: error.message, stack: error.stack }, true);
    } finally {
        showLoading('manageLoading', false);
        console.log('🏁 getChatHistory completed');
    }
}

// Auth Functions
async function checkAuth() {
    console.log('🔐 Checking authentication status');
    showLoading('authLoading', true);
    
    try {
        const response = await sendMessage({ type: "checkAuth" });
        console.log('🔐 Auth check response:', response);
        
        if (response && response.authenticated) {
            console.log('✅ User is authenticated:', response.user);
        } else {
            console.log('❌ User not authenticated');
        }
        
        displayResponse('authResponse', response);
        
    } catch (error) {
        console.error('❌ Auth check error:', error);
        console.error('🔍 Error details:', error.stack);
        displayResponse('authResponse', { error: error.message, stack: error.stack }, true);
    } finally {
        showLoading('authLoading', false);
        console.log('🏁 checkAuth completed');
    }
}

async function authenticate(provider) {
    console.log(`🔓 Starting authentication with provider: ${provider}`);
    showLoading('authLoading', true);
    
    try {
        const message = { 
            type: "authenticate", 
            provider: provider 
        };
        console.log('📤 Auth request:', message);
        const response = await sendMessage(message, 60000); // 60 second timeout for auth
        console.log('🔓 Authentication response:', response);
        
        if (response && response.success) {
            console.log('✅ Authentication successful:', response.user);
        } else {
            console.log('❌ Auth:', response?.error);
        }
        
        displayResponse('authResponse', response);
        
    } catch (error) {
        console.error('❌ Authentication error:', error);
        console.error('🔍 Error details:', error.stack);
        displayResponse('authResponse', { error: error.message, stack: error.stack }, true);
    } finally {
        showLoading('authLoading', false);
        console.log('🏁 authenticate completed');
    }
}

async function logout() {
    console.log('🔒 Logging out user');
    showLoading('authLoading', true);
    
    try {
        const response = await sendMessage({ type: "logout" });
        console.log('🔒 Logout response:', response);
        
        console.log('🗑️ Clearing stored chat IDs');
        currentChatId = null;
        document.getElementById('chatId').value = '';
        document.getElementById('manageChatId').value = '';
        
        if (response && response.success) {
            console.log('✅ Logout successful');
        } else {
            console.log('❌ Logout failed:', response?.error);
        }
        
        displayResponse('authResponse', response);
        
    } catch (error) {
        console.error('❌ Logout error:', error);
        console.error('🔍 Error details:', error.stack);
        displayResponse('authResponse', { error: error.message, stack: error.stack }, true);
    } finally {
        showLoading('authLoading', false);
        console.log('🏁 logout completed');
    }
}

// File handling
function setupFileHandling() {
    const fileInput = document.getElementById('fileInput');
    const fileDropZone = document.getElementById('fileDropZone');

    fileDropZone.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', (e) => {
        handleFiles(e.target.files);
    });

    fileDropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        fileDropZone.classList.add('dragover');
    });

    fileDropZone.addEventListener('dragleave', () => {
        fileDropZone.classList.remove('dragover');
    });

    fileDropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        fileDropZone.classList.remove('dragover');
        handleFiles(e.dataTransfer.files);
    });
}

function handleFiles(files) {
    console.log('📁 Handling files:', Array.from(files).map(f => ({ name: f.name, size: f.size, type: f.type })));
    selectedFiles = Array.from(files);
    updateFileList();
}

function updateFileList() {
    const fileList = document.getElementById('fileList');
    
    if (selectedFiles.length === 0) {
        fileList.style.display = 'none';
        return;
    }

    fileList.style.display = 'block';
    fileList.innerHTML = selectedFiles.map((file, index) => `
        <div class="file-item">
            <span>${file.name} (${formatFileSize(file.size)})</span>
            <button class="remove-file-btn" data-index="${index}" style="background: #dc3545; padding: 5px 10px; font-size: 12px;">Remove</button>
        </div>
    `).join('');
    
    // Add event listeners to remove buttons
    fileList.querySelectorAll('.remove-file-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const index = parseInt(e.target.dataset.index);
            removeFile(index);
        });
    });
}

function removeFile(index) {
    selectedFiles.splice(index, 1);
    updateFileList();
}

function clearFiles() {
    selectedFiles = [];
    updateFileList();
    document.getElementById('fileInput').value = '';
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function clearAllResponses() {
    console.log('🗑️ Clearing all responses');
    const responseElements = ['chatResponse', 'manageResponse', 'authResponse', 'debugResponse'];
    responseElements.forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            element.style.display = 'none';
            element.textContent = '';
        }
    });
    
    document.getElementById('message').value = 'What are the latest incidents in my system?';
    clearFiles();
    
    displayResponse('debugResponse', { message: 'All responses cleared', timestamp: new Date().toISOString() });
}

function reloadPage() {
    console.log('🔄 Reloading page');
    window.location.reload();
}

// Setup all button event listeners
function setupButtonListeners() {
    console.log('🔘 Setting up button event listeners');
    
    // Chat buttons
    const sendMessageBtn = document.getElementById('sendMessageBtn');
    const clearFilesBtn = document.getElementById('clearFilesBtn');
    
    if (sendMessageBtn) {
        sendMessageBtn.addEventListener('click', sendChatMessage);
        console.log('✅ Send message button listener added');
    }
    
    if (clearFilesBtn) {
        clearFilesBtn.addEventListener('click', clearFiles);
        console.log('✅ Clear files button listener added');
    }
    
    // Chat management buttons
    const startNewChatBtn = document.getElementById('startNewChatBtn');
    const getUserChatsBtn = document.getElementById('getUserChatsBtn');
    const getChatHistoryBtn = document.getElementById('getChatHistoryBtn');
    
    if (startNewChatBtn) {
        startNewChatBtn.addEventListener('click', startNewChat);
        console.log('✅ Start new chat button listener added');
    }
    
    if (getUserChatsBtn) {
        getUserChatsBtn.addEventListener('click', getUserChats);
        console.log('✅ Get user chats button listener added');
    }
    
    if (getChatHistoryBtn) {
        getChatHistoryBtn.addEventListener('click', getChatHistory);
        console.log('✅ Get chat history button listener added');
    }
    
    // Auth buttons
    const checkAuthBtn = document.getElementById('checkAuthBtn');
    const authenticateGoogleBtn = document.getElementById('authenticateGoogleBtn');
    const authenticateM365Btn = document.getElementById('authenticateM365Btn');
    const logoutBtn = document.getElementById('logoutBtn');
    
    if (checkAuthBtn) {
        checkAuthBtn.addEventListener('click', checkAuth);
        console.log('✅ Check auth button listener added');
    }
    
    if (authenticateGoogleBtn) {
        authenticateGoogleBtn.addEventListener('click', () => authenticate('google'));
        console.log('✅ Google auth button listener added');
    }
    
    if (authenticateM365Btn) {
        authenticateM365Btn.addEventListener('click', () => authenticate('m365'));
        console.log('✅ M365 auth button listener added');
    }
    
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
        console.log('✅ Logout button listener added');
    }
    
    // Debug buttons
    const clearAllResponsesBtn = document.getElementById('clearAllResponsesBtn');
    const reloadPageBtn = document.getElementById('reloadPageBtn');
    const debugTokenBtn = document.getElementById('debugTokenBtn');
    
    if (clearAllResponsesBtn) {
        clearAllResponsesBtn.addEventListener('click', clearAllResponses);
        console.log('✅ Clear all responses button listener added');
    }
    
    if (reloadPageBtn) {
        reloadPageBtn.addEventListener('click', reloadPage);
        console.log('✅ Reload page button listener added');
    }
    
    if (debugTokenBtn) {
        debugTokenBtn.addEventListener('click', debugTokenInfo);
        console.log('✅ Debug token button listener added');
    }
    
    // Reload buttons in loading states
    const reloadChatBtn = document.getElementById('reloadChatBtn');
    const reloadManageBtn = document.getElementById('reloadManageBtn');
    const reloadAuthBtn = document.getElementById('reloadAuthBtn');
    
    if (reloadChatBtn) {
        reloadChatBtn.addEventListener('click', reloadPage);
        console.log('✅ Chat reload button listener added');
    }
    
    if (reloadManageBtn) {
        reloadManageBtn.addEventListener('click', reloadPage);
        console.log('✅ Management reload button listener added');
    }
    
    if (reloadAuthBtn) {
        reloadAuthBtn.addEventListener('click', reloadPage);
        console.log('✅ Auth reload button listener added');
    }
    
    console.log('🔘 All button event listeners setup complete');
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 Initializing chatbot test interface');
    console.log('📍 Current URL:', window.location.href);
    console.log('🌐 User Agent:', navigator.userAgent);
    
    setupFileHandling();
    console.log('✅ File handling setup complete');
    
    setupButtonListeners();
    console.log('✅ Button listeners setup complete');
    
    if (typeof chrome === 'undefined' || !chrome.runtime) {
        console.error('❌ Chrome runtime not available');
        displayResponse('debugResponse', {
            error: 'Chrome runtime not available',
            message: 'Load this page in Chrome extension context',
            userAgent: navigator.userAgent,
            url: window.location.href
        }, true);
    } else {
        console.log('✅ Chrome runtime available');
        console.log('📍 Extension ID:', chrome.runtime.id);
        console.log('📍 Extension URL:', chrome.runtime.getURL(''));
        
        displayResponse('debugResponse', {
            message: 'Chrome runtime available',
            extensionId: chrome.runtime.id,
            extensionUrl: chrome.runtime.getURL(''),
            ready: true
        });
        
        console.log('⏰ Auto-checking authentication in 1 second...');
        setTimeout(() => {
            console.log('🔐 Auto-checking authentication now');
            checkAuth();
        }, 1000);
    }
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            console.log('⌨️ Keyboard shortcut: Ctrl+Enter detected, sending message');
            e.preventDefault();
            sendChatMessage();
        }
    });
    
    console.log('🏁 Initialization complete');
});